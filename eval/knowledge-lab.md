# 个人知识库｜从 BM25 到带引用的可选生成

[课程目录](../docs/course.md) · [RAG 架构](../lessons/16.md) · [工程化](../lessons/56.md) · [CLI](../tools/knowledge.mjs) · [检索与适配器](../src/knowledge.mjs) · [回归测试](../tools/knowledge-test.mjs)

## 先离线验证（Node.js 18+）

在项目根目录运行：

```powershell
node tools/knowledge.mjs "幂等键"
node tools/knowledge.mjs --mode hybrid "Cohen Kappa"
node tools/knowledge-test.mjs
node tools/rag-eval.mjs
node tools/check.mjs
```

每次启动读取 lessons、notes、docs、templates、cases、playbooks、eval、prompts 目录第一层非隐藏 Markdown 普通文件。不读取根目录、子目录、JSON 或符号链接。请只在这些目录放适合本地检索的资料。按标题与约 750 字符分段，中文使用连续二字词组，英文使用词项。命令行默认按 BM25 计分；`--mode vector` 使用 256 维哈希词袋余弦，`--mode hybrid` 用 RRF 合并两路名次。练习标题所在段与含工具运行命令的片段乘以 0.55（教学启发式，查操作命令时可能适得其反）。排序后每个文件只留最高分片段，最多返回三份文件及片段起始行。目录中有相同词项也可能命中，排名不是置信度。无匹配和证据不足是两回事。

## 可选：生成带引用草稿

**默认离线。只有显式使用 --ask 且配置了模型和端点时，才会向该端点发送问题和最多三个原文片段。** 先用同一问题离线预览并确认所有资料都可外发。不要把真实密钥写入项目或命令历史；仅用受信任的、获准处理资料的 HTTPS 服务，在本地安全注入环境变量。配置 AIPMOS_ENDPOINT 为完整 Chat Completions 请求地址，AIPMOS_MODEL 为实际模型 ID，按需提供 AIPMOS_KEY。此处不要填只到 /v1 的基础地址。

```powershell
node tools/knowledge.mjs --ask "幂等键为什么能减少重复写入？"
```

超时 20 秒，不跟随重定向。未配置、无匹配、服务异常、截断、无引用或引用序号越界时不展示生成结论。只检查引用序号，不自动验证每句是否被引用支持。模型请求未做生产级鉴权、租户隔离或逐条事实核对。测试使用替身，不产生模型费用。

## Docker

[Compose 配置](../compose.yaml) 分两个服务。`search` 只读挂载选定目录、禁用容器网络、不传入模型密钥，适合一次性离线检索。`web` 常驻在 `127.0.0.1:4173`，默认混合检索；除 `docs` 外目录只读，不把密钥写进镜像。首次需本机已有镜像或允许 Docker 拉取官方镜像。无需安装 npm 包。

```powershell
docker compose config --quiet
docker compose run --rm search "幂等键"
docker compose up -d web
```

## 练习：什么时候才需要语义向量？

[检索基准](rag-queries.json) 已按精确术语、同义或改写问法、无答案分层。运行 `node tools/rag-eval.mjs`，同时看 Hit@3 和 Hit@1。当前向量通道是哈希词袋，用来暴露词法检索的盲区，不能代替语义 Embedding。精确术语若已被 BM25 稳定召回，先补同义样本，再决定是否接入向量模型。切分、权限、K 和生成模型保持一致。
