import assert from 'node:assert/strict';
import { runPmAgent } from '../src/pm-agent.mjs';

const empty = runPmAgent({ goal: '' });
assert.equal(empty.status, 'rejected');

const miss = runPmAgent({ goal: 'qznomatch989823' });
assert.equal(miss.status, 'stopped');
assert.equal(miss.reason, 'no_evidence');

const prompt = runPmAgent({ goal: '对比会议决议 Prompt 并检查黄金集回归' });
assert.equal(prompt.intent, 'prompt-review');
assert.equal(prompt.status, 'needs_review');
assert(prompt.steps.some(s => s.action === 'diff-prompts'));
assert(prompt.steps.some(s => s.action === 'score-golden' && s.detail.regressed.includes('D6')));
assert(prompt.steps.length <= 6);

const research = runPmAgent({ goal: '幂等键为什么能减少重复写入' });
assert.equal(research.intent, 'research');
assert(research.evidence.length > 0);
assert.equal(research.stop, 'human_review');

console.log('OK: PM agent verified (reject, no-evidence stop, prompt review with D6, research with evidence)');
