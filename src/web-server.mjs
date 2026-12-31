import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildIndex, documents, generate } from './knowledge.mjs';
import { runRagEval } from '../tools/rag-eval.mjs';
import { createGateway } from './gateway.mjs';
import { loadCatalog, getAsset, diffAssets } from './asset-catalog.mjs';
import { demoComparison, goldenSet, scorePredictions, compareRuns } from './prompt-score.mjs';
import { runPmAgent } from './pm-agent.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const allowedDirs = new Set(['lessons', 'notes', 'docs', 'templates', 'playbooks', 'cases', 'prompts', 'eval']);
const allowedRootFiles = new Set(['README.md', 'CONTRIBUTING.md']);

function safeDocPath(rel) {
  if (typeof rel !== 'string' || !rel.endsWith('.md') || rel.includes('..') || rel.includes('\\')) return null;
  const parts = rel.split('/');
  if (parts.length === 1 && allowedRootFiles.has(parts[0])) return path.join(root, parts[0]);
  if (parts.length === 2 && allowedDirs.has(parts[0]) && !parts[1].startsWith('.')) return path.join(root, parts[0], parts[1]);
  return null;
}

export function parseCourse() {
  const text = fs.readFileSync(path.join(root, 'docs/course.md'), 'utf8');
  const modules = [];
  let current = null;
  for (const line of text.split(/\r?\n/)) {
    const h = line.match(/^## (.+)$/);
    if (h) {
      current = { name: h[1].trim(), lessons: [] };
      modules.push(current);
      continue;
    }
    const m = line.match(/^- \[([ xX])\] (\d{2}) \*\*(.+?)\*\*：(.+)$/);
    if (m && current) {
      current.lessons.push({
        done: m[1].toLowerCase() === 'x',
        id: m[2],
        title: m[3],
        file: `lessons/${m[2]}.md`,
        summary: m[4].replace(/\[[^\]]+\]\([^)]+\)\s*·?\s*/g, '').trim(),
      });
    }
  }
  const all = modules.flatMap(m => m.lessons);
  return {
    total: all.length,
    done: all.filter(l => l.done).length,
    modules,
  };
}

export function toggleLesson(id) {
  if (!/^\d{2}$/.test(id) || Number(id) < 1 || Number(id) > 75) return null;
  const file = path.join(root, 'docs/course.md');
  const text = fs.readFileSync(file, 'utf8');
  let nextDone = null;
  const updated = text.replace(
    new RegExp(`^(- \\[)([ xX])(\\] ${id} \\*\\*)`, 'm'),
    (_, a, mark, b) => {
      nextDone = mark === ' ';
      return `${a}${nextDone ? 'x' : ' '}${b}`;
    }
  );
  if (nextDone === null) return null;
  fs.writeFileSync(file, updated, 'utf8');
  return { id, done: nextDone };
}

export function listAssets() {
  const groups = {};
  for (const dir of allowedDirs) {
    if (dir === 'lessons') continue;
    const folder = path.join(root, dir);
    if (!fs.existsSync(folder)) continue;
    const files = fs.readdirSync(folder, { withFileTypes: true })
      .filter(d => d.isFile() && d.name.endsWith('.md') && !d.name.startsWith('.'))
      .map(d => {
        const rel = `${dir}/${d.name}`;
        const firstLine = fs.readFileSync(path.join(folder, d.name), 'utf8').split(/\r?\n/)[0] || d.name;
        return { file: rel, name: d.name, title: firstLine.replace(/^#\s*/, '').trim() };
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'en'));
    groups[dir] = files;
  }
  return groups;
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => {
      data += chunk;
      if (data.length > 64 * 1024) reject(new Error('Body too large'));
    });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); } catch { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

const staticTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
};

export function createServer() {
  const docs = [...documents()];
  const search = buildIndex(docs);
  const webDir = path.join(root, 'web');
  const gateway = createGateway();

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1');
      const { pathname } = url;

      if (req.method === 'GET' && pathname === '/api/health') {
        const course = parseCourse();
        return sendJson(res, 200, {
          ok: true,
          version: 'v1.0',
          docsCount: docs.length,
          lessons: course.total,
          llmConfigured: Boolean(process.env.AIPMOS_ENDPOINT && process.env.AIPMOS_MODEL),
          capabilities: ['course', 'search', 'rag-eval', 'lab', 'assets', 'score', 'pm-agent'],
        });
      }

      if (req.method === 'GET' && pathname === '/api/overview') {
        const course = parseCourse();
        const assets = listAssets();
        const assetCount = Object.values(assets).reduce((s, a) => s + a.length, 0);
        return sendJson(res, 200, {
          version: 'v1.0',
          docsCount: docs.length,
          assetCount,
          llmConfigured: Boolean(process.env.AIPMOS_ENDPOINT && process.env.AIPMOS_MODEL),
          course,
          assets,
        });
      }

      if (req.method === 'GET' && pathname === '/api/doc') {
        const rel = url.searchParams.get('path') || '';
        const full = safeDocPath(rel);
        if (!full || !fs.existsSync(full)) return sendJson(res, 404, { error: 'Document not found' });
        return sendJson(res, 200, { path: rel, content: fs.readFileSync(full, 'utf8') });
      }

      if (req.method === 'GET' && pathname === '/api/search') {
        const q = (url.searchParams.get('q') || '').trim();
        const mode = ['bm25', 'vector', 'hybrid'].includes(url.searchParams.get('mode')) ? url.searchParams.get('mode') : 'hybrid';
        if (!q || q.length > 500) return sendJson(res, 400, { error: 'Query must be 1-500 chars' });
        const hits = search(q, 5, mode);
        return sendJson(res, 200, { query: q, mode, hits });
      }

      if (req.method === 'POST' && pathname === '/api/agent/run') {
        const body = await readBody(req);
        const result = runPmAgent({ goal: String(body.goal || ''), maxSteps: 6 });
        const code = result.status === 'rejected' ? 400 : 200;
        return sendJson(res, code, result);
      }

      if (req.method === 'GET' && pathname === '/api/eval/golden') {
        return sendJson(res, 200, { cases: goldenSet(), demo: demoComparison() });
      }

      if (req.method === 'POST' && pathname === '/api/eval/score') {
        const body = await readBody(req);
        try {
          if (body.left && body.right) return sendJson(res, 200, { source: 'user', ...compareRuns(body.left, body.right) });
          if (body.predictions) return sendJson(res, 200, { source: 'user', ...scorePredictions(body.predictions) });
          return sendJson(res, 400, { error: 'Provide predictions or left/right maps' });
        } catch (err) {
          return sendJson(res, 400, { error: err.message });
        }
      }

      if (req.method === 'GET' && pathname === '/api/assets/catalog') {
        const items = loadCatalog();
        return sendJson(res, 200, {
          prompts: items.filter(i => i.kind === 'prompt'),
          skills: items.filter(i => i.kind === 'skill'),
        });
      }

      if (req.method === 'GET' && pathname === '/api/assets/item') {
        const item = getAsset(url.searchParams.get('id') || '');
        if (!item) return sendJson(res, 404, { error: 'Asset not found' });
        return sendJson(res, 200, item);
      }

      if (req.method === 'POST' && pathname === '/api/assets/diff') {
        const body = await readBody(req);
        try {
          const diff = diffAssets(String(body.left || ''), String(body.right || ''));
          if (!diff) return sendJson(res, 404, { error: 'Asset not found' });
          return sendJson(res, 200, diff);
        } catch (err) {
          return sendJson(res, 400, { error: err.message });
        }
      }

      if (req.method === 'GET' && pathname === '/api/lab/models') {
        return sendJson(res, 200, { models: gateway.listModels(), traces: gateway.getTraces() });
      }

      if (req.method === 'POST' && pathname === '/api/lab/compare') {
        const body = await readBody(req);
        const prompt = String(body.prompt || '').trim();
        if (!prompt || prompt.length > 4000) return sendJson(res, 400, { error: 'Prompt must be 1-4000 chars' });
        const data = await gateway.compare({
          modelIds: Array.isArray(body.modelIds) && body.modelIds.length ? body.modelIds : ['mock-fast', 'mock-balanced', 'mock-reasoning'],
          system: String(body.system || ''),
          prompt,
          temperature: Number.isFinite(Number(body.temperature)) ? Number(body.temperature) : 0.2,
        });
        return sendJson(res, 200, { ...data, traces: gateway.getTraces() });
      }

      if (req.method === 'POST' && pathname === '/api/lab/route') {
        const body = await readBody(req);
        const prompt = String(body.prompt || '').trim();
        if (!prompt || prompt.length > 4000) return sendJson(res, 400, { error: 'Prompt must be 1-4000 chars' });
        const data = await gateway.routeWithFallback({
          primary: String(body.primary || 'mock-reasoning'),
          fallback: String(body.fallback || 'mock-fast'),
          system: String(body.system || ''),
          prompt,
          temperature: Number.isFinite(Number(body.temperature)) ? Number(body.temperature) : 0.2,
          simulatePrimaryFailure: Boolean(body.simulatePrimaryFailure),
        });
        return sendJson(res, 200, { ...data, traces: gateway.getTraces() });
      }

      if (req.method === 'GET' && pathname === '/api/rag-eval') {
        return sendJson(res, 200, runRagEval(search));
      }

      if (req.method === 'POST' && pathname === '/api/ask') {
        const body = await readBody(req);
        const q = String(body.q || '').trim();
        const mode = ['bm25', 'vector', 'hybrid'].includes(body.mode) ? body.mode : 'hybrid';
        if (!q || q.length > 500) return sendJson(res, 400, { error: 'Query must be 1-500 chars' });
        const hits = search(q, 3, mode);
        const result = await generate(q, hits);
        return sendJson(res, 200, { query: q, mode, hits, result });
      }

      if (req.method === 'POST' && pathname === '/api/course/toggle') {
        const body = await readBody(req);
        const resToggle = toggleLesson(String(body.id || ''));
        if (!resToggle) return sendJson(res, 400, { error: 'Invalid lesson id' });
        return sendJson(res, 200, resToggle);
      }

      // Static files under web/
      if (req.method === 'GET') {
        const rel = pathname === '/' ? 'index.html' : pathname.slice(1);
        if (rel.includes('..') || rel.includes('/') || rel.includes('\\')) {
          res.writeHead(404); return res.end('Not found');
        }
        const file = path.join(webDir, rel);
        const ext = path.extname(file);
        if (staticTypes[ext] && fs.existsSync(file)) {
          res.writeHead(200, { 'Content-Type': staticTypes[ext] });
          return res.end(fs.readFileSync(file));
        }
      }

      res.writeHead(404);
      res.end('Not found');
    } catch (err) {
      sendJson(res, 500, { error: err.message || 'Internal error' });
    }
  });
}
