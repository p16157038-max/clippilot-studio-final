import {build}from'esbuild';import assert from'node:assert/strict';import fs from'node:fs/promises';import path from'node:path';import{pathToFileURL}from'node:url';
await fs.mkdir('.qa',{recursive:true});for(const name of['projectPresentation','renderService','video','engine','storage'])await build({entryPoints:[`src/lib/${name}.ts`],outfile:`.qa/privacy-${name}.mjs`,bundle:true,platform:'node',format:'esm'});
const load=name=>import(pathToFileURL(path.resolve(`.qa/privacy-${name}.mjs`)));
const{isUnmodifiedDemoProject}=await load('projectPresentation'),{starterProject}=await load('engine'),{parseProject}=await load('storage'),{exportVideo}=await load('video'),{requireRenderService}=await load('renderService');
const cases=[];async function check(name,fn){await fn();cases.push({name,passed:true});}
await check('pristine built-in example is identified before and after portable import',()=>{assert.equal(isUnmodifiedDemoProject(starterProject()),true);assert.equal(isUnmodifiedDemoProject(parseProject(starterProject())),true);});
await check('editing an example produces a local draft even when the original ID is kept',()=>{for(const mutate of[p=>p.title='My draft',p=>p.scenes[0].lineZh='我的文案',p=>p.style.theme='sage',p=>p.assets[0].src='data:image/png;base64,AAAA',p=>p.facts[0].value='My brand']){const p=starterProject();mutate(p);assert.equal(isUnmodifiedDemoProject(p),false);}});
await check('an independent project is not labeled as the built-in example',()=>{const p=starterProject();p.id='independent-local-project';assert.equal(isUnmodifiedDemoProject(p),false);});
const originalFetch=globalThis.fetch,originalWindow=globalThis.window;
try{
 globalThis.window={};
 for(const [label,response]of[
 ['static host 404',()=>new Response('not found',{status:404})],
 ['HTML application fallback',()=>new Response('<html></html>',{status:200,headers:{'content-type':'text/html'}})],
 ['unready render service',()=>Response.json({status:'ok',version:'1.0.0',renderReady:false})],
 ['unrecognized service',()=>Response.json({status:'ok',version:'unknown',renderReady:true})],
 ['invalid JSON health response',()=>new Response('invalid',{headers:{'content-type':'application/json'}})]
 ])await check(`${label} never receives a project POST`,async()=>{const calls=[];globalThis.fetch=async(url,options)=>{calls.push({url,options});return response();};const p=starterProject(),before=JSON.stringify(p);await assert.rejects(exportVideo(p));assert.equal(calls.length,1);assert.equal(calls[0].url,'/api/health');assert.equal(calls[0].options.method,'GET');assert.ok(!('body'in calls[0].options));assert.equal(JSON.stringify(p),before);});
 await check('ready known renderer is confirmed with a body-free health request',async()=>{const calls=[];globalThis.fetch=async(url,options)=>{calls.push({url,options});return Response.json({status:'ok',version:'1.0.0',renderReady:true});};await requireRenderService();assert.equal(calls.length,1);assert.equal(calls[0].options.method,'GET');assert.ok(!('body'in calls[0].options));});
 await check('cancellation before preflight sends no request',async()=>{let calls=0;globalThis.fetch=async()=>{calls++;throw new Error('should not fetch');};const controller=new AbortController();controller.abort();await assert.rejects(requireRenderService(controller.signal),e=>e.name==='AbortError');assert.equal(calls,0);});
}finally{globalThis.fetch=originalFetch;if(originalWindow===undefined)delete globalThis.window;else globalThis.window=originalWindow;}
await fs.mkdir('docs/evidence/workspace-privacy',{recursive:true});await fs.writeFile('docs/evidence/workspace-privacy/checks.json',JSON.stringify({scope:'Pristine-example classification and no-project-body render-service preflight. Code audit confirms browser storage; no live multi-profile browser test claimed.',passed:cases.length,total:cases.length,cases},null,2));console.log(`${cases.length}/${cases.length} workspace privacy checks passed`);
