import assert from 'node:assert/strict';
import { createServer } from '../src/web-server.mjs';

const server = createServer();
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const base = `http://127.0.0.1:${port}`;

try {
  // 1. Static HTML
  const home = await fetch(`${base}/`);
  assert.equal(home.status, 200);
  assert((await home.text()).includes('AI PM OS'));

  // 2. Overview API
  const ov = await (await fetch(`${base}/api/overview`)).json();
  assert.equal(ov.version, 'v1.0');
  assert.equal(ov.course.total, 75);
  const health = await (await fetch(`${base}/api/health`)).json();
  assert.equal(health.ok, true);
  assert.equal(health.version, 'v1.0');
  assert(health.capabilities.includes('pm-agent'));
  assert(ov.docsCount >= 100);

  // 3. Read allowed doc & block path traversal
  const doc = await fetch(`${base}/api/doc?path=lessons/01.md`);
  assert.equal(doc.status, 200);
  assert((await doc.json()).content.includes('第 01 课'));

  const bad1 = await fetch(`${base}/api/doc?path=../README.md`);
  assert.equal(bad1.status, 404);
  const bad2 = await fetch(`${base}/api/doc?path=src/knowledge.mjs`);
  assert.equal(bad2.status, 404);

  // 4. Search API
  const sr = await (await fetch(`${base}/api/search?q=${encodeURIComponent('幂等键')}`)).json();
  assert(sr.hits.some(h => h.file === 'lessons/35.md'));
  const ev = await (await fetch(`${base}/api/rag-eval`)).json();
  assert.equal(ev.totalQueries, 25);
  assert(ev.summary.hybrid.hitAt3 >= 80);
  assert(typeof ev.summary.hybrid.hitAt1 === 'number');

  // 4b. Model Gateway & Lab APIs
  const lm = await (await fetch(`${base}/api/lab/models`)).json();
  assert(lm.models.length >= 3);
  const lc = await (await fetch(`${base}/api/lab/compare`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: '测试多模型对比' }) })).json();
  assert.equal(lc.results.length, 3);
  const lr = await (await fetch(`${base}/api/lab/route`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: '测试降级', simulatePrimaryFailure: true }) })).json();
  assert.equal(lr.status, 'fallback_ok');
  assert.equal(lr.downgraded, true);

  const cat = await (await fetch(`${base}/api/assets/catalog`)).json();
  assert(cat.prompts.length >= 3);
  assert(cat.skills.length >= 1);
  const item = await (await fetch(`${base}/api/assets/item?id=decision-v2`)).json();
  assert(item.content.includes('transcript'));
  const diff = await (await fetch(`${base}/api/assets/diff`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ left: 'decision-v1', right: 'decision-v2' }) })).json();
  assert(diff.diff.added > 0);
  const badDiff = await fetch(`${base}/api/assets/diff`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ left: 'decision-v1', right: 'ticket-review' }) });
  assert.equal(badDiff.status, 400);

  const golden = await (await fetch(`${base}/api/eval/golden`)).json();
  assert.equal(golden.cases.length, 8);
  assert.equal(golden.demo.left.exact, 3);
  assert.equal(golden.demo.right.exact, 7);
  assert.deepEqual(golden.demo.regressed, ['D6']);
  const scored = await (await fetch(`${base}/api/eval/score`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ predictions: { D1: { status: 'confirmed', owner: '任晓' } } }) })).json();
  assert.equal(scored.summary.exact, 1);
  assert.equal(scored.summary.n, 8);

  const agent = await (await fetch(`${base}/api/agent/run`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ goal: '对比会议决议 Prompt 并检查黄金集回归' }) })).json();
  assert.equal(agent.status, 'needs_review');
  assert(agent.steps.some(s => s.action === 'score-golden'));
  const agentMiss = await (await fetch(`${base}/api/agent/run`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ goal: 'qznomatch989823' }) })).json();
  assert.equal(agentMiss.reason, 'no_evidence');

  // 5. Ask API (offline fallback when env not set)
  const ask = await (await fetch(`${base}/api/ask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ q: 'RoPE' }),
  })).json();
  assert.equal(ask.result.status, 'not_configured');

  // 6. Toggle lesson progress and restore original state
  const t1 = await (await fetch(`${base}/api/course/toggle`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: '01' }),
  })).json();
  const t2 = await (await fetch(`${base}/api/course/toggle`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: '01' }),
  })).json();
  assert.equal(t1.done, !t2.done);

  console.log(`OK: Web v1.0 API verified on port ${port} (overview, doc, security, search, ask-fallback, toggle)`);
} finally {
  server.close();
}
