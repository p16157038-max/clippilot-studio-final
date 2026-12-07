/** Resolve trusted public asset loads without changing canonical project source data. */
export function publicAssetUrl(src:string,base:string=(import.meta as ImportMeta & {env?:{BASE_URL?:string}}).env?.BASE_URL||'/'):string{
  if(!src.startsWith('/assets/')||!base||base==='/')return src;
  // Vite's deployment base is a path here. Never reinterpret external or data URLs.
  if(!base.startsWith('/')||base.startsWith('//')||/[?#]/.test(base))return src;
  const prefix=`/${base.split('/').filter(Boolean).join('/')}/`;
  return prefix+src.slice(1);
}
