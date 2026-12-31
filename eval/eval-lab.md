# 第六模块实验｜混淆矩阵指标与模型裁判校准

[第 48 课](../lessons/48.md) · [第 50 课](../lessons/50.md) · [评测速查](../notes/eval-framework.md) · [脚本源码](../tools/eval-metrics.mjs)

## 运行方式

在项目根目录执行 `node tools/eval-metrics.mjs`（Node.js 18+，零依赖，离线运行）。

## 实验内容

1. **不均衡分类对比**：在 100 条样本（仅 10 条正例）上，对比全判负例的 Model A 与均衡检测的 Model B。两者准确率同为 `90.0%`，但 Model A 的 Recall/F1 为 `0%`，而 Model B 的 Recall 达 `80.0%`、F1 为 `61.5%`。
2. **模型裁判对齐（Cohen's Kappa）**：在 10 条人工盲评样本上，计算裁判与人工的一致率、剔除随机一致后的 Cohen's Kappa，并列出具体分歧样本（`J4` 漏检幻觉、`J7` 过度严苛）。

## 延伸练习

把 `judgePairs` 替换成你用真实模型裁判跑出的 30–50 条二元判定结果，优先复查 `human=0, judge=1`（裁判放过了错误）的样本，迭代你的裁判评分细则。
