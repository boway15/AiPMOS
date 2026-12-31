import fs from 'node:fs';
import assert from 'node:assert/strict';
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const local = f => read(new URL('../'+f,import.meta.url));
const cases = local('eval/decisions.json');
const schema = local('prompts/decision.schema.json');
const args = process.argv.slice(2);
assert(args.length===0 || args.length===2,'Usage: node tools/prompt-eval.mjs [a.json b.json]');
const inputs = args.length ? args.map(read) : ['a','b'].map(id=>local(`eval/demo-${id}.json`));
const object = v => v !== null && typeof v==='object' && !Array.isArray(v);
// Only the two-field contract in decision.schema.json is supported.
const valid = v => object(v) && schema.required.every(k=>Object.hasOwn(v,k)) &&
  Object.keys(v).every(k=>Object.hasOwn(schema.properties,k)) &&
  schema.properties.status.enum.includes(v.status) &&
  (v.owner===null || (typeof v.owner==='string' && new RegExp(schema.properties.owner.pattern).test(v.owner)));
const ids = new Set(cases.map(c=>c.id));
assert(cases.length && ids.size===cases.length && cases.every(c=>valid(c.expected)));
const parse = value => {
  if(typeof value!=='string') return value;
  try { return JSON.parse(value); } catch { return undefined; }
};
console.log(args.length?'User-supplied predictions':'Synthetic demo only; no model called');
const results=inputs.map((pred,index)=>{
  assert(object(pred) && Object.keys(pred).every(id=>ids.has(id)), 'Unexpected prediction ID or file format');
  const rows=cases.map(({id,expected})=>{
    const got=parse(pred[id]);
    const format=valid(got);
    const status=format && got.status===expected.status;
    const exact=status && got.owner===expected.owner;
    const falseConfirm=got?.status==='confirmed' && expected.status!=='confirmed';
    return {id,format,status,exact,falseConfirm};
  });
  const summary={};
  for(const key of ['format','status','exact','falseConfirm']) summary[key]=rows.filter(r=>r[key]).length;
  console.log(index?'B':'A', {n:rows.length,...summary, failed:rows.filter(r=>!r.exact).map(r=>r.id)});
  return rows;
});
const changes=results[0].filter((a,i)=>a.exact!==results[1][i].exact);
console.log('Improved:',changes.filter(a=>!a.exact).map(a=>a.id),'Regressed:',changes.filter(a=>a.exact).map(a=>a.id));
if(!args.length){
  assert.deepEqual(results.map(rows=>rows.filter(r=>r.exact).length),[3,7]);
  assert.deepEqual(changes.filter(a=>a.exact).map(a=>a.id),['D6']);
}
