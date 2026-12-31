# V1.0 启动与验收清单

[首页](../README.md) · [项目路线](projects.md) · [工作台](http://127.0.0.1:4173)

V1.0 不是新框架，而是把已有能力收成可复现的个人工作台：课程、检索、评测、Prompt/Skills、模型实验室和产品经理助手共用同一套 Markdown 源文件。

## 启动

在仓库根目录执行：

```powershell
docker compose up -d web
```

浏览器打开 http://127.0.0.1:4173 。默认离线，不上传文档。停止用 `docker compose down`。

不用 Docker 时：`node tools/web.mjs`。

## 一键验收

```powershell
node tools/accept.mjs
```

通过条件：

| 检查 | 命令或接口 | 通过标准 |
|---|---|---|
| 课程与链接 | `node tools/check.mjs` | 75 课连续，本地链接有效 |
| 检索回归 | `node tools/knowledge-test.mjs` | 5 个术语命中目标讲义 |
| RAG 基准 | `node tools/rag-eval.mjs` | hybrid Hit@3 ≥ 80%，同时打印 Hit@1 |
| 黄金集评分 | `node tools/score-test.mjs` | 示范 A 3/8，B 7/8，D6 退化 |
| 资产目录 | `node tools/asset-test.mjs` | Prompt 与 Skill 可读取、可对照 |
| 模型网关 | `node tools/gateway-test.mjs` | 对比、降级、去标识 Trace |
| 产品经理助手 | `node tools/agent-pm-test.mjs` | 无证据停止，有证据交人复核 |
| Web 接口 | `node tools/web-test.mjs` | 版本 v1.0，安全拦截有效 |
| 运行中容器 | `GET /api/health` | `ok: true` 且 `version: v1.0` |

## 明确未完成

- 真实大模型调用质量未验证。
- 示范评测分数不是线上业绩。
- 当前是单人本地工作台，不是多租户生产系统。
- 尚未提交或推送到 GitHub。
