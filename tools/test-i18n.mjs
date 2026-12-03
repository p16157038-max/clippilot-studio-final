import { build } from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

await fs.mkdir('.qa', { recursive: true });
await build({
  stdin: {
    resolveDir: process.cwd(), loader: 'tsx', contents: `
      import React from 'react';
      import { renderToStaticMarkup } from 'react-dom/server';
      import App from './src/App';
      import StudioHome from './src/components/StudioHome';
      import ShotCoach, { shootingAdvice } from './src/components/ShotCoach';
      import CampaignDelivery from './src/components/CampaignDelivery';
      import { I18nProvider, readUiLocale, UI_LOCALE_KEY } from './src/lib/i18n';
      import { starterProject, makeStrategies, localizeStrategy, demoReply } from './src/lib/engine';
      import { localizeKnownMessage } from './src/lib/locale';
      import { makeCampaignPlans } from './src/lib/campaign';
      import { validateProject } from './src/lib/video';
      export { starterProject, makeStrategies, localizeStrategy, demoReply, shootingAdvice, localizeKnownMessage, UI_LOCALE_KEY, makeCampaignPlans, validateProject };
      export function readPreference(raw, blocked = false) {
        globalThis.window = { localStorage: { getItem: () => { if (blocked) throw new Error('Storage unavailable'); return raw; } } };
        return readUiLocale();
      }
      export function renderScreen(screen, locale, project) {
        readPreference(locale);
        const noop = () => {};
        const view = screen === 'app' ? <App /> : screen === 'home' ? <StudioHome project={project} projects={[]} onResume={noop} onNew={noop} onOpen={noop} onTemplate={noop} onCoach={noop} /> : screen === 'shoot' ? <ShotCoach project={project} onChange={noop} onOpenEditor={noop} /> : <CampaignDelivery project={project} />;
        return renderToStaticMarkup(<I18nProvider>{view}</I18nProvider>);
      }
    `
  },
  outfile: '.qa/i18n-ui.mjs', bundle: true, platform: 'node', format: 'esm',
  external: ['react', 'react-dom', 'react-dom/server', 'lucide-react'], loader: { '.css': 'empty' },
});
const ui = await import(pathToFileURL(path.resolve('.qa/i18n-ui.mjs')));
const cases = [];
function check(name, run) { run(); cases.push({ name, passed: true }); }

check('English preference is restored without entering project data', () => assert.equal(ui.readPreference('en'), 'en'));
check('Traditional Chinese preference is restored', () => assert.equal(ui.readPreference('zh-TW'), 'zh-TW'));
check('Unknown preferences fall back to the existing Traditional Chinese interface', () => assert.equal(ui.readPreference('fr'), 'zh-TW'));
check('Blocked browser storage does not prevent the interface from loading', () => assert.equal(ui.readPreference(null, true), 'zh-TW'));

const project = ui.starterProject();
const before = JSON.stringify(project);
for (const locale of ['en', 'zh-TW']) {
  for (const screen of ['home', 'shoot', 'campaign']) {
    check(`${locale} ${screen} renders without changing authored project content`, () => {
      const html = ui.renderScreen(screen, locale, project);
      assert.ok(html.length > 1000);
      assert.equal(JSON.stringify(project), before);
      if (screen === 'shoot') assert.ok(html.includes(project.scenes[0].title));
      if (locale === 'en' && screen === 'shoot') assert.match(html, /(?:framing|lighting|light|shot|shoot)/i);
    });
  }
}
check('English app shell renders the selected language and editor navigation', () => {
  const html = ui.renderScreen('app', 'en', project);
  assert.match(html, /<option[^>]*value="en"[^>]*selected/);
  assert.match(html, /Interface language/);
  assert.match(html, /Storyboard|Storyboarding/i);
  assert.ok(!html.includes('進入創作工作室'));
});
check('Traditional Chinese remains available with the original interface', () => {
  const html = ui.renderScreen('app', 'zh-TW', project);
  assert.match(html, /介面語言/);
  assert.match(html, /進入創作工作室/);
});
check('English shooting advice covers every guide field without translating project text', () => {
  const advice = ui.shootingAdvice(project, project.scenes[0], 0, 'en');
  assert.ok(Object.values(advice).every(value => typeof value === 'string' && value.length > 5 && !/[\u3400-\u9fff]/.test(value)));
  assert.equal(JSON.stringify(project), before);
});
check('Built-in strategy presentation can change language without changing scenes', () => {
  const strategy = ui.makeStrategies(project)[0];
  const original = JSON.stringify(strategy);
  const english = ui.localizeStrategy(strategy, 'en');
  assert.notEqual(english.title, strategy.title);
  assert.deepEqual(english.scenes, strategy.scenes);
  assert.equal(JSON.stringify(strategy), original);
});
check('Unknown authored messages are preserved without fabricated translation', () => {
  const authored = '店主手寫的限定商品名稱 · Custom studio note';
  assert.equal(ui.localizeKnownMessage(authored, 'en'), authored);
});
check('Localized validation guidance keeps the original Traditional Chinese message available', () => {
  const original = '商品售價必須是有效的非負金額。';
  assert.equal(ui.localizeKnownMessage(original, 'zh-TW'), original);
  assert.notEqual(ui.localizeKnownMessage(original, 'en'), original);
});
check('Changing campaign interface language preserves every exported project snapshot', () => {
  const chinese = ui.makeCampaignPlans(project, {}, 'zh-TW');
  const english = ui.makeCampaignPlans(project, {}, 'en');
  assert.notEqual(chinese[0].name, english[0].name);
  assert.deepEqual(english.map(plan => plan.project), chinese.map(plan => plan.project));
});
check('English fact labels retain valid source grounding in all three directions', () => {
  const p = structuredClone(project);
  p.facts.forEach((fact, index) => { fact.label = ['Brand name', 'Product name', 'Product price', 'Product features'][index]; });
  for (const strategy of ui.makeStrategies(p)) assert.deepEqual(ui.validateProject({ ...p, scenes: strategy.scenes }, 'en').errors, []);
});
check('English validation rejects incorrect prices with the same constraints', () => {
  const p = structuredClone(project); p.scenes[0].lineZh = 'NT$1';
  const zh = ui.validateProject(p, 'zh-TW').errors;
  const en = ui.validateProject(p, 'en').errors;
  assert.equal(zh.length, en.length);
  assert.ok(en.some(error => error.includes('differs from the project price')));
  assert.equal(p.scenes[0].lineZh, 'NT$1');
});
check('The English revision action returns an optional single-scene proposal', () => {
  const result = ui.demoReply(project, 'Revise this scene to make the copy more concise', project.scenes[0], 'en');
  assert.equal(result.scene.id, project.scenes[0].id);
  assert.equal(result.scene.assetId, project.scenes[0].assetId);
  assert.match(result.text, /Review the suggestion/);
  assert.equal(JSON.stringify(project), before);
});

await fs.mkdir('docs/evidence', { recursive: true });
await fs.writeFile('docs/evidence/i18n-tests.json', JSON.stringify({ suite: 'Interface localization and authored-content preservation', method: 'Pure helper assertions and React server-render smoke checks; browser behavior verified separately', cases, passed: cases.length, total: cases.length }, null, 2));
console.log(`${cases.length}/${cases.length} interface localization checks passed`);
