// Deterministic AI opportunity scoring helper (teaching model, zero dependencies).
// Formula: score = (value * 0.4 + data * 0.3 + tolerance * 0.3), with hard gates on data & tolerance.
import assert from 'node:assert/strict';

const candidates = [
  { id: 'OPP-1', name: '高风险自动退款审批', value: 5, data: 4, tolerance: 1 },
  { id: 'OPP-2', name: '客服草稿辅助（带引用）', value: 4, data: 5, tolerance: 4 },
  { id: 'OPP-3', name: '线下口头会议自动定责', value: 5, data: 1, tolerance: 2 },
  { id: 'OPP-4', name: '内部周报自动汇总', value: 3, data: 4, tolerance: 5 },
];

function evaluate(item) {
  const score = Number((item.value * 0.4 + item.data * 0.3 + item.tolerance * 0.3).toFixed(2));
  let decision = 'PROCEED_MVP';
  if (item.data <= 1) decision = 'BLOCK_DATA_FIRST';
  else if (item.tolerance <= 1) decision = 'REDESIGN_TO_ASSIST';
  else if (score < 3.5) decision = 'DEFER';
  return { ...item, score, decision };
}

const ranked = candidates.map(evaluate).sort((a, b) => b.score - a.score);
for (const r of ranked) {
  console.log(`${r.id} | ${r.name} | score=${r.score} | ${r.decision}`);
}

assert.equal(ranked[0].id, 'OPP-2');
assert.equal(ranked.find(x => x.id === 'OPP-1').decision, 'REDESIGN_TO_ASSIST');
assert.equal(ranked.find(x => x.id === 'OPP-3').decision, 'BLOCK_DATA_FIRST');
