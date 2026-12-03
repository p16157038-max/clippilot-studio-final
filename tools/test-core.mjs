import { build } from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

await fs.mkdir('.qa', { recursive: true });
await build({ entryPoints: ['src/lib/video.ts'], outfile: '.qa/video.mjs', bundle: true, platform: 'node', format: 'esm' });
const { validateProject, buildSrt } = await import(pathToFileURL(path.resolve('.qa/video.mjs')));
await build({ entryPoints: ['src/lib/engine.ts'], outfile: '.qa/engine.mjs', bundle: true, platform: 'node', format: 'esm' });
const { starterProject, makeStrategies, retrieveSources, projectDiff } = await import(pathToFileURL(path.resolve('.qa/engine.mjs')));
const p = {
  schemaVersion: 2, id: 'test', title: '查核測試', brand: '晴青飲所', product: '青檸氣泡飲', price: 60,
  brief: { audience: '學生', goal: '商品介紹', tone: '清新', language: 'both', duration: 10, aspect: '9:16' },
  facts: [{ id: 'F1', label: '售價', value: '青檸氣泡飲每杯 NT$60', source: '虛構商品資料卡', approved: true }],
  wiki: [], assets: [{ id: 'A1', name: '測試照片', src: '/assets/demo/01-product.png', origin: 'AI概念圖' }],
  scenes: [{ id: 'S1', assetId: 'A1', title: '介紹', lineZh: '青檸氣泡飲，NT$60。', lineVi: 'Nước chanh có ga, NT$60.', duration: 4.13, sourceIds: ['F1'] }, { id: 'S2', assetId: 'A1', title: '收尾', lineZh: '為午後留一點清新。', lineVi: 'Một chút tươi mát cho buổi chiều.', duration: 5.87, sourceIds: ['F1'] }],
  activeStrategyId: 'intro', style: { theme: 'atelier', characterInVideo: false },
};
const cases = [];
function check(name, fn) { fn(); cases.push({ name, passed: true }); }
check('valid source-grounded bilingual project', () => assert.deepEqual(validateProject(p).errors, []));
check('incorrect price rejected', () => { const v = structuredClone(p); v.scenes[0].lineZh = '只要 NT$50'; assert.ok(validateProject(v).errors.some(x => x.includes('50'))); });
check('price must have support in cited source', () => { const v = structuredClone(p); v.facts[0].value = '青檸氣泡飲'; assert.ok(validateProject(v).errors.some(x => x.includes('價格'))); });
check('unapproved source rejected', () => { const v = structuredClone(p); v.facts[0].approved = false; assert.ok(validateProject(v).errors.some(x => x.includes('未確認'))); });
check('invented promotion rejected', () => { const v = structuredClone(p); v.scenes[0].lineZh = '買一送一'; assert.ok(validateProject(v).errors.some(x => x.includes('買一送一'))); });
check('foreign unsupported claim rejected', () => { const v = structuredClone(p); v.scenes[0].lineVi = 'Miễn phí'; assert.ok(validateProject(v).errors.some(x => x.includes('外文'))); });
check('duplicate stable scene IDs rejected', () => { const v = structuredClone(p); v.scenes[1].id = 'S1'; assert.ok(validateProject(v).errors.some(x => x.includes('重複'))); });
check('missing original asset rejected', () => { const v = structuredClone(p); v.scenes[1].assetId = 'missing'; assert.ok(validateProject(v).errors.some(x => x.includes('圖片'))); });
check('invalid duration rejected', () => { const v = structuredClone(p); v.scenes[0].duration = 0; assert.ok(validateProject(v).errors.some(x => x.includes('秒數'))); });
check('frame-quantized timeline matches SRT boundaries', () => { const srt = buildSrt(p); assert.ok(srt.includes('00:00:00,000 --> 00:00:04,125')); assert.ok(srt.includes('00:00:04,125 --> 00:00:10,000')); assert.ok(srt.includes(p.scenes[0].lineVi)); });
check('Chinese-only SRT excludes Vietnamese', () => { const v = structuredClone(p); v.brief.language = 'zh'; assert.ok(!buildSrt(v).includes(v.scenes[0].lineVi)); });
check('validation does not mutate project', () => { const before = JSON.stringify(p); validateProject(p); buildSrt(p); assert.equal(JSON.stringify(p), before); });
const demo = starterProject();
for (const strategy of makeStrategies(demo)) check(`demo ${strategy.id} is exportable`, () => { const v = structuredClone(demo); v.scenes = strategy.scenes; assert.deepEqual(validateProject(v).errors, []); });
check('three strategies use distinct narrative opening and asset sequence', () => { const drafts = makeStrategies(demo); assert.equal(new Set(drafts.map(s => s.scenes[0].lineZh)).size, 3); assert.ok(new Set(drafts.map(s => s.scenes.map(row => row.assetId).join(','))).size > 1); });
check('unknown query does not invent citations', () => assert.deepEqual(retrieveSources(demo, 'quantumxylophone987'), []));
check('custom product uses renamed source IDs without lime claims', () => { const v = structuredClone(demo); v.product = '手作陶杯'; v.brand = '陶光工房'; v.price = 880; v.facts = [{id:'K1',label:'品牌名稱',value:v.brand,source:'店主提供',approved:true},{id:'K2',label:'商品名稱',value:v.product,source:'店主提供',approved:true},{id:'K3',label:'商品售價',value:'NT$880',source:'店主提供',approved:true},{id:'K4',label:'商品特色',value:'霧面白色陶器',source:'店主提供',approved:true}]; v.wiki = [{id:'G1',title:'品牌語氣',content:'安靜、細膩，留意日常器物',source:'店主確認',approved:true}]; for(const draft of makeStrategies(v)) { v.scenes = draft.scenes; assert.deepEqual(validateProject(v).errors,[]); assert.ok(!JSON.stringify(draft).includes('青檸')); assert.ok(!JSON.stringify(draft).includes('氣泡')); } });
for (const key of ['audience', 'goal', 'tone', 'language', 'duration', 'aspect']) check(`version comparison covers brief.${key}`, () => { const v=structuredClone(demo); v.brief[key] = key === 'duration' ? 35 : `changed-${key}`; assert.ok(projectDiff(demo, v).length); });
check('version comparison covers character state',()=>{const v=structuredClone(demo);v.style.characterInVideo=true;assert.ok(projectDiff(demo,v).length);});
check('version comparison covers scene order',()=>{const v=structuredClone(demo);v.scenes.reverse();assert.ok(projectDiff(demo,v).some(x=>x.includes('順序')));});
check('strategy generation leaves source project unchanged',()=>{const before=JSON.stringify(demo);makeStrategies(demo);assert.equal(JSON.stringify(demo),before);});
await fs.mkdir('docs/evidence', { recursive: true });
await fs.writeFile('docs/evidence/core-tests.json', JSON.stringify({ suite: 'Frontend export domain', cases, passed: cases.length, total: cases.length }, null, 2));
await fs.mkdir('examples', { recursive: true });
await fs.writeFile('examples/qingqing-project.json', JSON.stringify(demo, null, 2));
console.log(`${cases.length}/${cases.length} core checks passed`);
