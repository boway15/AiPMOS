import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {shipment, stock} from '../src/policy.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const read = f => fs.readFileSync(f, 'utf8');
const samples = JSON.parse(read('eval/cases.json'));
const ids = new Set();
for (const [id, task, input, expected] of samples) {
  assert(!ids.has(id), `Duplicate: ${id}`);
  ids.add(id);
  assert.equal({shipment, stock}[task](input), expected, id);
}
assert(samples.some(s => s[1] === 'stock') && samples.some(s => s[1] === 'shipment'));
const numbers = [...read('docs/course.md').matchAll(/^- \[[ xX]\] (\d+) /gm)].map(m => Number(m[1]));
assert.deepEqual(numbers, Array.from({length:75}, (_,i) => i+1));
let links=0, docs=0;
function walk(dir) {
  for (const entry of fs.readdirSync(dir, {withFileTypes:true})) {
    if (entry.name.startsWith('.') || ['node_modules','private','raw','exports'].includes(entry.name)) continue;
    const file = path.join(dir,entry.name);
    if (entry.isDirectory()) walk(file);
    if (!entry.isFile() || !file.endsWith('.md')) continue;
    docs++;
    for (const [,url] of read(file).matchAll(/\]\(([^)]+)\)/g)) {
      if (/^(https?:|mailto:|#)/.test(url)) continue;
      const target = path.relative('.',path.resolve(dir,decodeURIComponent(url.split('#')[0])));
      assert(!target.startsWith('..') && !path.isAbsolute(target),`${file}: ${url}`);
      let folder='.';
      for (const segment of target.split(path.sep)) {
        assert(fs.readdirSync(folder).includes(segment), `${file}: ${url}`);
        folder=path.join(folder,segment);
      }
      links++;
    }
  }
}
walk('.');
console.log(`OK: ${docs} documents, ${links} local links, ${numbers.length} lessons, ${ids.size} rule checks`);
