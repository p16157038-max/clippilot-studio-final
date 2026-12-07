import { build } from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

await fs.mkdir('.qa', { recursive: true });
const modules = {};
for (const name of ['engine', 'campaign', 'motion', 'directorReview', 'production']) {
  const file = `.qa/treatment-workflows-${name}.mjs`;
  await build({ entryPoints: [`src/lib/${name}.ts`], outfile: file, bundle: true, platform: 'node', format: 'esm' });
  modules[name] = await import(pathToFileURL(path.resolve(file)));
}
const { starterProject, makeStrategies, projectDiff } = modules.engine;
const { makeCampaignPlans } = modules.campaign;
const { applyMotionPreset, alignProjectToBeat } = modules.motion;
const { analyzeProject, applyProposal } = modules.directorReview;
const { productionFingerprint, readProductionReview } = modules.production;
const treatments = ['cinematic', 'editorial', 'kinetic'];
const fixture = starterProject(), cases = [];
function check(name, fn) { fn(); cases.push({ name, passed: true }); }

check('fresh demonstration selects a film treatment explicitly', () => {
  assert.equal(fixture.style.treatment, 'cinematic');
});
check('legacy projects without treatment remain unchanged during story generation', () => {
  const legacy = structuredClone(fixture); delete legacy.style.treatment;
  const before = JSON.stringify(legacy); makeStrategies(legacy);
  assert.equal(JSON.stringify(legacy), before);
  assert.equal('treatment' in legacy.style, false);
});
check('version comparison distinguishes treatment changes from story changes', () => {
  const next = structuredClone(fixture); next.style.treatment = 'editorial';
  assert.deepEqual(next.scenes, fixture.scenes);
  assert.deepEqual(projectDiff(fixture, next, 'en'), ['Film visual treatment changed']);
  assert.deepEqual(projectDiff(fixture, next, 'zh-TW'), ['影片編排風格不同']);
});
check('narrative strategy generation never silently changes a selected visual treatment', () => {
  for (const treatment of treatments) {
    const project = structuredClone(fixture); project.style.treatment = treatment;
    const before = JSON.stringify(project); const strategies = makeStrategies(project);
    for (const strategy of strategies) {
      const selected = { ...project, activeStrategyId: strategy.id, scenes: structuredClone(strategy.scenes) };
      assert.equal(selected.style.treatment, treatment);
      assert.deepEqual(selected.facts, project.facts);
      assert.deepEqual(selected.assets, project.assets);
    }
    assert.equal(JSON.stringify(project), before);
  }
});
check('all campaign aspect-ratio adaptations preserve the chosen film treatment', () => {
  for (const treatment of treatments) {
    const project = structuredClone(fixture); project.style.treatment = treatment;
    const before = JSON.stringify(project), plans = makeCampaignPlans(project);
    assert.deepEqual(plans.map(plan => plan.project.brief.aspect), ['9:16', '1:1', '16:9']);
    assert.ok(plans.every(plan => plan.project.style.treatment === treatment));
    assert.equal(JSON.stringify(project), before);
  }
});
check('Creative Lab motion and beat helpers retain the visual treatment and source photos', () => {
  for (const treatment of treatments) {
    const project = structuredClone(fixture); project.style.treatment = treatment;
    for (const next of [applyMotionPreset(project, 'social'), alignProjectToBeat(project, 100, 4)]) {
      assert.equal(next.style.treatment, treatment);
      assert.deepEqual(next.assets, project.assets);
      assert.deepEqual(next.facts, project.facts);
    }
  }
});
check('director story and pacing proposals preserve the selected treatment', () => {
  for (const treatment of treatments) {
    const project = structuredClone(fixture); project.style.treatment = treatment;
    const review = analyzeProject(project, 'en');
    const proposals = [...review.lenses, ...review.findings.flatMap(finding => finding.proposal ? [finding.proposal] : [])];
    assert.ok(proposals.length >= 3);
    for (const proposal of proposals) assert.equal(applyProposal(project, proposal, 'en').style.treatment, treatment);
  }
});
check('treatment edits invalidate snapshot-bound manual export review', () => {
  const key = productionFingerprint(fixture), review = { fingerprint: key, checked: ['facts', 'rights', 'playback'] };
  assert.equal(readProductionReview(review, key).checked.length, 3);
  const next = structuredClone(fixture); next.style.treatment = 'kinetic';
  const changed = productionFingerprint(next);
  assert.notEqual(changed, key);
  assert.deepEqual(readProductionReview(review, changed).checked, []);
});
check('an old director proposal cannot overwrite a newly selected treatment', () => {
  const project = structuredClone(fixture), proposal = analyzeProject(project, 'en').lenses[0];
  project.style.treatment = 'editorial';
  assert.throws(() => applyProposal(project, proposal, 'en'), /project changed/i);
  assert.equal(project.style.treatment, 'editorial');
});
check('one custom photo cycles through every staged scene without resurrecting sample photos', () => {
  const project = structuredClone(fixture);
  project.assets.push({ id: 'upload-1', name: 'Own product', src: 'data:image/png;base64,YWJj', origin: 'User photo' });
  const before = JSON.stringify(project);
  for (const strategy of makeStrategies(project)) assert.ok(strategy.scenes.every(scene => scene.assetId === 'upload-1'));
  assert.equal(JSON.stringify(project), before);
});
check('three custom photos all appear in each direction in current assignment order without samples', () => {
  const project = structuredClone(fixture);
  const custom = [1, 2, 3].map(id => ({ id: `upload-${id}`, name: `Own ${id}`, src: `data:image/png;base64,${id}`, origin: 'User photo' }));
  project.assets.push(...custom); project.scenes[0].assetId = 'upload-3'; project.scenes[1].assetId = 'upload-1';
  const before = JSON.stringify(project);
  const strategies = makeStrategies(project);
  for (const strategy of strategies) {
    assert.deepEqual([...new Set(strategy.scenes.map(scene => scene.assetId))].sort(), ['upload-1', 'upload-2', 'upload-3']);
    assert.ok(strategy.scenes.every(scene => scene.assetId.startsWith('upload-')));
  }
  assert.equal(strategies[0].scenes[0].assetId, 'upload-3');
  assert.equal(strategies[1].scenes[0].assetId, 'upload-2');
  assert.equal(JSON.stringify(project), before);
});
check('photo preference does not rewrite captions, source references, IDs, durations or strategy metadata', () => {
  const project = structuredClone(fixture);
  const withoutPhotos = makeStrategies(project);
  project.assets.push({ id: 'own-photo', name: 'Own photo', src: 'data:image/png;base64,YWJj', origin: 'User photo' });
  const stripPhoto = strategies => strategies.map(strategy => ({ ...strategy, scenes: strategy.scenes.map(({ assetId, ...scene }) => scene) }));
  assert.deepEqual(stripPhoto(makeStrategies(project)), stripPhoto(withoutPhotos));
});
check('strategy staging with zero photos is safe and leaves missing-photo validation visible', () => {
  const project = structuredClone(fixture); project.assets = [];
  for (const strategy of makeStrategies(project)) assert.ok(strategy.scenes.every(scene => scene.assetId === ''));
  assert.equal(project.assets.length, 0);
});

const report = { suite: 'Visual treatment retention across authored workflows', passed: cases.length, total: cases.length, cases,
  method: 'Pure data and snapshot regression checks. Actual rendered appearance and MP4 decoding are verified separately.' };
await fs.mkdir('docs/evidence', { recursive: true });
await fs.writeFile('docs/evidence/treatment-workflow-tests.json', JSON.stringify(report, null, 2) + '\n');
console.log(`${cases.length}/${cases.length} treatment workflow checks passed`);
