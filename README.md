# AI PM OS · AI 产品经理系统课与个人资产库

[知识地图](docs/map.md) → [学习进度](docs/course.md) → [第一课](lessons/01.md) · [90 天计划](docs/roadmap.md)

面向有 API、SQL、Docker 与 AI 编程基础的在职产品经理。目标是把同一个问题分别从**产品专家、解决方案架构师、独立开发者**三个视角讲清楚、做出来、验证好。课程按知识依赖推进，不预设行业。

## 第一次打开，先做这三件事

1. **看地图**：用十分钟了解从模型到商业决策的八个模块，在[学习清单](docs/course.md)标出能独立解释、但尚未验证的部分。
2. **建一份资产**：复制[知识卡](templates/card.md)，用自己的话区分预测、检索、生成和执行。
3. **学第一课**：完成[能力拆解练习](lessons/01.md)，换一个行业重做一次。能说清失败边界、给出反例，再勾选课程并贴上成果链接。

## 三条能力线

| 角色 | 核心问题 | 可直接复用 |
|---|---|---|
| 产品专家 | 解决什么任务，怎样证明有效？ | [PRD](templates/prd.md) · [实验](templates/experiment.md) · [复盘](templates/portfolio.md) |
| 解决方案架构师 | 为什么这样选，什么时候换方案？ | [技术选型](notes/selection.md) · [决策卡](templates/decision.md) · [知识卡示例](notes/embedding.md) |
| 独立开发者 | 如何最小化实现与维护成本？ | [六个项目](docs/projects.md) · [离线实验](eval/README.md) · [资产规范](docs/assets.md) |

## 选修案例，不影响主课进度

[跨境物流客服](cases/support.md) · [海外仓补货](cases/stock.md) · [客服决策示范](cases/decision.md) · [草稿 Prompt](prompts/support.md) · [工单复盘 SOP](playbooks/review.md)。这些是行业应用样例，不是必修项目或真实业绩。

## 使用与维护

- **Markdown + Obsidian**：选择“打开本地仓库”，指向项目根目录，收藏本页。相对链接也可在 GitHub 阅读，无需插件。
- **自研系统**：Markdown 与 JSON 仍是源文件。检索、评测和 Web 工作台已经按[项目路线](docs/projects.md)接到同一套原文上，学习勾选不依赖开发进度。
- **本地检查**：在仓库根目录执行 `node tools/check.mjs`（Node.js 18+，无外部依赖）。发布前阅读[提交规范](CONTRIBUTING.md)。

## 本地知识库与 Web 工作台（v1.0）

- **Web 可视化工作台**：运行 `node tools/web.mjs`，浏览器打开 `http://127.0.0.1:4173`（零依赖。仪表盘、75 课在线阅读与进度勾选写回 `docs/course.md`、默认混合检索、可选模型问答、资产中心复制原文）。命令行 `node tools/knowledge.mjs` 默认仍是 BM25，可用 `--mode hybrid` 或 `--mode vector` 对照。
- **一键验收**：运行 `node tools/accept.mjs`。启动与通过标准见[验收清单](docs/accept.md)。

v1.0 已建立完整个人工作台（课程、检索、评测、Prompt / Skills、模型实验室、产品经理助手与验收清单） Web 可视化知识管理系统与 8 个模块全部 75 课讲义、[企业 RAG](lessons/16.md)、[工程化与独立开发](lessons/56.md)、[商业化与战略](lessons/66.md)、[商业测算实验](eval/business-lab.md)、[战略一页纸](templates/strategy.md)、[提示词与上下文工程](lessons/09.md)、[Agent 智能体架构](lessons/26.md)、[AI 产品设计与方法论](lessons/36.md)、[AI 产品评测与数据闭环](lessons/46.md)、[Prompt 版本对照实验](eval/prompt-lab.md)、[Agent 护栏实验](eval/agent-lab.md)、[机会评估实验](eval/product-lab.md)、[评测指标与裁判校准实验](eval/eval-lab.md)、[第二课概率实验](lessons/02.md)、[第三课注意力实验](lessons/03.md)、资产模板和选修规则实验。课程勾选只表示个人实践验收进度。
