// One query, one attention head, three already-visible positions.
import assert from 'node:assert/strict';
const keys = [[2, 0], [0, 2], [0, 0]];
const values = [[10, 0], [0, 10], [2, 2]];
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const show = a => a.map(x => x.toFixed(4)).join(', ');
function attention(q) {
  const scores = keys.map(k => dot(q, k) / Math.sqrt(q.length));
  const exp = scores.map(x => Math.exp(x - Math.max(...scores)));
  const sum = exp.reduce((a, b) => a + b);
  const weights = exp.map(x => x / sum);
  const output = values[0].map((_, j) => dot(weights, values.map(v => v[j])));
  assert(Math.abs(weights.reduce((a, b) => a + b) - 1) < 1e-10);
  console.log(`Q=[${q}] scores=[${show(scores)}] weights=[${show(weights)}] output=[${show(output)}]`);
  return output;
}
const a = attention([1, 0]);
const b = attention([0, 1]);
assert(a[0] > a[1] && b[0] < b[1]);
assert(Math.abs(a[0] - b[1]) < 1e-10);
const uniform = attention([0, 0]);
assert.deepEqual(uniform.map(Math.round), [4, 4]);
