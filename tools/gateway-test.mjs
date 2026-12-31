import assert from 'node:assert/strict';
import { createGateway, calcCost } from '../src/gateway.mjs';

assert.equal(calcCost({ inputPricePerM: 2, outputPricePerM: 8 }, 1000, 500), 0.006);

const gw = createGateway({});
const models = gw.listModels();
assert.equal(models.length, 3);
assert(models.every(m => m.live === false));

const cmp = await gw.compare({
  modelIds: ['mock-fast', 'mock-balanced', 'mock-reasoning'],
  prompt: '请分析企业知识库为什么需要混合检索',
  temperature: 0.2,
});
assert.equal(cmp.results.length, 3);
assert(cmp.results.every(r => r.ok && r.output.length > 10 && r.cost > 0));
assert(cmp.results[2].cost > cmp.results[0].cost);

const routed = await gw.routeWithFallback({
  primary: 'mock-reasoning',
  fallback: 'mock-fast',
  prompt: '测试主模型超时自动降级',
  simulatePrimaryFailure: true,
});
assert.equal(routed.status, 'fallback_ok');
assert.equal(routed.downgraded, true);
assert.equal(routed.usedModel, 'mock-fast');
assert.equal(routed.attempts.length, 2);
assert.equal(routed.attempts[0].ok, false);
assert.equal(routed.attempts[1].ok, true);

const traces = gw.getTraces();
assert(traces.length >= 5);
assert(traces.every(t => t.traceId && t.modelId && !Object.hasOwn(t, 'prompt')));

console.log(`OK: Gateway v0.5 verified (${models.length} mock models, compare, failover-downgrade, ${traces.length} anonymized traces)`);
