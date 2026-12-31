// A hand-built conditional probability tree, not a trained language model.
import assert from 'node:assert/strict';
const p = Number(process.argv[2] ?? 0.6);
assert(Number.isFinite(p) && p >= 0 && p <= 1, 'Expected P(已决定) in [0,1]');
const tree = [
  ['已决定', p, [['周五发布', 0.55], ['延期发布', 0.45]]],
  ['建议', 1-p, [['周五发布', 0.95], ['延期发布', 0.05]]],
];
const best = rows => rows.reduce((a,b) => b[1] > a[1] ? b : a);
const pct = n => `${(100*n).toFixed(2)}%`;
const paths = [];
for (const [prefix, first, options] of tree) {
  assert(Math.abs(options.reduce((s,row) => s+row[1],0)-1)<1e-10);
  for (const [suffix, next] of options) {
    paths.push([prefix+suffix, first*next]);
    console.log(`${prefix+suffix}: ${pct(first)} × ${pct(next)} = ${pct(first*next)}`);
  }
}
assert(Math.abs(paths.reduce((s,row) => s+row[1],0)-1)<1e-10);
const [prefix, first, options] = best(tree);
const [suffix, next] = best(options);
const greedy = [prefix+suffix, first*next];
const winner = best(paths);
console.log(`逐步贪心：${greedy[0]} (${pct(greedy[1])})`);
console.log(`全树最高：${winner[0]} (${pct(winner[1])})`);
if (p === 0.6) {
  assert.equal(greedy[0], '已决定周五发布');
  assert.equal(winner[0], '建议周五发布');
}
if (p === 0.8) assert.equal(winner[0], '已决定周五发布');
