// Deterministic local Agent runtime simulator (no LLM/API calls).
// Demonstrates: step budget, HITL approval, timeout retry, and idempotency.
import assert from 'node:assert/strict';

function createStore() {
  const executedKeys = new Map();
  let writeCount = 0;
  return {
    get writeCount() { return writeCount; },
    sendNotice({ idempotencyKey, payload, failFirst = false }) {
      if (executedKeys.has(idempotencyKey)) {
        return { ok: true, deduplicated: true, receipt: executedKeys.get(idempotencyKey) };
      }
      if (failFirst) {
        // Simulate timeout AFTER server committed the write (classic distributed failure).
        writeCount++;
        const receipt = `RCPT-${writeCount}`;
        executedKeys.set(idempotencyKey, receipt);
        return { ok: false, error: 'TIMEOUT' };
      }
      writeCount++;
      const receipt = `RCPT-${writeCount}`;
      executedKeys.set(idempotencyKey, receipt);
      return { ok: true, deduplicated: false, receipt };
    }
  };
}

function runAgent({ actions, maxSteps = 4, approveWrite = () => true, store = createStore() }) {
  const trace = [];
  for (let step = 1; step <= actions.length; step++) {
    if (step > maxSteps) {
      trace.push({ step, status: 'STOPPED_BUDGET' });
      return { status: 'STOPPED_BUDGET', trace, writeCount: store.writeCount };
    }
    const act = actions[step - 1];
    if (act.type === 'read') {
      trace.push({ step, tool: act.tool, status: 'OK' });
      continue;
    }
    if (act.type === 'write') {
      if (!approveWrite(act)) {
        trace.push({ step, tool: act.tool, status: 'REJECTED_BY_HUMAN' });
        return { status: 'REJECTED_BY_HUMAN', trace, writeCount: store.writeCount };
      }
      const res = store.sendNotice(act);
      trace.push({ step, tool: act.tool, ...res });
      if (!res.ok && res.error === 'TIMEOUT') continue;
    }
  }
  return { status: 'COMPLETED', trace, writeCount: store.writeCount };
}

// Scenario 1: Write approved, first call times out after commit, retry with same idempotencyKey.
const s1 = runAgent({
  actions: [
    { type: 'read', tool: 'fetch_status' },
    { type: 'write', tool: 'send_notice', idempotencyKey: 'K-100', payload: 'v1', failFirst: true },
    { type: 'write', tool: 'send_notice', idempotencyKey: 'K-100', payload: 'v1', failFirst: false },
  ],
  approveWrite: () => true,
});
assert.equal(s1.status, 'COMPLETED');
assert.equal(s1.writeCount, 1);
assert.equal(s1.trace[2].deduplicated, true);

// Scenario 2: Human rejects write action.
const s2 = runAgent({
  actions: [
    { type: 'read', tool: 'fetch_status' },
    { type: 'write', tool: 'send_notice', idempotencyKey: 'K-200', payload: 'v2' },
  ],
  approveWrite: () => false,
});
assert.equal(s2.status, 'REJECTED_BY_HUMAN');
assert.equal(s2.writeCount, 0);

// Scenario 3: Loop exceeds step budget.
const s3 = runAgent({
  maxSteps: 2,
  actions: [
    { type: 'read', tool: 'fetch_status' },
    { type: 'read', tool: 'fetch_status' },
    { type: 'read', tool: 'fetch_status' },
  ],
});
assert.equal(s3.status, 'STOPPED_BUDGET');

console.log('Scenario 1 (Timeout + Idempotent Retry):', s1.status, 'writes=', s1.writeCount);
console.log('Scenario 2 (Human-in-the-loop Reject):', s2.status, 'writes=', s2.writeCount);
console.log('Scenario 3 (Max-Steps Budget Guard):', s3.status, 'steps=', s3.trace.length);
