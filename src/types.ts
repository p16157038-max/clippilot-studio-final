export interface Fact { id: string; label: string; value: string; source: string; approved: boolean }
export interface WikiEntry { id: string; title: string; content: string; source: string; approved: boolean }
export interface Asset { id: string; name: string; src: string; origin: string }
export type MotionPreset = 'push-in' | 'pull-out' | 'pan-left' | 'pan-right' | 'still';
export interface SceneMotion { preset: MotionPreset; intensity: number; fade: boolean }
export interface Scene { id: string; assetId: string; title: string; lineZh: string; lineVi: string; duration: number; sourceIds: string[]; motion?: SceneMotion }
export type VideoTreatment = 'cinematic' | 'editorial' | 'kinetic';
export interface Project {
  schemaVersion: 2;
  id: string;
  title: string;
  brand: string;
  product: string;
  price: number;
  brief: { audience: string; goal: string; tone: string; language: 'zh' | 'vi' | 'both'; duration: number; aspect: '9:16' | '1:1' | '16:9' };
  facts: Fact[];
  wiki: WikiEntry[];
  assets: Asset[];
  scenes: Scene[];
  activeStrategyId: string;
  style: { theme: 'atelier' | 'noir' | 'sage'; characterInVideo: boolean; treatment?: VideoTreatment };
  shoot?: { completedSceneIds: string[]; notes: Record<string, string> };
}
export interface Strategy { id: string; title: string; hook: string; description: string; angle: string; scenes: Scene[] }
export interface SavedVersion { id: string; label: string; createdAt: string; project: Project }
export interface LibraryProject { id: string; updatedAt: string; project: Project }
export interface ChatMessage { id: string; role: 'user' | 'assistant'; text: string; citations?: string[]; scene?: Scene; engine?: string }
export interface ExportBundle { mp4: Blob; srt: Blob; json: Blob; manifest: Blob; filename: string }
