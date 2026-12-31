import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const catalogs = [
  { kind: 'prompt', file: 'prompts/catalog.json', dir: 'prompts' },
  { kind: 'skill', file: 'playbooks/catalog.json', dir: 'playbooks' },
];

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
}

function assertSafeRel(rel, dir) {
  if (typeof rel !== 'string' || rel.includes('..') || rel.includes('\\') || !rel.startsWith(`${dir}/`)) {
    throw new Error(`Unsafe asset path: ${rel}`);
  }
  if (!rel.endsWith('.md') && !rel.endsWith('.json')) throw new Error(`Unsupported asset file: ${rel}`);
  return path.join(root, rel);
}

export function loadCatalog() {
  const items = [];
  for (const cat of catalogs) {
    const rows = readJson(cat.file);
    if (!Array.isArray(rows)) throw new Error(`${cat.file} must be an array`);
    for (const row of rows) {
      if (!row.id || row.kind !== cat.kind) throw new Error(`Invalid catalog row in ${cat.file}`);
      const full = assertSafeRel(row.file, cat.dir);
      if (!fs.existsSync(full)) throw new Error(`Missing asset file: ${row.file}`);
      items.push({ ...row, chars: fs.readFileSync(full, 'utf8').length });
    }
  }
  const ids = new Set();
  for (const item of items) {
    if (ids.has(item.id)) throw new Error(`Duplicate asset id: ${item.id}`);
    ids.add(item.id);
  }
  return items;
}

export function getAsset(id) {
  const item = loadCatalog().find(row => row.id === id);
  if (!item) return null;
  const full = path.join(root, item.file);
  return { ...item, content: fs.readFileSync(full, 'utf8') };
}

export function diffLines(leftText, rightText) {
  const left = leftText.replace(/\r\n/g, '\n').split('\n');
  const right = rightText.replace(/\r\n/g, '\n').split('\n');
  const n = left.length;
  const m = right.length;
  const dp = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = left[i] === right[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const rows = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (left[i] === right[j]) {
      rows.push({ type: 'same', text: left[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rows.push({ type: 'removed', text: left[i++] });
    } else {
      rows.push({ type: 'added', text: right[j++] });
    }
  }
  while (i < n) rows.push({ type: 'removed', text: left[i++] });
  while (j < m) rows.push({ type: 'added', text: right[j++] });
  return {
    added: rows.filter(r => r.type === 'added').length,
    removed: rows.filter(r => r.type === 'removed').length,
    same: rows.filter(r => r.type === 'same').length,
    rows,
  };
}

export function diffAssets(leftId, rightId) {
  const left = getAsset(leftId);
  const right = getAsset(rightId);
  if (!left || !right) return null;
  if (left.kind !== 'prompt' || right.kind !== 'prompt') {
    throw new Error('Only prompt assets can be diffed');
  }
  return {
    left: { id: left.id, version: left.version, file: left.file },
    right: { id: right.id, version: right.version, file: right.file },
    diff: diffLines(left.content, right.content),
  };
}
