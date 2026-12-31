import assert from 'node:assert/strict';
import { demoComparison, scorePredictions, goldenSet } from '../src/prompt-score.mjs';

assert.equal(goldenSet().length, 8);
const demo = demoComparison();
assert.equal(demo.left.exact, 3);
assert.equal(demo.right.exact, 7);
assert.deepEqual(demo.regressed, ['D6']);
assert.deepEqual(demo.improved, ['D2', 'D3', 'D4', 'D5', 'D7']);
assert.throws(() => scorePredictions({ Z9: { status: 'unknown', owner: null } }));
console.log('OK: prompt score module verified (demo A 3/8, B 7/8, regression D6)');
