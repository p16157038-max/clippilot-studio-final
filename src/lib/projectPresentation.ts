import type {Project} from '../types';
import {starterProject} from './engine';

function ordered(value:unknown):unknown{
 if(Array.isArray(value))return value.map(ordered);
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([,v])=>v!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,ordered(v)]));
 return value;
}
const example=starterProject();
const signature=JSON.stringify(ordered(example));
/** A modified example is a local draft too; never hide it by checking only its ID. */
export function isUnmodifiedDemoProject(project:Project):boolean{
 if(project.id!==example.id||project.assets.some(asset=>!asset.src.startsWith('/assets/demo/')))return false;
 return JSON.stringify(ordered(project))===signature;
}
