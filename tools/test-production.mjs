import { build } from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

await fs.mkdir('.qa', { recursive: true });
await build({ entryPoints: ['src/lib/production.ts'], outfile: '.qa/production.mjs', bundle: true, platform: 'node', format: 'esm' });
const { buildProductionPlan, productionFingerprint, readProductionReview, updateProductionReview, isProductionReviewed, reviewStorageKey, buildProductionBrief, isEmbeddedProductionImage } = await import(pathToFileURL(path.resolve('.qa/production.mjs')));
const fixture = {
  schemaVersion: 2, id: 'production-fixture', title: 'A daily cup', brand: '陶光工房', product: '陶杯', price: 200,
  brief: { audience: 'People choosing a cup', goal: 'Help customers choose', tone: 'Quiet', language: 'both', duration: 8, aspect: '9:16' },
  facts: [{ id: 'F1', label: 'Product', value: '陶杯 NT$200', source: 'Product card', approved: true }],
  wiki: [{ id: 'W1', title: 'Tone', content: 'Quiet and honest', source: 'Brand guide', approved: true }],
  assets: [{ id: 'A1', name: 'Cup', src: '/assets/demo/01-product.png', origin: 'Original photo' }, { id: 'A2', name: 'Cup detail', src: '/assets/demo/02-lime.png', origin: 'Original photo' }],
  scenes: [{ id: 'S1', assetId: 'A1', title: 'Opening', lineZh: '留一刻，給自己', lineVi: 'Một khoảnh khắc cho mình', duration: 4, sourceIds: ['W1'] }, { id: 'S2', assetId: 'A2', title: 'Choose the cup', lineZh: '陶杯・NT$200', lineVi: '陶杯・NT$200', duration: 4, sourceIds: ['F1'] }],
  activeStrategyId: 'authored', style: { theme: 'atelier', characterInVideo: true }, shoot: { completedSceneIds: ['S1'], notes: { S1: 'Use soft side light' } },
};
const clone = () => structuredClone(fixture), cases = [];
function check(name, fn) { fn(); cases.push({ name, passed: true }); }
check('readiness reports exact counts and output dimensions without an invented score', () => {
  const result = buildProductionPlan(fixture, 'en');
  assert.deepEqual(result.metrics, { sceneCount: 2, assignedImages: 2, distinctImages: 2, supportedScenes: 2, duration: 8, width: 720, height: 1280 });
  assert.equal(result.validation.errors.length, 0); assert.equal(result.nextTask.id, 'review');
  assert.equal('score' in result, false); assert.equal('commercialReady' in result, false);
});
check('timeline uses actual frame-quantized scene duration rather than the brief target', () => {
  const next = clone(); next.scenes[0].duration = 4.1; next.scenes[1].duration = 4.2;
  const result = buildProductionPlan(next, 'en');
  assert.equal(result.metrics.duration, (98 + 101) / 24);
  assert.equal(result.scenes[1].start, 98 / 24); assert.equal(result.scenes[1].end, (98 + 101) / 24);
});
check('repeated photos are detected by image source even when asset IDs differ', () => {
  const next = clone(); next.assets[1].src = next.assets[0].src;
  const result = buildProductionPlan(next, 'en');
  assert.equal(result.metrics.distinctImages, 1); assert.equal(result.scenes[1].repeatedFrom, 1);
  assert.equal(result.advisories.find(item => item.id === 'repeat:S2').sceneId, 'S2');
  assert.equal(result.validation.errors.length, 0);
});
check('unapproved citations lead to a concrete source task for the affected scene', () => {
  const next = clone(); next.facts[0].approved = false;
  const result = buildProductionPlan(next, 'en');
  assert.equal(result.metrics.supportedScenes, 1); assert.equal(result.nextTask.destination, 'wiki');
  assert.equal(result.nextTask.sceneId, 'S2'); assert.ok(result.validation.errors.length);
});
check('an approved but empty source cannot masquerade as supported content', () => {
  const next = clone(); next.wiki[0].content = '';
  const result = buildProductionPlan(next, 'en');
  assert.equal(result.scenes[0].sourcesReady, false);
  assert.ok(result.validation.errors.some(text => text.includes('without content')));
});
check('missing photos create a shot-planning task and do not count as covered', () => {
  const next = clone(); next.scenes[1].assetId = 'MISSING';
  const result = buildProductionPlan(next, 'en');
  assert.equal(result.metrics.assignedImages, 1); assert.equal(result.nextTask.id, 'photo');
  assert.equal(result.nextTask.sceneId, 'S2'); assert.equal(result.nextTask.destination, 'shotcoach');
});
check('unsupported remote assets remain uncovered and fail preflight', () => {
  const next = clone(); next.assets[0].src = 'https://example.com/track.png';
  const result = buildProductionPlan(next, 'en');
  assert.equal(result.scenes[0].image, undefined); assert.equal(result.metrics.assignedImages, 1);
  assert.ok(result.validation.errors.some(text => text.includes('unsupported photo')));
});
check('caption completeness follows the authored subtitle language', () => {
  const next = clone(); next.brief.language = 'vi'; next.scenes[0].lineZh = '';
  assert.equal(buildProductionPlan(next, 'en').scenes[0].copyReady, true);
  next.brief.language = 'both';
  assert.equal(buildProductionPlan(next, 'en').scenes[0].copyReady, false);
  assert.equal(buildProductionPlan(next, 'en').nextTask.sceneId, 'S1');
});
check('reading density is an advisory with a stated threshold, not an export blocker', () => {
  const next = clone(); next.brief.language = 'zh'; next.scenes[0].lineZh = '字'.repeat(32);
  assert.equal(buildProductionPlan(next, 'en').scenes[0].captionPressure, false);
  next.scenes[0].lineZh += '字';
  const result = buildProductionPlan(next, 'en'); assert.equal(result.scenes[0].captionPressure, true);
  assert.ok(result.advisories.find(item => item.id === 'caption:S1')); assert.equal(result.validation.errors.length, 0);
});
check('known dimensions yield a resolution advisory while unknown dimensions stay unknown', () => {
  const unknown = buildProductionPlan(fixture, 'en'); assert.equal(unknown.scenes[0].lowResolution, false); assert.equal(unknown.scenes[0].dimensions, undefined);
  const known = buildProductionPlan(fixture, 'en', { '/assets/demo/01-product.png': { width: 500, height: 700 } });
  assert.equal(known.scenes[0].lowResolution, true); assert.ok(known.advisories.find(item => item.id === 'resolution:S1'));
  assert.equal(buildProductionPlan(fixture, 'en', { '/assets/demo/01-product.png': { width: NaN, height: -1 } }).scenes[0].dimensions, undefined);
});
check('price contradictions use the existing export contract rather than a separate permissive check', () => {
  const next = clone(); next.scenes[1].lineZh = '陶杯 NT$150';
  const result = buildProductionPlan(next, 'en'); assert.ok(result.validation.errors.some(text => text.includes('150')));
  assert.equal(result.nextTask.id, 'edit');
});
check('an empty timeline gives actionable errors without dividing by zero', () => {
  const next = clone(); next.scenes = []; next.assets = [];
  const result = buildProductionPlan(next, 'en');
  assert.deepEqual(result.scenes, []); assert.equal(result.metrics.duration, 0); assert.equal(result.metrics.assignedImages, 0);
  assert.ok(result.validation.errors.length); assert.equal(result.nextTask.destination, 'studio');
});
check('manual review parsing rejects stale state and unknown or duplicate checks', () => {
  const key = productionFingerprint(fixture);
  assert.deepEqual(readProductionReview({ fingerprint: 'old', checked: ['facts', 'rights', 'playback'] }, key), { fingerprint: key, checked: [] });
  assert.deepEqual(readProductionReview({ fingerprint: key, checked: ['facts', 'facts', 'unknown'] }, key).checked, ['facts']);
  assert.deepEqual(readProductionReview(null, key).checked, []);
});
check('all three human checks are required, and toggling is immutable', () => {
  const key = productionFingerprint(fixture), original = { fingerprint: key, checked: [] };
  let review = updateProductionReview(original, key, 'facts', true);
  assert.equal(isProductionReviewed(review, key), false); assert.deepEqual(original.checked, []);
  review = updateProductionReview(updateProductionReview(review, key, 'rights', true), key, 'playback', true);
  assert.equal(isProductionReviewed(review, key), true);
  review = updateProductionReview(review, key, 'rights', false); assert.equal(isProductionReviewed(review, key), false);
});
check('authored edits, source changes and photo bytes invalidate review but UI locale does not', () => {
  const key = productionFingerprint(fixture), review = { fingerprint: key, checked: ['facts', 'rights', 'playback'] };
  for (const change of [p => p.scenes[0].lineZh += '新', p => p.wiki[0].approved = false, p => p.assets[0].src += '?changed', p => p.price = 201, p => p.scenes.reverse()]) {
    const next = clone(); change(next); assert.notEqual(productionFingerprint(next), key); assert.equal(isProductionReviewed(review, productionFingerprint(next)), false);
  }
  buildProductionPlan(fixture, 'en'); buildProductionPlan(fixture, 'zh-TW');
  assert.equal(productionFingerprint(fixture), key); assert.equal(isProductionReviewed(review, key), true);
});
check('cached photo tokens still detect a source mutation on the same asset object', () => {
  const next = clone(), old = productionFingerprint(next);
  next.assets[0].src = '/assets/demo/03-detail.png';
  assert.notEqual(productionFingerprint(next), old);
  assert.equal(productionFingerprint(next), productionFingerprint(structuredClone(next)));
});
check('planning and brief creation never mutate the authored project or review', () => {
  const project = clone(), review = { fingerprint: productionFingerprint(project), checked: ['facts'] };
  const before = JSON.stringify({ project, review }); buildProductionPlan(project, 'en'); buildProductionBrief(project, review, 'en');
  assert.equal(JSON.stringify({ project, review }), before);
});
check('offline brief includes actual scene timing, copy, notes and source status', () => {
  const project = clone(); project.wiki.push({ id: 'W2', title: 'Draft', content: 'Not approved yet', source: 'Draft source', approved: false });
  const html = buildProductionBrief(project, { fingerprint: productionFingerprint(project), checked: ['facts'] }, 'en', {}, '6 Dec 2026');
  assert.ok(html.includes('0.00–4.00s')); assert.ok(html.includes('Use soft side light'));
  assert.ok(html.includes('Not approved yet')); assert.ok(html.includes('W2 · Not approved'));
  assert.ok(html.includes('☑ Brand and price manually checked')); assert.ok(html.includes('☐ Image and copy rights confirmed'));
  assert.ok(html.includes('6 Dec 2026')); assert.ok(!html.includes('<script'));
});
check('brief safely escapes hostile authored text and allows only embedded raster image data', () => {
  const project = clone(); project.title = '<img src=x onerror=alert(1)>'; project.scenes[0].lineZh = '</p><script>alert(1)</script>';
  const html = buildProductionBrief(project, { fingerprint: productionFingerprint(project), checked: [] }, 'en', { A1: 'data:image/png;base64,YWJj', A2: 'https://example.com/track.jpg' });
  assert.ok(html.includes('&lt;script&gt;')); assert.equal(html.includes('<script>'), false);
  assert.ok(html.includes('src="data:image/png;base64,YWJj"')); assert.equal(html.includes('src="https://'), false);
  assert.ok(html.includes("default-src 'none'")); assert.ok(html.includes('No embedded photo'));
  assert.equal(isEmbeddedProductionImage('data:image/svg+xml;base64,YQ=='), false);
  assert.equal(isEmbeddedProductionImage('data:text/html;base64,YQ=='), false);
});
check('review storage keys isolate projects and cannot collide through delimiters', () => {
  assert.notEqual(reviewStorageKey('a:b'), reviewStorageKey('a%3Ab'));
  assert.notEqual(reviewStorageKey('project-one'), reviewStorageKey('project-two'));
});
const report = { suite: 'Production readiness, snapshot-bound manual review and offline handoff', passed: cases.length, total: cases.length, cases, scope: 'Pure data and HTML-contract checks; responsive layout, browser downloads and actual user review are verified separately.' };
await fs.mkdir('docs/evidence', { recursive: true });
await fs.writeFile('docs/evidence/production-tests.json', JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report));
