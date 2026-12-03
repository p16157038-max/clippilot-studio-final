# ClipPilot Studio implementation contract

Date: 2026-12-03 (Asia/Taipei). The final-project enhancement is now authorized.

## Product

Source-grounded product short-video creative studio. Traditional Chinese UI, editable Traditional Chinese and Vietnamese subtitles. Original director character participates in brief, strategies, scene edits and real validation state. High-finish creative studio, not a game.

## Snapshot shared between UI, AI and renderer

Frontend owns `src/types.ts` and can extend this schema. Backend must accept these keys. Root owns `src/lib/video.ts` and consumes this structure.

```ts
interface Project {
  schemaVersion: 2;
  id: string;
  title: string;
  brand: string;
  product: string;
  price: number;
  brief: { audience: string; goal: string; tone: string; language: 'zh'|'vi'|'both'; duration: number; aspect: '9:16'|'1:1'|'16:9' };
  facts: { id: string; label: string; value: string; source: string; approved: boolean }[];
  wiki: { id: string; title: string; content: string; source: string; approved: boolean }[];
  assets: { id: string; name: string; src: string; origin: string }[];
  scenes: { id: string; assetId: string; title: string; lineZh: string; lineVi: string; duration: number; sourceIds: string[] }[];
  activeStrategyId: string;
  style: { theme: 'atelier'|'noir'|'sage'; characterInVideo: boolean };
}
```

Assets use bundled `/assets/demo/...` paths or user-supplied data:image URLs. Preserve originals. Do not accept filesystem paths or make arbitrary URL fetches. Stable scene IDs and same snapshot across all exports.

## Frontend video helper owned root

`src/lib/video.ts` exports:

```ts
export async function exportVideo(project: Project, onProgress?: (percent: number, label?: string) => void, signal?: AbortSignal): Promise<{ mp4: Blob; srt: Blob; json: Blob; manifest: Blob; filename: string }>;
export function buildSrt(project: Project): string;
export function downloadBlob(blob: Blob, filename: string): void;
export function validateProject(project: Project): { errors: string[]; warnings: string[] };
```

Root installs `mp4-muxer` dependency for browser WebCodecs MP4 encoding, stable same-snapshot captions/timeline/hash. Browser rendering has no model calls. Provide fallback backend renderer if WebCodecs not supported. No export until hard validation passes.

## Local optional API

FastAPI on 127.0.0.1:8787; Vite dev server proxies `/api`; public static preview works with explicit local demo engine and browser export without keys.

- GET `/api/health`: `{status, providerConfigured, renderReady, ...}`.
- POST `/api/direct`: `{project}`; returns `{strategies:[{id,title,hook,description,angle,scenes}],review,usage,engine}`; max 3 provider calls total (generate all, check all, revise all). Include source references. Missing key returns 503 truthfully. UI should display actual source mode and keep local demo usable.
- POST `/api/chat`: `{project,message,sceneId?}`; returns `{reply,citations,scene?,engine}`. A suggested scene revision is applied only via user action.
- POST `/api/render`: `{project}`; returns jobId, then GET `/api/render/{jobId}` returns status/progress/files. Downloads GET `/api/render/{jobId}/{filename}`. Immutable snapshot hash and outputs.

No keys in client source, source history, report, URL, logs or persistent project. Provider configuration stays server environment. UI may show local server configuration steps.

## Ownership

- Frontend agent: src except src/lib/video.ts, index.html, package.json, tsconfig*, vite.config.*.
- Backend agent: backend/, tests/test_backend.py.
- Requirements agent: docs/requirements.md, docs/course-integration.md, docs/evaluation-plan.md, docs/asset-provenance.md.
- Root: exportVideo helper, assets, root docs/config/GitHub/deployment, integration, testing, formal final report.

Agents should coordinate schema changes before implementing them. No invented results or readiness claims.
