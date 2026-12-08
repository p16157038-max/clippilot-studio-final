import type {Asset, Project, Scene, SceneDesign} from '../types';
import {isMarketingCategory,isMarketingIntent,marketingCategory,marketingIntent,type MarketingIntent,type IntentFamily} from './marketingCatalog';

type Category = string;
type Field = 'idea'|'message'|'audienceTension'|'action';
type CopyKind = Field|'bridge'|'feature'|'price-or-feature'|'step-one'|'step-two'|'comparison'|'testimonial'|'launch'|'event'|'sustainability'|'offer';
type Look = NonNullable<Project['style']['campaignLook']>;
type Music = NonNullable<Project['style']['soundtrack']>;
type Pair = {zh:string;vi:string;en?:string};
type Source = {id:string;value:string;source:string;label:string};
type Proof = Source & Pair;
type Beat = {kind:CopyKind;role:SceneDesign['role'];layout:SceneDesign['layout'];weight:number;animation:SceneDesign['animation'];transition:SceneDesign['transition'];copy?:Pair;optional?:boolean};
type DirectionDefinition = {id:string;titleZh:string;titleEn:string;premiseZh:string;premiseEn:string;whyZh:string;whyEn:string;look:Look;music:Music;theme:Project['style']['theme'];start:number;beats:Beat[]};

export interface CampaignMissing {code:string;messageZh:string;messageEn:string}
export interface CampaignDirection {
  id:string;titleZh:string;titleEn:string;premiseZh:string;premiseEn:string;whyZh:string;whyEn:string;
  ready:boolean;missing:CampaignMissing[];project:Project;engine:'local-campaign-planner';
  /** Counts of supplied/used inputs, never a predicted creative-quality or sales score. */
  score:{sourceCoverage:number;approvedSourceCount:number;briefSpecificity:number;briefFieldCount:4;distinctBeatGrammar:true};
  sourceCards:{id:string;text:string;source:string;usedAsEvidence:boolean}[];
  methodZh:string;methodEn:string;
}

const FIELDS:Field[]=['idea','message','audienceTension','action'];
const unique=<T,>(rows:T[])=>[...new Set(rows)];
const count=(text:string)=>[...text].length;
const clipped=(text:string,limit:number)=>count(text)>limit?[...text].slice(0,limit-1).join('')+'…':text;
const normal=(text:string)=>text.toLocaleLowerCase().normalize('NFC').replace(/\s+/g,' ').trim();
const sourceText=(project:Project):Source[]=>[
  ...project.facts.filter(row=>row.approved&&row.source.trim()&&row.value.trim()).map(row=>({id:row.id,value:row.value.trim(),source:row.source,label:row.label})),
  ...project.wiki.filter(row=>row.approved&&row.source.trim()&&row.content.trim()).map(row=>({id:row.id,value:row.content.trim(),source:row.source,label:row.title})),
];

/** A supplied bilingual fact is parsed; arbitrary text is never machine-translated. */
function suppliedPair(value:string,active:'zh'|'vi'|'en'='vi'):Pair {
  const zh=value.match(/(?:^|\n)\s*(?:zh|繁中|中文)\s*[:：]\s*([^\n]+)/i)?.[1]?.trim();
  const vi=value.match(/(?:^|\n)\s*(?:vi|越文|越南文)\s*[:：]\s*([^\n]+)/i)?.[1]?.trim();
  const en=value.match(/(?:^|\n)\s*(?:en|english|英文)\s*[:：]\s*([^\n]+)/i)?.[1]?.trim();
  if(zh||vi||en)return {zh:zh||'',vi:vi||'',en:en||''};
  return /\p{Script=Han}/u.test(value)?{zh:value.trim(),vi:'',en:''}:active==='en'?{zh:'',vi:'',en:value.trim()}:{zh:'',vi:value.trim(),en:''};
}

const ENGLISH_COPY:Record<string,string>={
 '忙了一天，別把相聚留到下次。':'A busy day. One more reason to make time for each other.',
 '留一餐，給想見的人。':'Make a little time for someone you want to see.',
 '值得留下的，是一起的這一刻。':'The part worth keeping is the moment together.',
 '把這個邀請，傳給你想到的人。':'Send this invitation to the person you thought of.',
 '日子很滿，也想留一角給自己。':'A full day still deserves a corner of your own.',
 '把喜歡，放進每天看見的地方。':'Keep what you love where you see it every day.',
 '小小風景，也能盛放你的心意。':'A little scene can hold a lot of thought.',
 '留下喜歡的風格，再確認商品規格。':'Save a favourite style, then confirm the details.',
 '看過許多選擇，還在找適合自己的。':'Many choices. Still looking for the one that fits.',
 '讓選擇，從你的需要開始。':'Start with what matters to you.',
 '讓細節，支持你的選擇。':'Let the details support your choice.',
 '查看已確認資訊，找到你的下一步。':'Explore the confirmed details and choose your next step.',
 '熟悉的模樣，新的節日心情。':'Something familiar. A fresh seasonal feeling.',
 '一點色彩，一點想見你的期待。':'A little colour. A reason to look forward to meeting.',
 '人見面了，故事自然就多了。':'Get together. Let the conversation follow.',
 '把平常的一餐，留給不平常的相聚。':'An everyday meal. A moment worth making.',
 '不必很多，只要剛好喜歡。':'Not more. Just more like you.',
 '一點童趣，送給你想到的人。':'A little playfulness for someone on your mind.',
 '有些小事物，卻很像你。':'Small things can feel distinctly yours.',
 '把那份喜歡，放進每天看見的角落。':'Put a little of what you love into the everyday.',
 '細節，讓喜歡有了理由。':'One detail. One more reason to look closer.',
 '讓在意的事，有一個具體模樣。':'Give what matters a form you can see.',
 '想見的人，值得一個真正的邀請。':'Someone worth seeing deserves a real invitation.',
 '想像它，成為你日常的一部分。':'Picture a little space with something of your own.',
 '把注意力，留給與你有關的細節。':'Give a moment to the details that matter to you.',
 '一份禮物，不必很大。':'A thoughtful gift does not have to be a big one.',
 '這個節日，別只傳一句祝福。':'This season, send more than a greeting.',
 '不是更多選擇，而是一個好理由。':'Many choices. One reason to stop.',
 '不必等一個盛大的日子，才想起對方。':'You do not need a grand occasion to think of someone.',
 '這次，讓心意不只留在訊息裡。':'This time, let the thought go beyond a message.',
 '讓抽象的喜歡，有一個具體細節。':'Give a feeling a detail you can hold onto.',
 '讓一個小細節，替你說「想到你」。':'Let a small detail say: I thought of you.',
 '把「聖誕快樂」，變成「我們見面吧」。':'Turn a Christmas greeting into a real invitation.',
 '讓一個細節，回答你的在意。':'One detail, for something that matters to you.',
 '今天，你最想約誰？':'Who would you like to make time for today?',
 '你的日常，想留哪一種風景？':'What would you like to bring into your everyday?',
 '如果是你，會為哪個細節停下？':'Which detail would make you stop and look?',
 '別再等下一個剛好的日子。':'Do not wait for the perfect occasion.',
 '好看之外，也要放得剛好。':'Beyond looks, it needs to fit your space.',
 '喜歡之後，還要確認是否合適。':'You like it. Now see whether it fits.',
 '讓已確認細節，支持你的選擇。':'Let confirmed details inform your choice.',
 '讓細節，回應你的需要。':'A specific detail for what you are looking for.'
};
const copyText=(pair:Pair,language:'zh'|'vi'|'en')=>language==='en'?(pair.en||ENGLISH_COPY[pair.zh]||'Explore the details that matter to you.'):pair[language];

function photoPool(project:Project):Asset[] {
  const authored=project.assets.filter(asset=>!asset.src.startsWith('/assets/demo/'));
  const originals=authored.length?authored:project.assets;
  return [...new Map(originals.map(asset=>[asset.src,asset])).values()];
}

function referencedPhoto(proof:Source|undefined,pool:Asset[]):Asset|undefined {
  if(!proof)return undefined;
  const filenames=proof.source.match(/[\w.-]+\.(?:png|jpe?g|webp)/gi)||[];
  return pool.find(asset=>filenames.some(name=>`${asset.name} ${asset.origin}`.toLowerCase().includes(name.toLowerCase()))||proof.source.includes(`asset:${asset.id}`));
}

function supportedPrice(project:Project):Source|undefined {
  if(!(project.price>0))return undefined;
  return sourceText(project).find(source=>/價格|售價|定價|\bprice\b/i.test(source.label)&&[...source.value.matchAll(/(?:NT\$|NTD|TWD|新臺幣|新台幣)\s*([\d,]+(?:\.\d+)?)|([\d,]+(?:\.\d+)?)\s*(?:元|塊)/gi)].some(match=>Number((match[1]||match[2]).replaceAll(',',''))===project.price));
}

const riskPatterns=[
  /(?:NT\$|NTD|TWD|\$|USD|新臺幣|新台幣)\s*[\d,.]+|\d+(?:[.,]\d+)?\s*(?:%|cm|mm|kg|克|公分|毫米|元|塊|đồng|vnd)/giu,
  /買一送一|限時優惠|免費|零糖|無糖|治療|減肥|排毒|有機|100%天然|全台第一|世界第一/gu,
  /\b(?:free(?:\s+shipping)?|buy\s*1\s*get\s*1|organic|cures?|sugar[ -]free|best[ -]selling)\b/giu,
  /miễn phí|giảm giá|giảm cân|không đường|chữa bệnh|hữu cơ|số một|tốt nhất/giu,
];
function claimFragments(text:string):string[]{return unique(riskPatterns.flatMap(pattern=>[...text.matchAll(pattern)].map(match=>normal(match[0]))));}

function beat(kind:CopyKind,role:Beat['role'],layout:Beat['layout'],weight:number,animation:Beat['animation']='rise',transition:Beat['transition']='cut',copy?:Pair,optional=false):Beat {
  return {kind,role,layout,weight,animation,transition,copy,optional};
}

function defaults(category:Category):Record<Field,Pair> {
  if(category==='food')return {
    audienceTension:{zh:'忙了一天，別把相聚留到下次。',vi:'Bận cả ngày. Đừng hẹn nhau thêm một lần “để hôm khác”.'},
    idea:{zh:'留一餐，給想見的人。',vi:'Dành một bữa cho người bạn muốn gặp.'},
    message:{zh:'值得留下的，是一起的這一刻。',vi:'Điều muốn giữ lại là khoảnh khắc có nhau.'},
    action:{zh:'把這個邀請，傳給你想到的人。',vi:'Gửi lời hẹn này cho người bạn vừa nghĩ đến.'},
  };
  if(category==='botanical')return {
    audienceTension:{zh:'日子很滿，也想留一角給自己。',vi:'Ngày đã đủ bận. Vẫn muốn một góc nhỏ cho riêng mình.'},
    idea:{zh:'把喜歡，放進每天看見的地方。',vi:'Đặt điều bạn thích ở nơi bạn nhìn thấy mỗi ngày.'},
    message:{zh:'小小風景，也能盛放你的心意。',vi:'Một góc nhỏ vẫn có thể mang theo nhiều tâm ý.'},
    action:{zh:'留下喜歡的風格，再確認商品規格。',vi:'Lưu phong cách bạn thích, rồi xác nhận thông tin sản phẩm.'},
  };
  return {
    audienceTension:{zh:'看過許多選擇，還在找適合自己的。',vi:'Giữa nhiều lựa chọn, bạn vẫn muốn tìm điều hợp với mình.'},
    idea:{zh:'讓選擇，從你的需要開始。',vi:'Bắt đầu lựa chọn từ điều bạn thực sự cần.'},
    message:{zh:'讓細節，支持你的選擇。',vi:'Để những chi tiết cụ thể giúp bạn lựa chọn.'},
    action:{zh:'查看已確認資訊，找到你的下一步。',vi:'Xem thông tin đã xác nhận để chọn bước tiếp theo.'},
  };
}

/** Visual references support the art direction; listing their pixels is not an advertising message. */
function visualBridge(category:Category,index:number):Pair{
 const food:Pair[]=[
  {zh:'熟悉的模樣，新的節日心情。',vi:'Quen mà lạ. Rất mùa lễ.'},
  {zh:'一點色彩，一點想見你的期待。',vi:'Một chút sắc màu. Một chút mong chờ.'},
  {zh:'人見面了，故事自然就多了。',vi:'Gặp nhau. Chuyện tự khắc đầy.'},
  {zh:'把平常的一餐，留給不平常的相聚。',vi:'Một bữa quen. Một cuộc hẹn đáng nhớ.'}
 ];
 const botanical:Pair[]=[
  {zh:'不必很多，只要剛好喜歡。',vi:'Không cần nhiều. Chỉ cần đúng gu.'},
  {zh:'一點童趣，送給你想到的人。',vi:'Một chút tinh nghịch, cho người bạn nhớ.'},
  {zh:'有些小事物，卻很像你。',vi:'Có những điều nhỏ mà rất riêng.'},
  {zh:'把那份喜歡，放進每天看見的角落。',vi:'Để điều mình thích ở nơi mỗi ngày đều thấy.'}
 ];
 const general:Pair[]=[{zh:'細節，讓喜歡有了理由。',vi:'Một chi tiết. Thêm một lý do để thích.'},{zh:'讓在意的事，有一個具體模樣。',vi:'Cho điều bạn quan tâm một hình hài cụ thể.'}];
 const rows=category==='food'?food:category==='botanical'?botanical:general;
 return rows[index%rows.length];
}

function definitions(category:Category,festive:boolean):DirectionDefinition[] {
  const food=category==='food',plant=category==='botanical';
  return [
    {
      id:food?'a-table-for-us':plant?'your-everyday-corner':'a-moment-that-matters',
      titleZh:food?'把邀請拍成一支片':plant?'留一個角落，給自己':'從人的片刻開始',
      titleEn:food?'An invitation worth sending':plant?'A corner of your own':'Start with a human moment',
      premiseZh:'先呈現觀眾的真實掛念，再讓主題與畫面回答它，最後把情緒落在一個明確行動。',
      premiseEn:'Start with the audience tension, let the idea answer it, and land the feeling in one clear action.',
      whyZh:'以情境、揭曉、細節、主張、邀請形成完整弧線；不是圖片清單。',
      whyEn:'A tension–reveal–detail–payoff–invitation arc gives the pictures a reason to follow one another.',
      look:food?'midnight-cinema':plant?'botanical-editorial':'midnight-cinema',music:food?'cinematic-rise':plant?'botanical-lofi':'cinematic-rise',theme:plant?'sage':'noir',start:plant?3:0,
      beats:[
        beat('audienceTension','hook','quote',.85,'typewriter','fade'),
        beat('idea','reveal','hero',1.05,'rise','fade'),
        beat('feature','proof','detail',1.0,'fade','wipe',undefined,true),
        beat('bridge','choice','split',.9,'rise','fade',food?{zh:'想見的人，值得一個真正的邀請。',vi:'Người bạn muốn gặp, xứng đáng một lời hẹn thật.'}:plant?{zh:'想像它，成為你日常的一部分。',vi:'Hình dung một góc nhỏ mang đúng nét riêng của bạn.'}:{zh:'把注意力，留給與你有關的細節。',vi:'Dành một nhịp cho chi tiết liên quan đến bạn.'},true),
        beat('message','reveal','poster',1.0,'rise','fade'),
        beat('action','cta','end-card',1.2,'rise','fade'),
      ],
    },
    {
      id:food?'make-the-season-yours':plant?'a-small-way-to-say-i-thought-of-you':'one-idea-many-details',
      titleZh:food?'讓節日有你的表情':plant?'小小禮物，大大心意':'讓主張變成視覺記憶',
      titleEn:food?'Make the occasion feel like you':plant?'A small way to say: I thought of you':'Make one idea memorable',
      premiseZh:plant?'先建立送禮的心意，再用不同細節承接那份在意，避免只有配件輪播。':'讓同一個主張在快慢對比、細節接力與重複節奏裡被記住。',
      premiseEn:plant?'Lead with the thought behind a gift, then let individual details carry that attention.':'Make one campaign idea memorable through short beats, detail relays and a purposeful pause.',
      whyZh:'短開場與資訊快切後保留一句完整主張；更換了內容節奏、版面、配樂與收尾任務。',
      whyEn:'Quick beats lead to a held message, with a different rhythm, layout sequence, soundtrack and closing task.',
      look:food?'festive-pop':'playful-stickers',music:food?(festive?'holiday-bells':'playful-plucks'):'playful-plucks',theme:'atelier',start:plant?2:1,
      beats:[
        beat('bridge','hook','poster',.55,'pop','cut',plant?{zh:'一份禮物，不必很大。',vi:'Một món quà không cần thật lớn.'}:food?{zh:'這個節日，別只傳一句祝福。',vi:'Mùa này, đừng chỉ gửi một lời chúc.'}:{zh:'不是更多選擇，而是一個好理由。',vi:'Nhiều lựa chọn. Một lý do để dừng lại.'}),
        beat('bridge','problem','quote',.7,'rise','cut',plant?{zh:'不必等一個盛大的日子，才想起對方。',vi:'Không cần đợi một dịp thật lớn để nhớ đến nhau.'}:food?{zh:'這次，讓心意不只留在訊息裡。',vi:'Lần này, đừng để lời hẹn chỉ nằm trong tin nhắn.'}:{zh:'讓抽象的喜歡，有一個具體細節。',vi:'Cho điều bạn thích một chi tiết thật cụ thể.'},true),
        beat('feature','proof','split',.65,'pop','wipe',undefined,true),
        beat('bridge','choice','detail',.8,'rise','cut',plant?{zh:'讓一個小細節，替你說「想到你」。',vi:'Để một chi tiết nhỏ nói: “Mình nghĩ đến bạn”.'}:food?{zh:'把「聖誕快樂」，變成「我們見面吧」。',vi:'Đổi “Giáng sinh vui nhé” thành “Mình gặp nhau nhé”.'}:{zh:'讓一個細節，回答你的在意。',vi:'Một chi tiết, đúng điều bạn quan tâm.'},true),
        beat('idea','choice','poster',.85,'typewriter','cut'),
        beat('feature','proof','steps',.75,'pop','wipe',undefined,true),
        beat('message','reveal','hero',1.15,'rise','fade'),
        beat('action','cta','end-card',1.15,'pop','cut'),
      ],
    },
    {
      id:food?'send-a-real-invitation':plant?'choose-for-the-way-you-live':'choose-with-a-clear-reason',
      titleZh:food?'把「改天」換成今天':plant?'選一款，放進你的日常':'選擇，需要一個清楚理由',
      titleEn:food?'Turn someday into a real invitation':plant?'Choose for the way you live':'Give the choice a clear reason',
      premiseZh:food?'用直接的提問打開關係，再將已提供畫面變成邀請的理由，以可執行的下一步收尾。':'從觀眾的使用需要出發，讓已確認細節回答選擇問題，避免假造價格或商品規格。',
      premiseEn:food?'Open with a relationship question, make the provided details support the invitation, and finish with an action.':'Start from the audience need and let confirmed details inform the choice without inventing price or specifications.',
      whyZh:'以提問、需求、兩個資訊節點、主張與行動組成決策路徑，不做沒有依據的前後對照。',
      whyEn:'A question, need, two information beats, payoff and action form a decision path without a fabricated transformation.',
      look:plant?'catalog-focus':'graphic-punch',music:plant?'ambient':'bold-beat',theme:plant?'sage':'noir',start:plant?1:3,
      beats:[
        beat('bridge','hook','poster',.6,'pop','cut',food?{zh:'今天，你最想約誰？',vi:'Hôm nay, bạn muốn hẹn ai nhất?'}:plant?{zh:'你的日常，想留哪一種風景？',vi:'Bạn muốn giữ một góc thế nào trong ngày của mình?'}:{zh:'如果是你，會為哪個細節停下？',vi:'Chi tiết nào khiến bạn muốn dừng lại?'}),
        beat('bridge','problem','quote',.8,'typewriter','wipe',food?{zh:'別再等下一個剛好的日子。',vi:'Đừng đợi thêm một dịp “thật vừa lúc”.'}:plant?{zh:'好看之外，也要放得剛好。',vi:'Đẹp thôi chưa đủ. Còn phải hợp chỗ mình muốn đặt.'}:{zh:'喜歡之後，還要確認是否合適。',vi:'Thích rồi. Còn cần biết có phù hợp không.'}),
        beat('feature','proof','steps',1.1,'rise','cut',undefined,true),
        beat('price-or-feature','choice','detail',1.0,'rise','wipe',undefined,true),
        beat('idea','reveal','split',.9,'pop','cut'),
        beat('message','choice','poster',.9,'rise','fade'),
        beat('action','cta','end-card',1.1,'rise','cut'),
      ],
    },
  ];
}

const triple=(zh:string,en:string,vi:string):Pair=>({zh,en,vi});
const goalCopy:Record<IntentFamily,Pair>={
 introduction:triple('先認識它，再決定是否適合。','Meet the details. Find your reason.','Làm quen từng chi tiết. Tìm lý do của bạn.'),
 story:triple('每個選擇背後，都有一個在意。','Behind a choice, something matters.','Sau mỗi lựa chọn là một điều mình quan tâm.'),
 benefit:triple('它能回應你哪一個需要？','What could it help you do?','Nó có thể đáp ứng nhu cầu nào của bạn?'),
 process:triple('先看清楚，再開始。','See the steps before you start.','Xem rõ các bước rồi hãy bắt đầu.'),
 comparison:triple('兩個選擇，用同一個標準看。','Two choices. One clear set of criteria.','Hai lựa chọn. Cùng một tiêu chí rõ ràng.'),
 offer:triple('先把條件看清楚，再決定。','Know the offer before you decide.','Hiểu rõ điều kiện rồi hãy quyết định.'),
 testimonial:triple('讓有來源的回饋，說具體一點。','A real perspective, with a source.','Một góc nhìn thật, có nguồn rõ ràng.'),
 gift:triple('心意，不必等一個盛大理由。','A thoughtful gesture needs no grand occasion.','Tâm ý không cần đợi một dịp thật lớn.'),
 occasion:triple('讓那個場合，有一點你的樣子。','Make the occasion feel a little more like you.','Để dịp ấy có thêm một chút dấu ấn của bạn.'),
 collection:triple('同一個主張，不同的表情。','One idea. More than one expression.','Cùng một tinh thần. Nhiều cách thể hiện.'),
 craft:triple('選擇之前，先看見它如何被完成。','Before the choice, see the making.','Trước khi chọn, hãy xem cách nó được làm nên.'),
 faq:triple('你想問的，先從一個問題說起。','Start with the question on your mind.','Bắt đầu từ điều bạn đang muốn hỏi.'),
 objection:triple('猶豫的地方，值得問清楚。','The hesitation deserves a clear answer.','Điều khiến bạn phân vân xứng đáng được hỏi rõ.'),
 social:triple('換成是你，會怎麼選？','Your turn. What would you choose?','Đến lượt bạn. Bạn sẽ chọn thế nào?'),
 return:triple('再看一次，這次看見不同細節。','Look again. Notice something different.','Nhìn thêm lần nữa. Để ý một chi tiết khác.'),
 event:triple('這個邀請，值得說清楚。','An invitation worth making clear.','Một lời mời cần được nói thật rõ.'),
 unboxing:triple('打開之前，先知道裡面有什麼。','Before you open it, know what is included.','Trước khi mở, hãy biết bên trong gồm những gì.'),
 detail:triple('讓一個細節，留下印象。','Let one detail stay with you.','Để một chi tiết lưu lại trong bạn.'),
 'use-case':triple('放進你的情境，才知道是否適合。','Picture it in your day. Then decide.','Hình dung trong ngày của bạn. Rồi hãy quyết định.'),
 'problem-solution':triple('先說出需要，再看它如何回應。','Start with the need. Then examine the answer.','Bắt đầu từ nhu cầu. Rồi xem cách đáp ứng.'),
 education:triple('多懂一個細節，少一點猜測。','One useful fact. Less guesswork.','Thêm một điều hữu ích. Bớt một phần phỏng đoán.'),
 sustainability:triple('永續主張，先看依據。','A sustainability claim starts with evidence.','Một thông điệp bền vững bắt đầu từ bằng chứng.'),
 values:triple('在意的事，如何成為選擇？','How does a value become a choice?','Một điều mình coi trọng trở thành lựa chọn ra sao?'),
 custom:triple('讓你的想法，找到自己的說法。','Give your idea a voice of its own.','Để ý tưởng của bạn có cách kể riêng.')
};

/** Purpose changes the tasks and evidence order, not merely the name of a template. */
function intentDefinitions(category:Category,intent:MarketingIntent):DirectionDefinition[]{
 const family=intent.family,profile=marketingCategory(category);
 const role=(kind:CopyKind):SceneDesign['role']=>kind==='action'?'cta':kind==='audienceTension'?'problem':kind==='idea'?'reveal':kind==='message'?'choice':kind==='step-one'||kind==='step-two'?'process':kind==='bridge'?'hook':'proof';
 const recipes:Record<string,CopyKind[]>={
  introduction:['bridge','idea','feature','message','action'],story:['audienceTension','idea','bridge','feature','message','action'],
  benefit:['audienceTension','feature','idea','feature','message','action'],process:['bridge','idea','step-one','step-two','message','action'],
  comparison:['bridge','comparison','feature','comparison','idea','message','action'],offer:['price-or-feature','offer','feature','idea','message','action'],
  testimonial:['testimonial','audienceTension','feature','idea','message','action'],gift:['bridge','audienceTension','feature','idea','message','action'],
  occasion:['bridge','idea','feature','bridge','message','action'],collection:['idea','feature','feature','bridge','message','action'],
  craft:['bridge','step-one','step-two','feature','idea','message','action'],faq:['bridge','feature','idea','feature','message','action'],
  objection:['audienceTension','bridge','feature','feature','idea','message','action'],social:['bridge','feature','idea','message','action'],
  return:['bridge','feature','message','idea','action'],event:['bridge','event','idea','message','action'],
  unboxing:['bridge','feature','feature','idea','message','action'],detail:['feature','bridge','feature','idea','message','action'],
  'use-case':['audienceTension','idea','feature','bridge','message','action'],'problem-solution':['audienceTension','bridge','feature','idea','message','action'],
  education:['bridge','feature','bridge','feature','idea','message','action'],sustainability:['bridge','sustainability','feature','idea','message','action'],
  values:['idea','bridge','feature','message','action'],custom:['audienceTension','bridge','idea','feature','message','action']
 };
 const source=recipes[family]||recipes.introduction;
 const lookSets:Record<string,Look[]>={dining:['midnight-cinema','festive-pop','graphic-punch'],style:['midnight-cinema','botanical-editorial','catalog-focus'],care:['botanical-editorial','playful-stickers','catalog-focus'],living:['botanical-editorial','playful-stickers','catalog-focus'],pet:['playful-stickers','botanical-editorial','graphic-punch'],technology:['graphic-punch','midnight-cinema','catalog-focus'],leisure:['graphic-punch','midnight-cinema','playful-stickers'],service:['midnight-cinema','botanical-editorial','catalog-focus'],general:['midnight-cinema','playful-stickers','catalog-focus']};
 const looks=lookSets[profile.family],music:Music[]=['cinematic-rise',family==='occasion'?'holiday-bells':profile.family==='pet'?'playful-plucks':'botanical-lofi','bold-beat'];
 const angleZh=['建立觀看理由','把主張做成記憶','回答選擇問題'],angleEn=['A reason to care','Make the idea memorable','A clearer next step'];
 return [0,1,2].map(index=>{
  let order=[...source];
  if(index===1){const first=order.shift()!;order.splice(Math.min(2,order.length),0,first);const opening:CopyKind=source[0]==='idea'?'audienceTension':'idea';const used=order.indexOf(opening);if(used>=0)order.splice(used,1);order.unshift(opening);}
  if(index===2){order.unshift('bridge');const pos=order.indexOf('idea');if(pos>1){order.splice(pos,1);order.splice(order.length-2,0,'idea');}}
  const beats=order.map((kind,i)=>{
   let layout:SceneDesign['layout']=kind==='action'?'end-card':kind==='step-one'||kind==='step-two'?'steps':kind==='comparison'?'comparison':kind==='testimonial'?'quote':kind==='feature'?(index===1?'split':'detail'):kind==='message'?'poster':kind==='idea'?(index===2?'split':'hero'):i===0?(index===1?'poster':'quote'):'poster';
   if(intent.id==='new-arrival'&&kind==='feature')kind='launch';
   const text=kind==='bridge'?(i===0&&index===2?triple('如果換成你的需要，會先問什麼？','What would you ask before making it yours?','Nếu là nhu cầu của bạn, bạn sẽ hỏi điều gì trước?'):goalCopy[family]):undefined;
   return beat(kind,i===0?'hook':role(kind),layout,.7+(i%3)*.18,index===1?'pop':index===2?'rise':'fade',index===1?(i%2?'wipe':'cut'):index===2?(i%3?'cut':'wipe'):'fade',text,['feature','bridge'].includes(kind)&&i>0);
  });
  return {id:`${intent.id}-${['care','remember','choose'][index]}`,titleZh:`${intent.zh} · ${angleZh[index]}`,titleEn:`${intent.en} · ${angleEn[index]}`,premiseZh:intent.descriptionZh,premiseEn:intent.descriptionEn,whyZh:`${profile.zh}：${angleZh[index]}。${profile.descriptionZh}`,whyEn:`${profile.en}: ${angleEn[index].toLowerCase()}. ${profile.descriptionEn}`,look:looks[index],music:music[index],theme:looks[index]==='botanical-editorial'||looks[index]==='catalog-focus'?'sage':'noir',start:index,beats};
 });
}

const evidencePatterns:Partial<Record<CopyKind,RegExp>>={
 'step-one':/步驟|操作|製程|製作過程|\b(step|process|procedure|instruction)\b/i,
 'step-two':/步驟|操作|製程|製作過程|\b(step|process|procedure|instruction)\b/i,
 comparison:/對照|比較|前後|\b(comparison|before.?after|versus)\b/i,
 testimonial:/回饋|證言|評價|\b(testimonial|review|feedback)\b/i,
 launch:/新品|上市|發表|\b(launch|new arrival|release)\b/i,
 event:/活動|時間|地點|\b(event|date|venue|location)\b/i,
 sustainability:/永續|回收|環境|\b(sustainability|recycl|environment|certification)\b/i,
 offer:/優惠|促銷|價格|售價|\b(offer|promotion|price)\b/i
};

function fittedBeats(beats:Beat[],frames:number):Beat[] {
  const result=beats.map(row=>({...row}));
  while(result.length*24>frames){let index=result.findIndex(row=>row.optional);if(index<0)index=result.findIndex(row=>row.kind==='message'||row.kind==='idea');if(index<0)throw new RangeError('This purpose needs more time for its required evidence scenes.');result.splice(index,1);}
  while(result.length*480<frames&&result.length<12){const proof=result.find(row=>row.kind==='feature')||result[result.length-2];result.splice(result.length-1,0,{...proof,optional:true});}
  return result;
}

/** Integer frame allocation with readable minimums and the public 20-second scene cap. */
function framesFor(total:number,beats:Beat[]):number[] {
  const result=beats.map(()=>24);let remaining=total-result.length*24;
  while(remaining>0){
    const available=result.map((n,i)=>n<480?i:-1).filter(i=>i>=0);
    if(!available.length)throw new RangeError('Campaign duration exceeds its scene capacity.');
    const weight=available.reduce((sum,i)=>sum+beats[i].weight,0),budget=remaining;
    let spent=0;
    for(const i of available){const amount=Math.min(480-result[i],Math.floor(budget*beats[i].weight/weight));result[i]+=amount;spent+=amount;}
    remaining-=spent;
    if(spent===0){for(const i of available){if(!remaining)break;result[i]++;remaining--;}}
  }
  return result;
}

/**
 * Three source-aware, editable campaign grammars. Category and human brief are
 * manually supplied; this function never looks inside an image or calls a model.
 */
export function buildCampaignDirections(project:Project):CampaignDirection[] {
  if(!Number.isFinite(project.brief.duration)||project.brief.duration<5||project.brief.duration>120)throw new RangeError('Campaign films must be between 5 and 120 seconds.');
  const marketing=project.marketing;
  const category:Category=marketing?.category||'general';
  if(!isMarketingCategory(category))throw new RangeError('Unknown manually selected campaign category.');
  const intentId=marketing?.intent;if(intentId&&!isMarketingIntent(intentId))throw new RangeError('Unknown manually selected campaign intent.');
  const intent=intentId?marketingIntent(intentId):undefined;
  const pool=photoPool(project),sources=sourceText(project),baseRefs=sources.slice(0,2).map(row=>row.id),fallback=defaults(category),price=supportedPrice(project);
  const requested=project.brief.language==='custom'?(project.brief.customLanguage||'custom'):String(project.brief.language);
  const manual=!['zh','vi','both','en'].includes(requested);
  const active:'zh'|'vi'|'en'=project.brief.language==='zh'?'zh':project.brief.language==='en'||manual?'en':'vi';
  const approvedProofs:Proof[]=project.facts.filter(row=>row.approved&&row.source.trim()&&/特色|特點|商品資訊|產品資訊|材質|成分|風味|外觀|配件|尺寸|使用情境|feature|visual|material|ingredient|flavou?r|context|inclusions?|package|規格|內容物|launch|new arrival|上市|新品|step|process|comparison|testimonial|review|event|sustainability/i.test(row.label)&&!/價格|售價|定價|\bprice\b/i.test(row.label)).map(row=>({...row,...suppliedPair(row.value,active)})).filter(row=>row[active]&&count(row[active])<=(active==='zh'?36:88));
  const fieldPairs=Object.fromEntries(FIELDS.map(field=>[field,suppliedPair(marketing?.[field]?.trim()||'',active)])) as Record<Field,Pair>;
  const fields=Object.fromEntries(FIELDS.map(field=>[field,fieldPairs[field][active]||marketing?.[field]?.trim()||''])) as Record<Field,string>;
  const inputMissing:CampaignMissing[]=[];
  const missing=(code:string,zh:string,en:string)=>inputMissing.push({code,messageZh:zh,messageEn:en});
  if(manual)missing('manual-translation','請為每一幕填寫選定語言的字幕；參考稿不是自動翻譯。','Write each scene in the selected language. The reference draft is not an automatic translation.');
  if(intent?.family==='occasion'&&!marketing?.occasion?.trim())missing('occasion','請指定本次的節日或季節。','Name the occasion or season for this campaign.');
  if(intent?.family==='custom'&&!marketing?.customDirection?.trim())missing('custom-direction','請寫下本次的自訂方向。','Describe your custom direction.');
  if(!marketing)missing('campaign-brief','請先設定人工選擇的商品類別與四項創意簡報。','Supply the manually selected category and the four creative-brief fields.');
  for(const field of FIELDS){
    if(!fields[field])missing(`brief-${field}`,`請補充創意簡報：${field}。`,`Supply the creative-brief field: ${field}.`);
    if(count(fields[field])>(active==='zh'?42:100))missing(`long-${field}`,`請精簡 ${field}，避免把長段落塞進短影片。`,`Shorten ${field} so the film is not a paragraph on a slide.`);
    if(active==='vi'&&/\p{Script=Han}/u.test(fields[field]))missing(`language-${field}`,`${field} 請提供越文稿；本機規則不會自動翻譯任意文案。`,`Provide Vietnamese copy for ${field}; local rules do not translate arbitrary copy.`);
    const unsupported=claimFragments(fields[field]).filter(fragment=>!sources.some(row=>normal(row.value).includes(fragment)));
    if(unsupported.length)missing(`claim-${field}`,`${field} 中的優惠、數字或功效尚未有核准來源支持。`,`The offer, measurement or efficacy claim in ${field} needs an approved supporting source.`);
  }
  if(!project.facts.some(row=>row.approved&&row.source.trim()&&row.value.trim()))missing('approved-fact','至少需要一筆已確認且有來源的商品事實。','At least one approved, sourced product fact is required.');
  if(!pool.length)missing('original-photo','請加入至少一張原始圖片。','Add at least one original photo.');
  if(!approvedProofs.length)missing('caption-evidence','請提供適合目前字幕語言的已確認商品細節。','Provide a concise approved detail in the active caption language.');
  if(project.brief.language==='both'&&approvedProofs.some(row=>!row.zh||!row.vi))missing('bilingual-evidence','雙語輸出需要明確提供 zh 與 vi 的核准細節；不會假裝已完成翻譯。','A bilingual export needs explicitly supplied zh and vi evidence text; no translation is implied.');
  if(project.brief.language==='both'&&FIELDS.some(field=>!fieldPairs[field].zh||!fieldPairs[field].vi))missing('bilingual-brief','雙語簡報請分別提供 zh: 與 vi: 文案；本機規則不會假裝翻譯。','Supply explicit zh: and vi: creative copy for a bilingual campaign; no automatic translation is implied.');
  if(intent){
    const needs=intent.requiredEvidence;
    const checkEvidence=(kind:CopyKind,label:string,min=1)=>{
      const found=sources.filter(row=>evidencePatterns[kind]?.test(row.label));
      const distinct=[...new Map(found.map(row=>[normal(row.value),row])).values()];
      if(distinct.length<min)missing('intent-'+kind,`此方向需要${min}筆有來源的${label}。`,`This direction needs ${min} distinct approved ${label} record(s).`);
      if(found.some(row=>!suppliedPair(row.value,active)[active]))missing('intent-language-'+kind,'此方向的核准資料需要目前字幕語言的稿件。','Supply the intent evidence in the active caption language.');
    };
    if(needs.includes('process')){checkEvidence('step-one','process step',2);if(new Set(pool.filter(a=>a.role==='process').map(a=>a.src)).size<2)missing('intent-process-photos','請提供並標記兩張不同的過程照片。','Provide and tag two distinct process photos.');}
    if(needs.includes('comparison')){checkEvidence('comparison','comparison');const a=pool.find(a=>a.role==='hero'),b=pool.find(a=>a.role==='alternative');if(!a||!b||a.src===b.src)missing('intent-comparison-photos','請提供不同的主圖與比較對象原圖。','Provide distinct hero and alternative originals.');}
    if(needs.includes('price-or-offer')&&!price)checkEvidence('offer','price or offer');
    for(const kind of ['testimonial','launch','event','sustainability'] as const)if(needs.includes(kind))checkEvidence(kind,kind);
  }
  const festive=/christmas|giáng sinh|聖誕/i.test(Object.values(fields).join(' '));
  const defs=intent?intentDefinitions(category,intent):definitions(category,festive),totalFrames=Math.round(project.brief.duration*24);
  return defs.map((definition,directionIndex)=>{
    const beats=fittedBeats(definition.beats,totalFrames),frames=framesFor(totalFrames,beats),draft=structuredClone({...project,assets:[] as Asset[]});
    draft.assets=project.assets.map(row=>({...row}));
    const exactFields=(field:Field):Pair=>{
      const pair={...fallback[field]};
      if(fieldPairs[field].zh&&fieldPairs[field].vi)return {zh:clipped(fieldPairs[field].zh,42),vi:clipped(fieldPairs[field].vi,100),en:fieldPairs[field].en};
      if(fields[field])pair[active]=clipped(fields[field],active==='zh'?42:100);return pair;
    };
    let proofIndex=directionIndex;
    const evidenceSources=(kind:CopyKind)=>kind==='offer'&&price?[price]:sources.filter(row=>evidencePatterns[kind]?.test(row.label));
    const usedProofs=new Set<string>();
    const scenes:Scene[]=beats.map((row,index)=>{
      let text:Pair,refs=[...baseRefs];let evidence:Source|undefined;
      if(FIELDS.includes(row.kind as Field)){
        text=exactFields(row.kind as Field);
        const fragments=claimFragments(fields[row.kind as Field]);
        refs=unique([...refs,...sources.filter(source=>fragments.some(fragment=>normal(source.value).includes(fragment))).map(source=>source.id)]);
      }else if(evidencePatterns[row.kind]){
        const candidates=evidenceSources(row.kind),source=candidates[row.kind==='step-two'?1:0];
        text=source?suppliedPair(source.value,active):triple('待補有來源的核准資料。','Add the approved source before publishing.','Bổ sung nguồn đã duyệt trước khi dùng.');
        if(source){refs=[source.id];evidence=source;usedProofs.add(source.id);}
      }else if(row.kind==='feature'||row.kind==='price-or-feature'){
        if(row.kind==='price-or-feature'&&price){text={zh:`已確認售價 · NT$${project.price}`,vi:`Giá đã xác nhận · NT$${project.price}`,en:`Confirmed price · NT$${project.price}`};refs=[price.id];evidence=price;}
        else{
          const proof=approvedProofs.length?approvedProofs[proofIndex++%approvedProofs.length]:undefined;
          text=proof?(/\bvisual\b|視覺|外觀/i.test(proof.label)?visualBridge(category,proofIndex-1):{zh:proof.zh||'讓已確認細節，支持你的選擇。',vi:proof.vi||'Để chi tiết đã xác nhận giúp bạn lựa chọn.',en:proof.en||'Let confirmed details inform your choice.'}):{zh:'讓細節，回應你的需要。',vi:'Một chi tiết cụ thể cho điều bạn đang tìm.'};
          if(proof){refs=[proof.id];evidence=proof;usedProofs.add(proof.id);}
        }
      }else text=row.copy||fallback.message;
      if(row.kind==='bridge'&&intent?.family==='occasion'&&marketing?.occasion?.trim()){
        const occasion=marketing.occasion.trim(),earlierBridge=beats.slice(0,index).some(beat=>beat.kind==='bridge');
        text=earlierBridge?triple('熟悉的節日，換一種分享的方式。','A familiar season. A fresh way to share it.','Một mùa quen. Một cách chia sẻ mới.'):index===0&&directionIndex===2?triple(`這個${occasion}，你想留下什麼？`,`What would you like to remember from ${occasion}?`,`Bạn muốn lưu lại điều gì từ ${occasion}?`):triple(`這個${occasion}，留下自己的表情。`,`Make ${occasion} feel like you.`,`Để ${occasion} có dấu ấn của bạn.`);
      }
      if(row.kind==='bridge'&&intent?.family==='custom'&&marketing?.customDirection?.trim())text={...text,[active]:clipped(marketing.customDirection.trim(),active==='zh'?42:100)};
      const primary=referencedPhoto(evidence,pool)||(row.kind==='step-one'?pool.filter(a=>a.role==='process')[0]:row.kind==='step-two'?pool.filter(a=>a.role==='process')[1]:row.kind==='comparison'?pool.find(a=>a.role==='hero'):undefined)||pool[(definition.start+index)%Math.max(1,pool.length)];
      const second=row.kind==='comparison'?pool.find(a=>a.role==='alternative'&&a.src!==primary?.src):['split','comparison'].includes(row.layout)?pool.find((asset,assetIndex)=>assetIndex>=(definition.start+index+1)%Math.max(1,pool.length)&&asset.src!==primary?.src)||pool.find(asset=>asset.src!==primary?.src):undefined;
      const design:SceneDesign={layout:row.layout,animation:row.animation,transition:row.transition,role:row.role,photoFit:'contain',...(second?{secondaryAssetId:second.id}:{})};
      return {id:`campaign-${definition.id}-${index+1}`,assetId:primary?.id||'',title:clipped(copyText(text,active),64),lineZh:text.zh,lineVi:text.vi,captions:{en:copyText(text,'en'),...(manual?{[requested]:''}:{})},duration:frames[index]/24,sourceIds:refs,motion:{preset:'still',intensity:0,fade:false},design};
    });
    // A four-photo brief should not silently lose a supplied view. Reassign only
    // creative (non-proof) beats; evidence-linked photos keep their source match.
    const missingPhotos=pool.slice(0,4).filter(asset=>!scenes.some(scene=>scene.assetId===asset.id||scene.design?.secondaryAssetId===asset.id));
    const flexible=scenes.map((scene,index)=>({scene,index})).filter(({index})=>!['feature','price-or-feature'].includes(beats[index].kind)&&!evidencePatterns[beats[index].kind]);
    missingPhotos.forEach((asset,index)=>{const slot=flexible[index%Math.max(1,flexible.length)];if(slot)slot.scene.assetId=asset.id;});
    draft.scenes=scenes;draft.brief={...project.brief,duration:totalFrames/24};
    draft.title=`${project.title} · ${active==='zh'?definition.titleZh:definition.titleEn}`;
    draft.activeStrategyId=`campaign:${definition.id}`;
    draft.style={...project.style,...(intent?{typography:project.style.typography||marketingCategory(category).defaultTypography}:{}),theme:definition.theme,campaignLook:definition.look,soundtrack:definition.music};
    delete draft.style.treatment;
    draft.creator={formatId:`campaign:${definition.id}`,hookId:`${definition.id}-brief`,objective:directionIndex===2?'action':directionIndex===1?'awareness':'consideration',platform:project.brief.aspect==='16:9'||project.brief.aspect==='1:1'?'feed':'reels'};
    const used=new Set(scenes.flatMap(scene=>scene.sourceIds));
    return {
      ...definition,project:draft,engine:'local-campaign-planner',ready:inputMissing.length===0,missing:inputMissing.map(row=>({...row})),
      score:{sourceCoverage:used.size,approvedSourceCount:sources.length,briefSpecificity:FIELDS.filter(field=>fields[field]).length,briefFieldCount:4,distinctBeatGrammar:true},
      sourceCards:sources.map(source=>({id:source.id,text:source.value,source:source.source,usedAsEvidence:usedProofs.has(source.id)||source.id===price?.id&&scenes.some(scene=>scene.sourceIds.includes(source.id))})),
      methodZh:'本機規則依人工類別、創意簡報與核准資訊編排；未辨識照片、未呼叫模型、未預測行銷成效。',
      methodEn:'Local rules use the manually selected category, authored brief and approved facts. No photo understanding, model call or predicted marketing performance.',
    };
  });
}
