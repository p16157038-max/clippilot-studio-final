import { build } from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

await fs.mkdir('.qa', { recursive: true });
await build({ entryPoints: ['src/lib/directorReview.ts'], outfile: '.qa/director-review.mjs', bundle: true, platform: 'node', format: 'esm' });
const { analyzeProject, applyProposal, directorSourceSignature } = await import(pathToFileURL(path.resolve('.qa/director-review.mjs')));
const fixture = {
  schemaVersion: 2, id: 'director-review', title: 'A cup for everyday', brand: '陶光工房', product: '手作陶杯', price: 200,
  brief: { audience: 'People choosing a cup', goal: 'Help customers buy with a clear price', tone: 'Quiet', language: 'both', duration: 20, aspect: '9:16' },
  facts: [{ id: 'F1', label: 'Product', value: '手作陶杯 NT$200', source: 'Approved product card', approved: true }, { id: 'F2', label: 'Brand', value: '陶光工房', source: 'Brand card', approved: true }],
  wiki: [{ id: 'W1', title: 'Tone', content: 'Quiet, considered', source: 'Brand guide', approved: true }],
  assets: [
    { id: 'A1', name: 'Product', src: '/assets/demo/01-product.png', origin: 'Original image' },
    { id: 'A2', name: 'Glaze detail', src: '/assets/demo/01-product.png', origin: 'Same photo, new ID' },
    { id: 'A3', name: 'Daily context', src: '/assets/demo/03-detail.png', origin: 'Original image' },
    { id: 'A4', name: 'Brand close', src: '/assets/demo/04-lifestyle.png', origin: 'Original image' },
    { id: 'A5', name: 'Cup price', src: '/assets/demo/05-brand.png', origin: 'Original image' },
  ],
  scenes: [
    { id: 'S1', assetId: 'A1', title: 'Opening', lineZh: '慢慢選一件喜歡的物品', lineVi: 'Chọn điều bạn yêu thích', duration: 4, sourceIds: ['W1'] },
    { id: 'S2', assetId: 'A2', title: 'Glaze detail', lineZh: '細看日常的細節', lineVi: 'Ngắm những chi tiết đời thường', duration: 4, sourceIds: ['W1'] },
    { id: 'S3', assetId: 'A3', title: 'Daily context', lineZh: '留一刻給自己', lineVi: 'Dành một phút cho mình', duration: 4, sourceIds: ['W1'] },
    { id: 'S4', assetId: 'A4', title: 'Brand close', lineZh: '陶光工房', lineVi: '陶光工房', duration: 4, sourceIds: ['F2'] },
    { id: 'S5', assetId: 'A5', title: 'Product and price', lineZh: '手作陶杯・NT$200', lineVi: '手作陶杯・NT$200', duration: 4, sourceIds: ['F1'] },
  ], activeStrategyId: 'authored', style: { theme: 'atelier', characterInVideo: false },
  shoot: { completedSceneIds: ['S2'], notes: { S2: 'Use side light' } },
};
const clone = () => structuredClone(fixture);
const cases = [];
function check(name, action) { action(); cases.push({ name, passed: true }); }
const authored = project => ({ ...project, brief: { ...project.brief, duration: undefined }, scenes: project.scenes.map(({ duration, motion, ...scene }) => scene).sort((a, b) => a.id.localeCompare(b.id)) });

check('review measures exact timeline and detects currency without an audience-performance score', () => {
  const review = analyzeProject(fixture, 'en');
  assert.deepEqual(review.metrics, { totalDuration: 20, sceneCount: 5, uniqueImageCount: 4, productRevealAt: 16, priceRevealAt: 16 });
  assert.ok(review.findings.find(item => item.id === 'late-price').reason.includes('80%'));
  assert.ok(review.findings.find(item => item.id === 'late-product').reason.includes('16'));
  assert.ok(review.method.includes('no model call'));
  assert.equal('score' in review, false);
});
check('repeated-photo finding follows the exact source even when asset IDs differ', () => {
  const result = analyzeProject(fixture, 'en').findings.find(item => item.id === 'photo:S2');
  assert.ok(result);
  const next = applyProposal(fixture, result.proposal, 'en');
  assert.equal(next.scenes[0].motion.preset, 'push-in');
  assert.equal(next.scenes[1].motion.preset, 'pull-out');
  assert.deepEqual(next.assets, fixture.assets);
  const unique = clone(); unique.assets[1].src = '/assets/demo/02-lime.png';
  assert.equal(analyzeProject(unique, 'en').findings.some(item => item.id === 'photo:S2'), false);
});
check('three creative lenses produce distinct scene orders from the same authored material', () => {
  const lenses = analyzeProject(fixture, 'en').lenses;
  assert.deepEqual(lenses.map(item => item.id), ['sensory', 'choice', 'reveal']);
  assert.equal(new Set(lenses.map(item => item.changes.order.join(','))).size, 3);
  assert.equal(lenses[0].changes.order[0], 'S2');
  assert.equal(lenses[1].changes.order[0], 'S5');
  assert.equal(lenses[2].changes.order[0], 'S3');
  assert.ok(lenses.every(item => item.changes.order.at(-1) === 'S4'));
});
check('every lens preserves facts, source references, original photos, copy, IDs, shoot notes and input', () => {
  const original = JSON.stringify(fixture);
  for (const proposal of analyzeProject(fixture, 'en').lenses) {
    const next = applyProposal(fixture, proposal, 'en');
    assert.deepEqual(authored(next), authored(fixture));
    assert.notEqual(next, fixture);
    assert.notEqual(next.scenes[0], fixture.scenes.find(scene => scene.id === next.scenes[0].id));
  }
  assert.equal(JSON.stringify(fixture), original);
});
check('caption pacing remedy uses a measured reading floor and removes the actual density finding', () => {
  const dense = clone(); dense.brief.language = 'zh'; dense.scenes[0].lineZh = '細看日常的細節'.repeat(8); dense.scenes[0].duration = 2;
  const finding = analyzeProject(dense, 'en').findings.find(item => item.id === 'reading:S1');
  assert.ok(finding.reason.includes('characters'));
  const next = applyProposal(dense, finding.proposal, 'en');
  assert.ok(next.scenes[0].duration >= dense.scenes[0].lineZh.length / 8);
  assert.equal(analyzeProject(next, 'en').findings.some(item => item.id === 'reading:S1'), false);
  assert.deepEqual(authored(next), authored(dense));
});
check('Vietnamese-only density ignores inactive Chinese and both-language uses the stricter floor', () => {
  const dense = clone(); dense.scenes[0].lineZh = '字'.repeat(96); dense.scenes[0].lineVi = Array(24).fill('từ').join(' '); dense.scenes[0].duration = 2;
  dense.brief.language = 'vi';
  const vi = analyzeProject(dense, 'en').findings.find(item => item.id === 'reading:S1');
  assert.equal(vi.proposal.changes.scenes[0].duration, 8);
  dense.brief.language = 'both';
  assert.equal(analyzeProject(dense, 'en').findings.find(item => item.id === 'reading:S1').proposal.changes.scenes[0].duration, 12);
});
check('authored tracks drive density and reveal checks without reading inactive Chinese or Vietnamese', () => {
  const project = clone();
  project.brief.language = 'en';
  project.scenes[0].lineZh = '字'.repeat(200);
  project.scenes[0].captions = { en: 'A quiet start' };
  assert.equal(analyzeProject(project, 'en').findings.some(item => item.id === 'reading:S1'), false);
  assert.equal(analyzeProject(project, 'en').metrics.priceRevealAt, null);
  project.scenes[0].captions.en = 'a'.repeat(120);
  project.scenes[2].captions = { en: '手作陶杯 · NT$200' };
  const review = analyzeProject(project, 'en');
  assert.equal(review.metrics.priceRevealAt, 8);
  assert.equal(review.findings.find(item => item.id === 'reading:S1').proposal.changes.scenes[0].duration, 5);
});
check('oversized captions and full film budget require manual editing rather than an invalid auto-fix', () => {
  const dense = clone(); dense.scenes[0].lineZh = '字'.repeat(161);
  assert.equal(analyzeProject(dense, 'en').findings.find(item => item.id === 'reading:S1').proposal, undefined);
  dense.scenes = Array.from({ length: 6 }, (_, i) => ({ ...structuredClone(dense.scenes[0]), id: `full-${i}`, duration: 20, lineZh: i ? '短句' : '字'.repeat(160) }));
  dense.scenes[0].duration = 19;
  const atBudget = analyzeProject(dense, 'en').findings.find(item => item.id === 'reading:full-0');
  assert.ok(atBudget?.proposal); // 119 -> 120 is permitted exactly.
  dense.scenes.push({ ...structuredClone(dense.scenes[1]), id: 'extra', duration: 1 });
  assert.equal(analyzeProject(dense, 'en').findings.find(item => item.id === 'reading:full-0').proposal, undefined);
});
check('weighted pacing keeps the exact full-film frame budget and caption floors', () => {
  const review = analyzeProject(fixture, 'en');
  const finding = review.findings.find(item => item.id === 'uniform-pacing');
  assert.ok(finding?.proposal);
  const next = applyProposal(fixture, finding.proposal, 'en');
  assert.equal(next.scenes.reduce((sum, scene) => sum + Math.round(scene.duration * 24), 0), 480);
  assert.ok(new Set(next.scenes.map(scene => scene.duration)).size > 1);
  assert.ok(next.scenes.every(scene => scene.duration >= 1 && scene.duration <= 20 && scene.lineZh.length / scene.duration <= 8 && scene.lineVi.split(/\s+/).length / scene.duration <= 3));
  assert.deepEqual(authored(next), authored(fixture));
});
check('missing product captions stay missing instead of inventing unsupported information', () => {
  const project = clone(); project.scenes[4].lineZh = '安靜的片刻'; project.scenes[4].lineVi = 'Một phút yên tĩnh';
  const review = analyzeProject(project, 'en');
  assert.equal(review.metrics.productRevealAt, null);
  assert.equal(review.metrics.priceRevealAt, null);
  assert.ok(review.findings.find(item => item.id === 'missing-product-name'));
  assert.ok(review.lenses.find(item => item.id === 'choice').description.includes('No recognizable'));
  for (const item of review.lenses) assert.deepEqual(authored(applyProposal(project, item)), authored(project));
});
check('currency recognition does not confuse 200 with 2000 or unrelated numbers', () => {
  const project = clone(); project.scenes[4].lineZh = '手作陶杯・NT$2000'; project.scenes[4].lineVi = '200 people';
  assert.equal(analyzeProject(project).metrics.priceRevealAt, null);
  project.scenes[4].lineZh = '手作陶杯・新臺幣 200';
  assert.equal(analyzeProject(project).metrics.priceRevealAt, 16);
});
check('late price is contextual to the brief instead of treating every reveal as an error', () => {
  const project = clone(); project.brief.goal = 'Tell a quiet sensory story';
  const review = analyzeProject(project, 'en');
  assert.equal(review.findings.some(item => item.id === 'late-price'), false);
  assert.equal(review.findings.find(item => item.id === 'late-product').severity, 'suggestion');
});
check('locale changes editorial explanations without changing proposed project data', () => {
  const en = analyzeProject(fixture, 'en'), zh = analyzeProject(fixture, 'zh-TW');
  assert.notEqual(en.lenses[0].title, zh.lenses[0].title);
  for (let i = 0; i < en.lenses.length; i++) assert.deepEqual(applyProposal(fixture, en.lenses[i], 'en'), applyProposal(fixture, zh.lenses[i], 'zh-TW'));
});
check('any newer authored or source edit invalidates the reviewed proposal', () => {
  const proposal = analyzeProject(fixture, 'en').lenses[0];
  for (const mutate of [p => p.facts[0].approved = false, p => p.assets[0].src += '?new', p => p.scenes[1].lineZh += '。', p => p.brief.goal += 'new', p => p.shoot.notes.S2 += 'new']) {
    const project = clone(); mutate(project);
    assert.throws(() => applyProposal(project, proposal, 'en'), /project changed/);
  }
});
check('tampered proposals cannot write copy, assets or arbitrary project fields', () => {
  const base = analyzeProject(fixture, 'en').lenses[0];
  for (const changes of [{ facts: [] }, { scenes: [{ sceneId: 'S1', lineZh: 'invented promotion' }] }, { scenes: [{ sceneId: 'S1', assetId: 'A5' }] }, { scenes: [{ sceneId: 'unknown', duration: 2 }] }]) {
    assert.throws(() => applyProposal(fixture, { ...base, changes }, 'en'), /unsafe/);
  }
  assert.equal(fixture.scenes[0].lineZh, '慢慢選一件喜歡的物品');
});
check('orders are exact permutations and duplicate patches cannot overwrite a scene twice', () => {
  const base = analyzeProject(fixture).lenses[0];
  for (const order of [['S1'], ['S1', 'S2', 'S3', 'S4', 'S4'], ['S1', 'S2', 'S3', 'S4', 'bad']]) assert.throws(() => applyProposal(fixture, { ...base, changes: { order } }));
  assert.throws(() => applyProposal(fixture, { ...base, changes: { scenes: [{ sceneId: 'S1', duration: 3 }, { sceneId: 'S1', duration: 2 }] } }));
});
check('invalid motion, fractional frames and out-of-range durations are refused before mutation', () => {
  const base = analyzeProject(fixture).lenses[0];
  for (const patch of [{ duration: 0 }, { duration: 21 }, { duration: NaN }, { duration: 2.01 }, { motion: { preset: 'spin', intensity: .5, fade: false } }, { motion: { preset: 'push-in', intensity: 1.1, fade: false } }]) assert.throws(() => applyProposal(fixture, { ...base, changes: { scenes: [{ sceneId: 'S1', ...patch }] } }));
});
check('single-scene and empty projects avoid fabricated scene anchors', () => {
  const project = clone(); project.scenes = [{ ...project.scenes[4], duration: 6 }];
  for (const lens of analyzeProject(project).lenses) assert.deepEqual(applyProposal(project, lens).scenes.map(scene => scene.id), ['S5']);
  project.scenes = [];
  assert.equal(analyzeProject(project).lenses.length, 0);
  assert.equal(analyzeProject(project).metrics.productRevealAt, null);
});
check('a tighter opening reduces actual elapsed time without changing any caption or photo', () => {
  const project = clone(); project.scenes[0].duration = 8;
  const review = analyzeProject(project, 'en');
  const finding = review.findings.find(item => item.id === 'long-opening');
  const next = applyProposal(project, finding.proposal, 'en');
  assert.equal(next.scenes[0].duration, 2.5);
  assert.ok(analyzeProject(next, 'en').metrics.totalDuration < review.metrics.totalDuration);
  assert.deepEqual(authored(next), authored(project));
});
check('missing or empty photo placeholders do not count as actual image coverage or repeated photos', () => {
  const project = clone(); project.assets = [];
  project.scenes[1].assetId = project.scenes[0].assetId;
  let review = analyzeProject(project, 'en');
  assert.equal(review.metrics.uniqueImageCount, 0);
  assert.equal(review.findings.some(item => item.id.startsWith('photo:')), false);
  project.assets = [{ ...fixture.assets[0], src: '' }];
  review = analyzeProject(project, 'en');
  assert.equal(review.metrics.uniqueImageCount, 0);
  assert.equal(review.findings.some(item => item.id.startsWith('photo:')), false);
});

await fs.mkdir('docs/evidence', { recursive: true });
await fs.writeFile('docs/evidence/director-review-tests.json', JSON.stringify({ suite: 'Contextual editorial findings, story lenses and safe proposal application', passed: cases.length, total: cases.length, method: 'Pure project-data tests; no provider call, image recognition or external user study', cases }, null, 2) + '\n');
console.log(`${cases.length}/${cases.length} director-review checks passed`);
