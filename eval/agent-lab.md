# 第四模块实验｜离线验证 Agent 护栏：预算、审批与幂等

[第 26 课](../lessons/26.md) · [第 34 课](../lessons/34.md) · [第 35 课](../lessons/35.md) · [模拟器源码](../tools/agent-sim.mjs)

## 运行方式

在项目根目录执行 `node tools/agent-sim.mjs`（Node.js 18+，零依赖，不调用模型或外部接口）。

## 三个验证场景

| 场景 | 模拟情况 | 预期结果 | 验证的工程护栏 |
|---|---|---|---|
| 场景 1 | 写操作服务端已落库但返回超时，Agent 用相同幂等键重试 | `COMPLETED`，实际写入次数 = 1，重试命中去重 | 幂等性（Idempotency） |
| 场景 2 | 人工在审批节点拒绝写操作 | `REJECTED_BY_HUMAN`，实际写入次数 = 0 | 人工介入（HITL） |
| 场景 3 | 读操作循环超过 `maxSteps = 2` | `STOPPED_BUDGET` | 步数与费用预算上限 |

## 延伸练习

修改 `tools/agent-sim.mjs` 中场景 1 的第二次调用，把 `idempotencyKey` 改成不同的值（模拟没做幂等键的常见 Bug），观察 `writeCount` 如何变成 2。真实生产中，这就是“超时重试导致重复发通知/重复退款”的根因。
