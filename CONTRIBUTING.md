# 维护与 GitHub 发布

[项目入口](README.md) · [资产标准](docs/assets.md)

1. 优先使用合成数据。不得提交订单、聊天原文、地址、商业机密、密钥或内部系统链接。忽略规则不能自动脱敏，也不能保护已跟踪文件。
2. 新笔记添加相对链接；变更业务规则同时补正例和反例。运行 `node tools/check.mjs`。
3. 首次发布前确认目标账户、仓库可见性、文档和代码的授权范围。未确定开源许可前，不假设可自由再分发。
4. 用 `git status --short` 查看待提交内容，按文件或目录明确添加，再运行 `git diff --cached --check` 和 `git diff --cached` 人工复核。确认后本地提交。
5. 仅在本人确认后关联正确的 GitHub 远端。新建空仓库可执行 `git remote add origin <仓库地址>`，核对 `git remote -v`，再执行 `git push -u origin main`。若远端已有历史，先协调合并，不强推。
