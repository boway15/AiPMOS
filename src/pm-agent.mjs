import { buildIndex, documents } from './knowledge.mjs';
import { loadCatalog, diffAssets } from './asset-catalog.mjs';
import { demoComparison } from './prompt-score.mjs';

const search = buildIndex([...documents()]);

function classify(goal) {
  const text = goal.toLowerCase();
  if (/prompt|提示词|决议|decision-v/.test(text)) return 'prompt-review';
  if (/评测|黄金集|回归|bad case|d6/.test(text)) return 'eval-check';
  if (/skill|复盘|工单/.test(text)) return 'skill-run';
  return 'research';
}

export function runPmAgent({ goal, maxSteps = 6 } = {}) {
  const task = String(goal || '').trim();
  if (!task || task.length > 500) {
    return { status: 'rejected', reason: 'goal_required', steps: [] };
  }
  const intent = classify(task);
  const steps = [];
  const push = (step) => {
    if (steps.length >= maxSteps) return false;
    steps.push({ n: steps.length + 1, ...step });
    return true;
  };

  push({ action: 'classify', status: 'ok', detail: { intent } });

  const hits = search(task, 3, 'hybrid');
  if (!hits.length) {
    push({ action: 'retrieve', status: 'stopped', detail: { reason: 'no_evidence' } });
    return {
      status: 'stopped',
      reason: 'no_evidence',
      intent,
      steps,
      recommendation: '没有检索到可引用原文。先改查询词，不要让模型补答案。',
    };
  }
  push({
    action: 'retrieve',
    status: 'ok',
    detail: { mode: 'hybrid', hits: hits.map(h => ({ file: h.file, line: h.line })) },
  });

  const catalog = loadCatalog();
  if (intent === 'prompt-review' || intent === 'eval-check') {
    const prompts = catalog.filter(i => i.kind === 'prompt' && i.task === 'information_extraction');
    push({
      action: 'select-assets',
      status: 'ok',
      detail: { prompts: prompts.map(p => p.id) },
    });
    const diff = diffAssets('decision-v1', 'decision-v2');
    push({
      action: 'diff-prompts',
      status: 'ok',
      detail: { left: 'decision-v1', right: 'decision-v2', added: diff.diff.added, removed: diff.diff.removed },
    });
    const demo = demoComparison();
    push({
      action: 'score-golden',
      status: demo.regressed.length ? 'needs_review' : 'ok',
      detail: {
        source: demo.source,
        leftExact: demo.left.exact,
        rightExact: demo.right.exact,
        improved: demo.improved,
        regressed: demo.regressed,
      },
    });
    return {
      status: 'needs_review',
      intent,
      steps,
      evidence: hits.map(h => ({ file: h.file, line: h.line, text: h.text.slice(0, 180) })),
      recommendation: '示范集上 B 整体更好，但 D6 退化：状态正确却丢失负责人。上线前必须人工复核，且这些分数不是真实模型成绩。',
      stop: 'human_review',
    };
  }

  if (intent === 'skill-run') {
    const skill = catalog.find(i => i.id === 'ticket-review');
    push({
      action: 'load-skill',
      status: skill ? 'ok' : 'stopped',
      detail: skill ? { id: skill.id, file: skill.file, guards: skill.guards } : { reason: 'skill_missing' },
    });
    return {
      status: skill ? 'needs_review' : 'stopped',
      intent,
      steps,
      evidence: hits.map(h => ({ file: h.file, line: h.line })),
      recommendation: skill
        ? '按工单复盘 Skill 执行：先写预期行为，再定位首处偏差，最后把反例写入回归集。缺少权限或来源时停止。'
        : '未找到复盘 Skill。',
      stop: 'human_review',
    };
  }

  push({
    action: 'draft-plan',
    status: 'ok',
    detail: {
      next: ['阅读命中原文', '对照非 AI 基线', '写出可证伪验收条件'],
    },
  });
  return {
    status: 'needs_review',
    intent,
    steps,
    evidence: hits.map(h => ({ file: h.file, line: h.line, text: h.text.slice(0, 180) })),
    recommendation: '已给出可引用原文。请先核对证据，再决定是否进入方案设计；本助手不自动改仓库、不自动调用外部模型。',
    stop: 'human_review',
  };
}
