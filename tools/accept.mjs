import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';

const checks = [
  ['check', 'tools/check.mjs'],
  ['knowledge', 'tools/knowledge-test.mjs'],
  ['rag-eval', 'tools/rag-eval.mjs'],
  ['score', 'tools/score-test.mjs'],
  ['assets', 'tools/asset-test.mjs'],
  ['gateway', 'tools/gateway-test.mjs'],
  ['pm-agent', 'tools/agent-pm-test.mjs'],
  ['web', 'tools/web-test.mjs'],
];

const results = [];
for (const [name, file] of checks) {
  const run = spawnSync(process.execPath, [file], { encoding: 'utf8' });
  const ok = run.status === 0;
  results.push({ name, ok, status: run.status });
  if (!ok) {
    console.error(run.stdout || '');
    console.error(run.stderr || '');
  }
}

let health = null;
try {
  const res = await fetch('http://127.0.0.1:4173/api/health');
  health = await res.json();
} catch {
  health = { ok: false, error: 'container_unreachable' };
}

const failed = results.filter(r => !r.ok);
console.log(JSON.stringify({ results, health }, null, 2));
assert.equal(failed.length, 0, `failed: ${failed.map(f => f.name).join(', ')}`);
assert.equal(health.ok, true);
assert.equal(health.version, 'v1.0');
console.log('OK: V1.0 acceptance passed');
