import type { SavedVersion } from '../types';

export function versionsForProject(versions: SavedVersion[], projectId: string): SavedVersion[] {
  return versions.filter(version => version.project.id === projectId);
}

export function insertProjectVersion(versions: SavedVersion[], version: SavedVersion): SavedVersion[] {
  const same = [version, ...versionsForProject(versions, version.project.id)].slice(0, 12);
  const others = versions.filter(item => item.project.id !== version.project.id);
  return [...same, ...others].slice(0, 96);
}
