# 第五模块实验｜AI 需求机会评估与硬门槛过滤

[第 37 课](../lessons/37.md) · [设计速查](../notes/product-design.md) · [脚本源码](../tools/opportunity-score.mjs)

## 运行方式

在项目根目录执行 `node tools/opportunity-score.mjs`（Node.js 18+，零依赖）。

## 核心演示

脚本对 4 个候选需求按 **价值（40%）+ 数据可得性（30%）+ 容错空间（30%）** 打分，并叠加两条硬门槛：
- **数据可得性 ≤ 1**：直接标为 `BLOCK_DATA_FIRST`（先补数据，不做模型）。
- **容错空间 ≤ 1**：直接标为 `REDESIGN_TO_ASSIST`（不能全自动，必须改造成人工辅助）。

## 练习

把你手头的 3–5 个真实 AI 需求替换进 `candidates` 数组，运行脚本，看哪些高呼声需求其实应该先补数据或降级为辅助形态。
