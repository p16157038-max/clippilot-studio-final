export interface Fact { id: string; label: string; value: string; source: string; approved: boolean }
export interface WikiEntry { id: string; title: string; content: string; source: string; approved: boolean }
export type AssetRole = 'hero'|'detail'|'context'|'process'|'before'|'after'|'alternative';
export interface Asset { id: string; name: string; src: string; origin: string; role?: AssetRole }
export type MotionPreset = 'push-in' | 'pull-out' | 'pan-left' | 'pan-right' | 'still';
export interface SceneMotion { preset: MotionPreset; intensity: number; fade: boolean }
export interface SceneDesign { layout:'hero'|'detail'|'split'|'poster'|'quote'|'steps'|'comparison'|'end-card';animation:'fade'|'rise'|'typewriter'|'pop';transition:'cut'|'fade'|'wipe';role:'hook'|'problem'|'reveal'|'proof'|'process'|'choice'|'cta';secondaryAssetId?:string;photoFit?:'cover'|'contain' }
export interface Scene { id: string; assetId: string; title: string; lineZh: string; lineVi: string;captions?:Record<string,string>; duration: number; sourceIds: string[]; motion?: SceneMotion;design?:SceneDesign }
export type VideoTreatment = 'cinematic' | 'editorial' | 'kinetic';
export type CampaignLook = 'festive-pop'|'midnight-cinema'|'botanical-editorial'|'playful-stickers'|'graphic-punch'|'catalog-focus';
export type SoundtrackMode = 'none'|'pulse'|'ambient'|'holiday-bells'|'cinematic-rise'|'botanical-lofi'|'playful-plucks'|'bold-beat';
export type CaptionLanguage='zh'|'vi'|'both'|'en'|'fr'|'es'|'de'|'pt'|'id'|'custom';
export type VideoTypography='brand-serif'|'modern-grotesk'|'editorial-contrast'|'bold-condensed'|'soft-humanist';
export interface MarketingBrief { category:string;idea:string;message:string;audienceTension:string;action:string;intent?:string;occasion?:string;customDirection?:string }
export interface ImportedAudioTrack {name:string;src:string;volume:number;offset:number;loop:boolean}
export interface Project {
  schemaVersion: 2;
  id: string;
  title: string;
  brand: string;
  product: string;
  price: number;
  brief: { audience: string; goal: string; tone: string; language: CaptionLanguage;customLanguage?:string; duration: number; aspect: '9:16' | '1:1' | '16:9' };
  facts: Fact[];
  wiki: WikiEntry[];
  assets: Asset[];
  scenes: Scene[];
  activeStrategyId: string;
  style: { theme: 'atelier' | 'noir' | 'sage'; characterInVideo: boolean; treatment?: VideoTreatment;soundtrack?:SoundtrackMode;campaignLook?:CampaignLook;typography?:VideoTypography };
  marketing?: MarketingBrief;
  audioTrack?: ImportedAudioTrack;
  creator?: {formatId:string;hookId:string;objective:'awareness'|'consideration'|'action';platform:'reels'|'shorts'|'feed'};
  shoot?: { completedSceneIds: string[]; notes: Record<string, string> };
}
export interface Strategy { id: string; title: string; hook: string; description: string; angle: string; scenes: Scene[] }
export interface SavedVersion { id: string; label: string; createdAt: string; project: Project }
export interface LibraryProject { id: string; updatedAt: string; project: Project }
export interface ChatMessage { id: string; role: 'user' | 'assistant'; text: string; citations?: string[]; scene?: Scene; engine?: string }
export interface ExportBundle { mp4: Blob; srt: Blob; json: Blob; manifest: Blob; filename: string }
