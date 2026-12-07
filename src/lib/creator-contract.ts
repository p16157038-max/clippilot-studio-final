import type {AssetRole,Project} from '../types';
export const ASSET_ROLES=['hero','detail','context','process','before','after','alternative'] as const;
export const isAssetRole=(value:unknown):value is AssetRole=>ASSET_ROLES.includes(value as AssetRole);
export const isSoundtrack=(value:unknown):value is NonNullable<Project['style']['soundtrack']>=>['none','pulse','ambient'].includes(value as string);
export function isCreatorSettings(value:unknown):value is NonNullable<Project['creator']>{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const v=value as Record<string,unknown>;
 return Object.keys(v).length===4&&['formatId','hookId','objective','platform'].every(key=>key in v)&&['formatId','hookId'].every(key=>typeof v[key]==='string'&&(v[key] as string).length>0&&(v[key] as string).length<=100)&&['awareness','consideration','action'].includes(v.objective as string)&&['reels','shorts','feed'].includes(v.platform as string);
}
