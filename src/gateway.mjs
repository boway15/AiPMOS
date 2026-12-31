// V0.5 Unified Model Gateway: provider registry, cost calc, failover routing & anonymized trace.
import crypto from 'node:crypto';

const DEFAULT_MODELS = [
  {
    id: 'mock-fast',
    name: 'Mock Fast (低成本小模型)',
    provider: 'mock',
    inputPricePerM: 0.5,
    outputPricePerM: 1.5,
    baseLatencyMs: 60,
    style: 'concise',
  },
  {
    id: 'mock-balanced',
    name: 'Mock Balanced (均衡通用模型)',
    provider: 'mock',
    inputPricePerM: 2.0,
    outputPricePerM: 8.0,
    baseLatencyMs: 140,
    style: 'structured',
  },
  {
    id: 'mock-reasoning',
    name: 'Mock Reasoning (高能力推理模型)',
    provider: 'mock',
    inputPricePerM: 8.0,
    outputPricePerM: 24.0,
    baseLatencyMs: 260,
    style: 'reasoning',
  },
];

function estimateTokens(text) {
  if (!text) return 0;
  const han = (text.match(/\p{Script=Han}/gu) || []).length;
  const other = text.length - han;
  return Math.max(1, Math.ceil(han * 1.5 + other * 0.35));
}

export function calcCost(model, inputTokens, outputTokens) {
  const inCost = (inputTokens * (model.inputPricePerM || 0)) / 1_000_000;
  const outCost = (outputTokens * (model.outputPricePerM || 0)) / 1_000_000;
  return Number((inCost + outCost).toFixed(6));
}

export function createGateway(env = process.env, send = fetch) {
  const models = DEFAULT_MODELS.map(m => ({ ...m }));
  if (env.AIPMOS_ENDPOINT && env.AIPMOS_MODEL) {
    models.push({
      id: env.AIPMOS_MODEL,
      name: `Live HTTPS (${env.AIPMOS_MODEL})`,
      provider: 'openai-compat',
      endpoint: env.AIPMOS_ENDPOINT,
      apiKey: env.AIPMOS_KEY || '',
      inputPricePerM: Number(env.AIPMOS_IN_PRICE || 2.0),
      outputPricePerM: Number(env.AIPMOS_OUT_PRICE || 8.0),
      baseLatencyMs: 0,
    });
  }

  const traces = [];
  const MAX_TRACES = 50;

  function recordTrace(entry) {
    traces.unshift(entry);
    if (traces.length > MAX_TRACES) traces.length = MAX_TRACES;
  }

  function listModels() {
    return models.map(({ apiKey, endpoint, ...pub }) => ({
      ...pub,
      live: pub.provider !== 'mock',
    }));
  }

  function getTraces() {
    return traces.slice(0, MAX_TRACES);
  }

  async function invokeSingle(modelId, { system = '', prompt = '', temperature = 0.2, maxTokens = 400, simulateError = false }) {
    const traceId = `tr_${crypto.randomBytes(4).toString('hex')}`;
    const model = models.find(m => m.id === modelId);
    const t0 = performance.now();
    if (!model) {
      return { ok: false, traceId, modelId, error: 'model_not_found', latencyMs: 0, cost: 0 };
    }
    const inputTokens = estimateTokens(system) + estimateTokens(prompt);

    if (simulateError) {
      const latencyMs = Math.round(performance.now() - t0) + 15;
      const fail = { ok: false, traceId, modelId, error: 'simulated_upstream_timeout', latencyMs, inputTokens, outputTokens: 0, cost: 0 };
      recordTrace({ traceId, ts: new Date().toISOString(), modelId, status: 'error', error: fail.error, latencyMs, inputTokens, outputTokens: 0, cost: 0, promptChars: prompt.length });
      return fail;
    }

    if (model.provider === 'mock') {
      const wait = Math.min(model.baseLatencyMs, 80);
      await new Promise(r => setTimeout(r, wait));
      const snippet = prompt.slice(0, 60).replace(/\s+/g, ' ');
      let output = '';
      if (model.style === 'concise') {
        output = `[Mock Fast | temp=${temperature}] 核心结论：针对「${snippet}」，建议先验证最小非 AI 基线，再设定可量化验收指标。`;
      } else if (model.style === 'structured') {
        output = `[Mock Balanced | temp=${temperature}]\n1. 任务目标：围绕「${snippet}」拆解输入与输出契约。\n2. 风险边界：明确缺失信息与冲突时的兜底策略。\n3. 验收指标：业务主指标 + 零容忍护栏。`;
      } else {
        output = `[Mock Reasoning | temp=${temperature}]\n- 前置假设：评估「${snippet}」的数据可得性与容错空间。\n- 方案对比：A(规则/模板) vs B(单模型+校验) vs C(路由降级)。\n- 建议：先在 50 条留出集上对比每成功任务总成本与 P95 延迟，再决定是否放量。`;
      }
      const outputTokens = Math.min(maxTokens, estimateTokens(output));
      const latencyMs = Math.round(performance.now() - t0);
      const cost = calcCost(model, inputTokens, outputTokens);
      recordTrace({ traceId, ts: new Date().toISOString(), modelId, status: 'ok', latencyMs, inputTokens, outputTokens, cost, promptChars: prompt.length });
      return { ok: true, traceId, modelId, modelName: model.name, output, latencyMs, inputTokens, outputTokens, cost, live: false };
    }

    try {
      const endpoint = new URL(model.endpoint);
      if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password) {
        throw new Error('invalid_endpoint');
      }
      const messages = [];
      if (system) messages.push({ role: 'system', content: system });
      messages.push({ role: 'user', content: prompt });
      const resp = await send(endpoint, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(20000),
        headers: {
          'Content-Type': 'application/json',
          ...(model.apiKey ? { Authorization: `Bearer ${model.apiKey}` } : {}),
        },
        body: JSON.stringify({ model: model.id, temperature, max_tokens: maxTokens, messages }),
      });
      if (!resp.ok) throw new Error(`http_${resp.status}`);
      const data = await resp.json();
      const output = data.choices?.[0]?.message?.content?.trim() || '';
      const inTok = data.usage?.prompt_tokens ?? inputTokens;
      const outTok = data.usage?.completion_tokens ?? estimateTokens(output);
      const latencyMs = Math.round(performance.now() - t0);
      const cost = calcCost(model, inTok, outTok);
      recordTrace({ traceId, ts: new Date().toISOString(), modelId, status: 'ok', latencyMs, inputTokens: inTok, outputTokens: outTok, cost, promptChars: prompt.length });
      return { ok: true, traceId, modelId, modelName: model.name, output, latencyMs, inputTokens: inTok, outputTokens: outTok, cost, live: true };
    } catch (err) {
      const latencyMs = Math.round(performance.now() - t0);
      const error = err.message || 'request_failed';
      recordTrace({ traceId, ts: new Date().toISOString(), modelId, status: 'error', error, latencyMs, inputTokens, outputTokens: 0, cost: 0, promptChars: prompt.length });
      return { ok: false, traceId, modelId, error, latencyMs, inputTokens, outputTokens: 0, cost: 0 };
    }
  }

  async function compare({ modelIds = ['mock-fast', 'mock-balanced', 'mock-reasoning'], system = '', prompt = '', temperature = 0.2, maxTokens = 400 }) {
    const selected = modelIds.slice(0, 4);
    const results = await Promise.all(selected.map(id => invokeSingle(id, { system, prompt, temperature, maxTokens })));
    return { promptChars: prompt.length, temperature, results };
  }

  async function routeWithFallback({ primary = 'mock-reasoning', fallback = 'mock-fast', system = '', prompt = '', temperature = 0.2, maxTokens = 400, simulatePrimaryFailure = false }) {
    const first = await invokeSingle(primary, { system, prompt, temperature, maxTokens, simulateError: simulatePrimaryFailure });
    if (first.ok) {
      return { status: 'primary_ok', usedModel: primary, downgraded: false, attempts: [first], final: first };
    }
    const second = await invokeSingle(fallback, { system, prompt, temperature, maxTokens, simulateError: false });
    if (second.ok) {
      return { status: 'fallback_ok', usedModel: fallback, downgraded: true, attempts: [first, second], final: second };
    }
    return { status: 'all_failed', usedModel: null, downgraded: true, attempts: [first, second], final: null };
  }

  return { listModels, getTraces, invokeSingle, compare, routeWithFallback };
}
