import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { buildIndex, documents } from '../src/knowledge.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));

export function runRagEval(search = buildIndex([...documents()])) {
  const queries = JSON.parse(fs.readFileSync(path.join(root, 'eval/rag-queries.json'), 'utf8'));
  const modes = ['bm25', 'vector', 'hybrid'];
  const summary = {};
  const details = [];

  for (const mode of modes) {
    let answerable = 0, hits = 0, top1 = 0, mrrSum = 0, noAnsTotal = 0, noAnsOk = 0;
    const t0 = performance.now();
    for (const q of queries) {
      const res = search(q.query, 3, mode);
      const files = res.map(r => r.file);
      if (q.expectedFile === null) {
        noAnsTotal++;
        if (files.length === 0) noAnsOk++;
      } else {
        answerable++;
        const rank = files.indexOf(q.expectedFile) + 1;
        if (rank > 0) { hits++; mrrSum += 1 / rank; }
        if (rank === 1) top1++;
      }
    }
    const elapsedMs = performance.now() - t0;
    summary[mode] = {
      hitAt3: answerable ? Number(((hits / answerable) * 100).toFixed(1)) : 0,
      hitAt1: answerable ? Number(((top1 / answerable) * 100).toFixed(1)) : 0,
      mrrAt3: answerable ? Number((mrrSum / answerable).toFixed(3)) : 0,
      noAnswerOk: `${noAnsOk}/${noAnsTotal}`,
      avgLatencyMs: Number((elapsedMs / queries.length).toFixed(2)),
    };
  }

  for (const q of queries) {
    const row = { id: q.id, query: q.query, expectedFile: q.expectedFile, type: q.type };
    for (const mode of modes) {
      const files = search(q.query, 3, mode).map(r => r.file);
      row[mode] = q.expectedFile === null ? files.length === 0 : files.includes(q.expectedFile);
      row[`${mode}Top1`] = files[0] || null;
    }
    details.push(row);
  }

  return { totalQueries: queries.length, summary, details };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = runRagEval();
  console.log('=== RAG Retrieval Benchmark (Top-3) ===');
  for (const [mode, m] of Object.entries(report.summary)) {
    console.log(`${mode.padEnd(7)} | Hit@3=${m.hitAt3}% | Hit@1=${m.hitAt1}% | MRR@3=${m.mrrAt3} | NoAns=${m.noAnswerOk} | Avg=${m.avgLatencyMs}ms`);
  }
  assert(report.summary.hybrid.hitAt3 >= 80, 'Expected hybrid Hit@3 >= 80%');
}
