// Zero-dependency offline evaluation metrics & LLM-as-a-Judge alignment demo.
import assert from 'node:assert/strict';

function classificationMetrics({ tp, fp, fn, tn }) {
  const total = tp + fp + fn + tn;
  const accuracy = (tp + tn) / total;
  const precision = tp + fp === 0 ? 0 : tp / (tp + fp);
  const recall = tp + fn === 0 ? 0 : tp / (tp + fn);
  const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
  return { total, accuracy, precision, recall, f1 };
}

function judgeAlignment(pairs) {
  const n = pairs.length;
  let agree = 0, hPos = 0, jPos = 0;
  const disagreements = [];
  for (const { id, human, judge } of pairs) {
    if (human === judge) agree++;
    else disagreements.push({ id, human, judge });
    if (human === 1) hPos++;
    if (judge === 1) jPos++;
  }
  const po = agree / n;
  const pe = (hPos / n) * (jPos / n) + ((n - hPos) / n) * ((n - jPos) / n);
  const kappa = pe === 1 ? 1 : (po - pe) / (1 - pe);
  return { n, agreement: po, kappa, disagreements };
}

const pct = v => `${(v * 100).toFixed(1)}%`;

// Part 1: Same 90% accuracy, completely different product value (100 samples, 10 true positives).
const modelA = classificationMetrics({ tp: 0, fp: 0, fn: 10, tn: 90 });
const modelB = classificationMetrics({ tp: 8, fp: 8, fn: 2, tn: 82 });
console.log('=== Part 1: Confusion Matrix (10% positive rate) ===');
console.log('Model A (all negative):', `Acc=${pct(modelA.accuracy)} P=${pct(modelA.precision)} R=${pct(modelA.recall)} F1=${pct(modelA.f1)}`);
console.log('Model B (balanced):    ', `Acc=${pct(modelB.accuracy)} P=${pct(modelB.precision)} R=${pct(modelB.recall)} F1=${pct(modelB.f1)}`);
assert.equal(modelA.accuracy, 0.9);
assert.equal(modelB.accuracy, 0.9);
assert(modelB.f1 > modelA.f1);

// Part 2: LLM-as-a-Judge vs Human binary rubric (1 = grounded, 0 = hallucinated).
const judgePairs = [
  { id: 'J1', human: 1, judge: 1 },
  { id: 'J2', human: 1, judge: 1 },
  { id: 'J3', human: 0, judge: 0 },
  { id: 'J4', human: 0, judge: 1 }, // judge missed hallucination
  { id: 'J5', human: 1, judge: 1 },
  { id: 'J6', human: 0, judge: 0 },
  { id: 'J7', human: 1, judge: 0 }, // judge over-strict
  { id: 'J8', human: 0, judge: 0 },
  { id: 'J9', human: 1, judge: 1 },
  { id: 'J10', human: 1, judge: 1 },
];
const align = judgeAlignment(judgePairs);
console.log('=== Part 2: LLM-as-a-Judge vs Human Alignment ===');
console.log(`N=${align.n} Agreement=${pct(align.agreement)} CohenKappa=${align.kappa.toFixed(3)}`);
console.log('Disagreements:', align.disagreements.map(d => `${d.id}(H=${d.human},J=${d.judge})`).join(', '));
assert.equal(align.agreement, 0.8);
assert.equal(align.disagreements.length, 2);
assert(align.kappa > 0.5 && align.kappa < 0.7);
