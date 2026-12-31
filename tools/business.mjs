import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const base = {tasks:1000, passRate:0.9, fee:3000, included:1000, extra:0, cost:1.2, minutes:6, billableHours:50, hourly:100, upkeep:500, setup:9000};
function calculate(changes) {
  assert(changes && typeof changes==='object' && !Array.isArray(changes));
  for(const [k,v] of Object.entries(changes)) assert(Object.hasOwn(base,k) && Number.isFinite(v) && v>=0, `Invalid ${k}`);
  const p={...base,...changes};
  assert(p.passRate<=1 && Number.isSafeInteger(p.tasks) && Number.isSafeInteger(p.included));
  const accepted=p.tasks*p.passRate;
  const revenue=p.fee+Math.max(0,p.tasks-p.included)*p.extra;
  const contribution=revenue-p.tasks*p.cost;
  const hours=Math.min(accepted*p.minutes/60,p.billableHours);
  const savings=hours*p.hourly;
  const net=savings-revenue-p.upkeep;
  const outlay=12*(revenue+p.upkeep)+p.setup;
  return {revenue,contribution,marginPct:revenue?100*contribution/revenue:null,perSuccess:accepted?contribution/accepted:null,hours,net,yearNet:12*net-p.setup,roiPct:outlay?100*(12*net-p.setup)/outlay:null,paybackMonths:net>0?p.setup/net:null};
}
const demo={'基准':{},'保守':{billableHours:30},'重度包月':{tasks:3000},'重度加量':{tasks:3000,extra:2}};
assert.equal(calculate({}).perSuccess,2);
assert.equal(calculate({}).paybackMonths,6);
assert.equal(calculate({}).yearNet,9000);
assert.equal(calculate(demo['保守']).paybackMonths,null);
assert.equal(calculate(demo['重度包月']).contribution,-600);
assert.equal(calculate(demo['重度加量']).contribution,3400);
assert.equal(calculate({tasks:0}).perSuccess,null);
assert(Math.abs(calculate({tasks:1}).hours-0.09)<1e-12);
assert.throws(()=>calculate({passRate:2}));
const scenarios=process.argv[2]?JSON.parse(readFileSync(process.argv[2],'utf8')):demo;
assert(scenarios && typeof scenarios==='object' && !Array.isArray(scenarios) && Object.keys(scenarios).length);
for (const [name,inputs] of Object.entries(scenarios)) {
  const result=calculate(inputs);
  console.log(name,JSON.stringify(result,(_,v)=>typeof v==='number'?Number(v.toFixed(2)):v));
}
