/** Manually chosen markets and jobs for a film; none imply visual recognition or verified claims. */
import type {MarketingBrief,Project} from '../types';
export interface MarketingCategory {id:string;zh:string;en:string;descriptionZh:string;descriptionEn:string;family:'dining'|'style'|'care'|'living'|'pet'|'technology'|'leisure'|'service'|'general';defaultTypography:'brand-serif'|'modern-grotesk'|'editorial-contrast'|'bold-condensed'|'soft-humanist'}
import catalog from './marketing-catalog.json';
export const MARKETING_CATEGORIES:readonly MarketingCategory[]=catalog.categories as MarketingCategory[];
export type EvidenceNeed='feature'|'process'|'comparison'|'price-or-offer'|'testimonial'|'launch'|'event'|'sustainability';
export type IntentFamily='introduction'|'story'|'benefit'|'process'|'comparison'|'offer'|'testimonial'|'gift'|'occasion'|'collection'|'craft'|'faq'|'objection'|'social'|'return'|'event'|'unboxing'|'detail'|'use-case'|'problem-solution'|'education'|'sustainability'|'values'|'custom';
export interface MarketingIntent {id:string;zh:string;en:string;descriptionZh:string;descriptionEn:string;family:IntentFamily;requiredEvidence:readonly EvidenceNeed[]}
export const MARKETING_INTENTS:readonly MarketingIntent[]=catalog.intents as MarketingIntent[];
export const isMarketingCategory=(value:unknown):value is string=>typeof value==='string'&&MARKETING_CATEGORIES.some(c=>c.id===value);
export const isMarketingIntent=(value:unknown):value is string=>typeof value==='string'&&MARKETING_INTENTS.some(c=>c.id===value);
export const marketingCategory=(id:string)=>MARKETING_CATEGORIES.find(c=>c.id===id)||MARKETING_CATEGORIES.at(-1)!;
export const marketingIntent=(id:string)=>MARKETING_INTENTS.find(c=>c.id===id)||MARKETING_INTENTS[0];

/** Called only by an explicit user action. These are editable creative starters, not facts. */
export function marketingStarter(project:Project,categoryId:string,intentId:string,language:string):MarketingBrief{
 const category=marketingCategory(categoryId),intent=marketingIntent(intentId);
 const text=(zh:string,en:string,vi:string)=>language==='zh'?zh:language==='both'?`zh: ${zh}\nvi: ${vi}`:language==='vi'?vi:en;
 const tensions:Record<MarketingCategory['family'],[string,string,string]>={
  dining:['忙了一天，還想留一個喜歡的片刻。','A full day still deserves a moment you enjoy.','Một ngày bận vẫn cần một khoảnh khắc mình thích.'],
  style:['不想只是跟著流行，也想找到自己的樣子。','You want something that feels like you, beyond the trend.','Không chỉ theo xu hướng. Bạn muốn tìm nét riêng.'],
  care:['選擇很多，想先知道什麼真正適合自己。','So many options. First, you want to know what fits.','Nhiều lựa chọn. Trước hết, muốn biết điều gì phù hợp.'],
  living:['想讓日常空間，多一點自己的喜歡。','You want your everyday space to feel more like your own.','Muốn không gian mỗi ngày có thêm một chút đúng gu.'],
  pet:['珍惜相處，也想把選擇問清楚。','You care about the time together and the choices you make.','Trân trọng lúc ở bên nhau, muốn chọn cho rõ ràng.'],
  technology:['不是更多功能，而是更清楚哪個符合需要。','You do not need more features; you need to know which ones fit.','Không cần thêm tính năng. Cần biết tính năng nào phù hợp.'],
  leisure:['想把喜歡的事，放回生活裡。','You want to make room for something you enjoy.','Muốn dành chỗ trong cuộc sống cho điều mình thích.'],
  service:['想先看懂流程，再放心做決定。','You want to understand the process before making a decision.','Muốn hiểu rõ quy trình trước khi đưa ra quyết định.'],
  general:['看過許多選擇，還在找適合自己的。','Many choices. Still looking for the one that fits.','Nhiều lựa chọn. Vẫn muốn tìm điều phù hợp với mình.']
 };
 const t=tensions[category.family];
 const message:Record<string,[string,string,string]>={
  process:['看懂步驟，再開始。','Understand the steps. Then begin.','Hiểu rõ các bước. Rồi bắt đầu.'],comparison:['用同一個標準，找到適合你的選擇。','The same criteria. Your own decision.','Cùng một tiêu chí. Lựa chọn của riêng bạn.'],
  offer:['條件看清楚，選擇更有底。','Know the terms. Make an informed choice.','Hiểu rõ điều kiện. Chọn có cơ sở.'],gift:['小小心意，也可以很像你。','A little thought can feel distinctly yours.','Một chút tâm ý vẫn có thể rất riêng.'],
  faq:['把想問的，說明白。','A clear answer to what you want to know.','Một lời đáp rõ cho điều bạn muốn biết.'],testimonial:['真實回饋，保留原本的聲音。','Real feedback. Its own voice.','Phản hồi thật. Giữ nguyên tiếng nói.'],
  sustainability:['每一句永續，都要看得見依據。','Evidence behind every sustainability claim.','Mỗi lời nói về bền vững đều cần căn cứ.'],
 };
 const m=message[intent.family]||['讓一個細節，成為你選擇的理由。','Let one detail become a reason to choose.','Để một chi tiết trở thành lý do bạn chọn.'];
 return {category:category.id,intent:intent.id,audienceTension:text(...t),idea:text(`從${project.product}，看見自己的需要。`,`Meet ${project.product}. Start with what matters to you.`,`Làm quen ${project.product}. Bắt đầu từ điều bạn cần.`),message:text(...m),action:text('查看已確認資訊，再決定下一步。','Explore the confirmed details, then choose your next step.','Xem thông tin đã xác nhận rồi chọn bước tiếp theo.')};
}
