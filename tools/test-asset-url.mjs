import {build} from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
await fs.mkdir('.qa',{recursive:true});
await build({entryPoints:['src/lib/assetUrl.ts'],outfile:'.qa/asset-url.mjs',bundle:true,platform:'node',format:'esm'});
const {publicAssetUrl}=await import(pathToFileURL(path.resolve('.qa/asset-url.mjs')));
const cases=[];function check(name,fn){fn();cases.push({name,passed:true});}
check('root deployment and Node fallback retain canonical public paths',()=>{assert.equal(publicAssetUrl('/assets/demo/01-product.png','/'),'/assets/demo/01-product.png');assert.equal(publicAssetUrl('/assets/demo/01-product.png'),'/assets/demo/01-product.png');});
check('repository subpath resolves both product photos and character atlases',()=>{for(const src of ['/assets/demo/01-product.png','/assets/character/xiaoying-motion-atlas.png'])assert.equal(publicAssetUrl(src,'/clippilot-studio-final/'),'/clippilot-studio-final'+src);});
check('repeated resolution never double-prefixes or mutates the original source',()=>{const src='/assets/demo/01-product.png';const once=publicAssetUrl(src,'/clippilot-studio-final/');assert.equal(publicAssetUrl(once,'/clippilot-studio-final/'),once);assert.equal(src,'/assets/demo/01-product.png');});
check('uploaded data, blob, remote and relative sources are left intact',()=>{for(const src of ['data:image/png;base64,AQID','blob:https://example.org/abc','https://example.org/assets/a.png','//example.org/assets/a.png','./assets/a.png','assets/a.png'])assert.equal(publicAssetUrl(src,'/clippilot-studio-final/'),src);});
check('only asset paths are rebased; API, anchor and unrelated paths remain unchanged',()=>{for(const src of ['/api/health','/other/file.png','#workspace','/assets-archive/a.png'])assert.equal(publicAssetUrl(src,'/clippilot-studio-final/'),src);});
check('trailing slash normalization preserves asset query and fragment strings',()=>{assert.equal(publicAssetUrl('/assets/demo/a.png?v=1#frame','/clippilot-studio-final'),'/clippilot-studio-final/assets/demo/a.png?v=1#frame');assert.equal(publicAssetUrl('/assets/demo/a.png','/one/two/'),'/one/two/assets/demo/a.png');});
check('an unexpected remote or query-bearing base cannot redirect canonical sources',()=>{for(const base of ['https://elsewhere.example/','//elsewhere.example/','/app/?x=1','/app/#x'])assert.equal(publicAssetUrl('/assets/demo/a.png',base),'/assets/demo/a.png');});
await fs.mkdir('docs/evidence',{recursive:true});await fs.writeFile('docs/evidence/asset-url-tests.json',JSON.stringify({suite:'Public asset loading on root and repository subpaths',passed:cases.length,total:cases.length,cases},null,2));
console.log(`${cases.length}/${cases.length} asset URL checks passed`);
