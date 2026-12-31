import assert from 'node:assert/strict';
import { loadCatalog, getAsset, diffAssets, diffLines } from '../src/asset-catalog.mjs';

const items = loadCatalog();
assert(items.some(i => i.id === 'decision-v1' && i.kind === 'prompt'));
assert(items.some(i => i.id === 'decision-v2' && i.supersedes === 'decision-v1'));
assert(items.some(i => i.id === 'ticket-review' && i.kind === 'skill'));
assert.equal(getAsset('missing'), null);

const v2 = getAsset('decision-v2');
assert(v2.content.includes('transcript'));

const same = diffLines('a\nb', 'a\nb');
assert.equal(same.added, 0);
assert.equal(same.removed, 0);

const diff = diffAssets('decision-v1', 'decision-v2');
assert(diff.diff.added > 0);
assert(diff.diff.rows.some(r => r.type === 'added' && r.text.includes('transcript')));
assert.throws(() => diffAssets('decision-v1', 'ticket-review'));

console.log(`OK: asset catalog verified (${items.length} items, prompt diff added=${diff.diff.added})`);
