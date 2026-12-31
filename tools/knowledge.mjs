import {buildIndex,generate} from '../src/knowledge.mjs';
const args=process.argv.slice(2);
let ask=false;
let mode='bm25';
while (args[0]?.startsWith('--')) {
  const flag=args.shift();
  if (flag==='--ask') ask=true;
  else if (flag==='--mode') mode=args.shift();
  else {
    console.error('用法：node tools/knowledge.mjs [--ask] [--mode bm25|vector|hybrid] "查询内容（最多 500 字符）"');
    process.exitCode=1;
    break;
  }
}
const query=args.join(' ').trim();
const modes=new Set(['bm25','vector','hybrid']);
if (process.exitCode) {
  // invalid flag already reported
} else if (!modes.has(mode)) {
  console.error('用法：node tools/knowledge.mjs [--ask] [--mode bm25|vector|hybrid] "查询内容（最多 500 字符）"');
  process.exitCode=1;
} else if (!query || query.length>500) {
  console.error('用法：node tools/knowledge.mjs [--ask] [--mode bm25|vector|hybrid] "查询内容（最多 500 字符）"');
  process.exitCode=1;
} else {
  const hits=buildIndex()(query, 3, mode);
  if(!hits.length) console.log('未找到匹配片段，请改用课程术语或至少两个连续汉字。');
  hits.forEach((h,i)=>console.log(`\n[${i+1}] ${h.file}:${h.line}\n${h.text}`));
  if(ask && hits.length){
    const result=await generate(query,hits);
    console.log(result.answer?`\n模型草稿（请核对原文）：\n${result.answer}`:`\n仅返回原文：${result.status}`);
  }
}
