import { createServer } from '../src/web-server.mjs';

const host = process.env.AIPMOS_HOST || '127.0.0.1';
const port = Number(process.env.AIPMOS_PORT || 4173);

const server = createServer();
server.listen(port, host, () => {
  console.log(`AI PM OS v1.0 Web 已启动: http://${host}:${port}`);
  console.log('数据源：本地 Markdown 仓库（修改课程勾选将直接同步至 docs/course.md）');
});
