import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const local = f => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
const cases = local('eval/decisions.json');
const schema = local('prompts/decision.schema.json');
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const valid = v => object(v) && schema.required.every(k => Object.hasOwn(v, k)) &&
  Object.keys(v).every(k => Object.hasOwn(schema.properties, k)) &&
  schema.properties.status.enum.includes(v.status) &&
  (v.owner === null || (typeof v.owner === 'string' && new RegExp(schema.properties.owner.pattern).test(v.owner)));
const ids = new Set(cases.map(c => c.id));

function parse(value) {
  if (typeof value !== 'string') return value;
  try { return JSON.parse(value); } catch { return undefined; }
}

export function goldenSet() {
  return cases.map(({ id, transcript, expected }) => ({ id, transcript, expected }));
}

export function scorePredictions(pred) {
  if (!object(pred) || Object.keys(pred).some(id => !ids.has(id))) {
    throw new Error('Unexpected prediction ID or file format');
  }
  const rows = cases.map(({ id, expected }) => {
    const got = parse(pred[id]);
    const format = valid(got);
    const status = format && got.status === expected.status;
    const exact = status && got.owner === expected.owner;
    const falseConfirm = got?.status === 'confirmed' && expected.status !== 'confirmed';
    return { id, expected, got: got ?? null, format, status, exact, falseConfirm };
  });
  const summary = { n: rows.length };
  for (const key of ['format', 'status', 'exact', 'falseConfirm']) summary[key] = rows.filter(r => r[key]).length;
  summary.failed = rows.filter(r => !r.exact).map(r => r.id);
  return { summary, rows };
}

export function compareRuns(left, right) {
  const a = scorePredictions(left);
  const b = scorePredictions(right);
  const changes = a.rows.filter((row, i) => row.exact !== b.rows[i].exact);
  return {
    left: a.summary,
    right: b.summary,
    improved: changes.filter(row => !row.exact).map(row => row.id),
    regressed: changes.filter(row => row.exact).map(row => row.id),
    rows: a.rows.map((row, i) => ({
      id: row.id,
      expected: row.expected,
      left: row.got,
      right: b.rows[i].got,
      leftExact: row.exact,
      rightExact: b.rows[i].exact,
    })),
  };
}

export function demoComparison() {
  return {
    source: 'synthetic-demo',
    note: 'A/B 是手工编写的假想输出，不是调用模型测试两个 Prompt 的结果。',
    ...compareRuns(local('eval/demo-a.json'), local('eval/demo-b.json')),
  };
}
