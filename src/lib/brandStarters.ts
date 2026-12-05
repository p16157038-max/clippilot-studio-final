import type { Project } from '../types';
export const BRAND_STARTERS_KEY = 'clippilot.brand-starters.v1';
export interface BrandStarter { id: string; brand: string; tone: string; audience: string; theme: Project['style']['theme']; updatedAt: string }
const text = (value: unknown, max: number) => typeof value === 'string' ? value.trim().slice(0, max) : '';
/** Reusable identity only; product claims, prices, scenes and photos never cross projects. */
export function parseBrandStarters(value: unknown): BrandStarter[] {
  if (!Array.isArray(value)) return [];
  const ids = new Set<string>();
  return value.flatMap(row => {
    if (!row || typeof row !== 'object') return [];
    const id = text(row.id, 100), brand = text(row.brand, 50);
    if (!id || !brand || ids.has(id)) return [];
    ids.add(id);
    return [{ id, brand, tone: text(row.tone, 200), audience: text(row.audience, 200), theme: (['atelier', 'noir', 'sage'].includes(row.theme) ? row.theme : 'noir') as BrandStarter['theme'], updatedAt: text(row.updatedAt, 40) }];
  }).slice(0, 8);
}
export function brandStarterFromProject(project: Project, id: string, updatedAt: string): BrandStarter {
  const result = parseBrandStarters([{ id, brand: project.brand, tone: project.brief.tone, audience: project.brief.audience, theme: project.style.theme, updatedAt }])[0];
  if (!result) throw new Error('A brand name is required');
  return result;
}
export function upsertBrandStarter(existing: BrandStarter[], starter: BrandStarter): BrandStarter[] {
  const current = parseBrandStarters([starter])[0];
  if (!current) throw new Error('Invalid brand starter');
  return [current, ...parseBrandStarters(existing).filter(item => item.id !== current.id && item.brand.toLocaleLowerCase() !== current.brand.toLocaleLowerCase())].slice(0, 8);
}
export function brandStarterDraft(starter: BrandStarter) {
  const current = parseBrandStarters([starter])[0];
  if (!current) throw new Error('Invalid brand starter');
  return { brand: current.brand, product: '', price: 0, tone: current.tone, audience: current.audience };
}
