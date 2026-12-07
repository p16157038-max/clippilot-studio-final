import type { Asset, Project, Scene } from '../types';

export type CreatorObjective = 'awareness' | 'consideration' | 'action';
export type CreatorPlatform = 'reels' | 'shorts' | 'feed';
type PhotoRole = 'hero' | 'detail' | 'context' | 'process' | 'before' | 'after' | 'alternative';
type StoryRole = 'hook' | 'problem' | 'reveal' | 'proof' | 'process' | 'choice' | 'cta';
type Layout = 'hero' | 'detail' | 'split' | 'poster' | 'quote' | 'steps' | 'comparison' | 'end-card';
type Animation = 'fade' | 'rise' | 'typewriter' | 'pop';
type Transition = 'cut' | 'fade' | 'wipe';
type CaptionKind = 'hook' | 'product' | 'brand' | 'feature' | 'feature-two' | 'context' | 'price' | 'process-one' | 'process-two' | 'comparison' | 'before' | 'after' | 'closer' | 'look' | 'pause' | 'choose' | 'cta';
type Source = { id: string; value: string; label: string };
type Hook = { id: string; zh: string; en: string; vi: string };
interface Beat {
  role: StoryRole; layout: Layout; animation: Animation; transition: Transition;
  photo: PhotoRole; caption: CaptionKind; weight: number;
  intentZh: string; intentEn: string; shootZh: string; shootEn: string;
}
export interface CreatorFormat {
  id: string; titleZh: string; titleEn: string; summaryZh: string; summaryEn: string;
  category: 'story' | 'product' | 'education' | 'comparison';
  requiredRoles: readonly PhotoRole[];
  evidence: 'basic' | 'feature' | 'price' | 'process' | 'before-after' | 'comparison';
  preferredObjective: CreatorObjective;
}
interface FormatDefinition extends CreatorFormat { hooks: [string, string, string][]; beats: Beat[]; soundtrack: 'ambient' | 'pulse' | 'none' }
export interface CreatorMissing { role: string; messageZh: string; messageEn: string }
export interface CreatorStoryboard { role: StoryRole; intentZh: string; intentEn: string; shootZh: string; shootEn: string }
export interface CreatorConcept {
  id: string; titleZh: string; titleEn: string; summaryZh: string; summaryEn: string;
  hookOptions: Hook[]; ready: boolean; missing: CreatorMissing[];
  storyboard: CreatorStoryboard[]; project: Project;
  engine: 'local-creator-planner';
}
const beat = (role: StoryRole, layout: Layout, caption: CaptionKind, photo: PhotoRole, weight: number, animation: Animation, transition: Transition, intentZh: string, intentEn: string, shootZh: string, shootEn: string): Beat => ({ role, layout, caption, photo, weight, animation, transition, intentZh, intentEn, shootZh, shootEn });
const end = (weight = 1): Beat => beat('cta', 'end-card', 'cta', 'hero', weight, 'rise', 'fade', '用一個清楚的下一步收尾，不新增優惠或購買承諾。', 'Finish with one clear next step without inventing an offer or purchase promise.', '讓商品或品牌清楚入鏡，保留文字空間。', 'Keep the product or brand clear and leave room for the final line.');
const definitions: FormatDefinition[] = [
  {
    id: 'question-reveal', titleZh: '先問，再揭曉', titleEn: 'Question → reveal', category: 'story', evidence: 'basic', requiredRoles: [], preferredObjective: 'awareness', soundtrack: 'ambient',
    summaryZh: '以問題製造好奇，先給局部線索，再讓商品完整登場。', summaryEn: 'Build curiosity with a question, show a detail, then reveal the whole product.',
    hooks: [['如果只看一個細節，你會注意到什麼？', 'What catches your eye in just one detail?', 'Nếu chỉ nhìn một chi tiết, bạn sẽ chú ý điều gì?'], ['先別急著看全貌。', 'Do not rush to the whole picture.', 'Đừng vội nhìn toàn cảnh.'], ['你會先注意哪裡？', 'Where would you look first?', 'Bạn sẽ chú ý vào đâu trước?']],
    beats: [beat('hook','quote','hook','detail',.7,'typewriter','cut','用一個問題打開好奇心。','Open a curiosity gap with a question.','選擇可裁切的細節照片；這是編排，不是假裝辨識物件。','Choose a detail that can be cropped. This is a composition choice, not object recognition.'), beat('proof','detail','closer','detail',1.1,'fade','wipe','只展示線索，暫時延後完整商品資訊。','Show a visual clue before giving the full product information.','補拍材質、紋理或商品局部；避免模糊到無法辨識。','Capture texture, material or a close detail; keep it recognisable.'), beat('reveal','hero','product','hero',1.7,'rise','fade','以完整畫面回答開場。','Answer the opening with the full product.','用完整商品照作為揭曉，保持包裝和主體可見。','Use a full product image for the reveal and keep its identity visible.'), end(.9)],
  },
  {
    id: 'bold-hook', titleZh: '快節奏商品名片', titleEn: 'Bold product card', category: 'product', evidence: 'feature', requiredRoles: [], preferredObjective: 'awareness', soundtrack: 'pulse',
    summaryZh: '開場短句、快速資訊切換、清楚的商品與品牌記憶。', summaryEn: 'A concise hook, quick factual cuts and a clear product and brand memory.',
    hooks: [['先用一眼，認識今天的主角。', 'Meet the product in one glance.', 'Nhìn một lần, làm quen với nhân vật chính hôm nay.'], ['這次，把主角放大。', 'Let the product take the frame.', 'Lần này, để sản phẩm chiếm trọn khung hình.'], ['停一下，看清楚這個細節。', 'Pause. Take a closer look.', 'Dừng một chút, nhìn rõ chi tiết này.']],
    beats: [beat('hook','poster','hook','hero',.65,'pop','cut','用短句與主視覺建立第一眼。','Make the first glance count with a short hook and hero image.','選擇背景乾淨、主體清楚的照片。','Choose a clean-background image with a clear subject.'), beat('reveal','hero','product','hero',.9,'rise','wipe','快速交代這是什麼商品。','Quickly establish what the product is.','使用完整商品照，不要裁掉識別特徵。','Show the whole product without cropping its identifying features.'), beat('proof','split','feature','detail',1.25,'pop','cut','只用一項已確認的特色支持注意力。','Support attention with one confirmed feature.','補一張與特色文字對應的細節圖。','Add a detail image that matches the confirmed feature.'), beat('proof','quote','brand','context',.75,'typewriter','cut','在快切後留一拍讓品牌被記住。','Hold a beat after the quick cuts for the brand.','保留品牌識別；不要加入不存在的獎項或評價。','Keep the brand visible without adding awards or reviews.'), end(1)],
  },
  {
    id: 'detail-study', titleZh: '細節觀察誌', titleEn: 'Detail study', category: 'product', evidence: 'basic', requiredRoles: [], preferredObjective: 'consideration', soundtrack: 'ambient',
    summaryZh: '用較長停留與不同裁切，讓觀眾真的看清楚商品。', summaryEn: 'Longer holds and deliberate crops let viewers inspect the product.',
    hooks: [['靠近一點，先看細節。', 'Come closer. Start with the details.', 'Lại gần hơn, bắt đầu từ chi tiết.'], ['有些細節，值得多看一秒。', 'Some details deserve another second.', 'Có những chi tiết đáng để nhìn thêm một giây.'], ['把畫面放慢，讓細節說話。', 'Slow the frame. Let the details lead.', 'Chậm lại, để chi tiết dẫn câu chuyện.']],
    beats: [beat('hook','detail','hook','detail',1.3,'fade','fade','讓觀眾進入觀察，而不是直接推銷。','Invite inspection before a sales message.','準備局部特寫，避免只把同一張圖無意義放大。','Prepare a real detail image instead of relying only on a random zoom.'), beat('proof','split','feature','detail',1.9,'rise','wipe','把已提供的資訊與細節並排。','Place confirmed information beside the detail.','照片應能讓觀眾看見文案指向的部位。','Show the part the caption refers to.'), beat('reveal','hero','product','hero',1.45,'fade','fade','從局部回到完整商品，建立位置感。','Return from the detail to the whole product.','完整照片應與前一張細節屬於同一商品。','Use a full view of the same product shown in the close-up.'), end(.85)],
  },
  {
    id: 'everyday-pov', titleZh: '日常視角 POV', titleEn: 'An everyday POV', category: 'story', evidence: 'basic', requiredRoles: [], preferredObjective: 'consideration', soundtrack: 'ambient',
    summaryZh: '先讓觀眾想像自己的片刻，再放入商品與已確認資訊。', summaryEn: 'Start with an imagined moment, then introduce the product and its confirmed information.',
    hooks: [['如果這是你的日常片刻？', 'What if this were your everyday moment?', 'Nếu đây là khoảnh khắc thường ngày của bạn?'], ['今天，想為自己留下一刻嗎？', 'Would you keep a moment for yourself today?', 'Hôm nay, bạn muốn dành một khoảnh khắc cho mình không?'], ['把鏡頭，換成你的視角。', 'See the moment from your point of view.', 'Hãy nhìn khoảnh khắc từ góc nhìn của bạn.']],
    beats: [beat('hook','quote','hook','context',1.15,'typewriter','fade','以假設情境邀請代入，不宣稱真實使用心得。','Invite an imagined situation without pretending to be a customer review.','選生活情境照；沒有使用者授權時不要冒用見證。','Choose a lifestyle image without inventing a customer testimonial.'), beat('reveal','split','product','hero',1.25,'rise','wipe','讓商品進入畫面，但不杜撰使用效果。','Introduce the product without inventing a benefit.','拍商品與環境的關係；避免遮擋品牌或包裝。','Show how the product sits in the setting while keeping its identity clear.'), beat('proof','detail','context','context',1.55,'fade','fade','有情境資料就引用；沒有就保留開放式提問。','Cite an approved use context when available, otherwise keep the line an open question.','補一個不同距離的情境角度。','Add another distance or angle of the same setting.'), end(.9)],
  },
  {
    id: 'price-first', titleZh: '先看價格，再做選擇', titleEn: 'Price first, then decide', category: 'product', evidence: 'price', requiredRoles: [], preferredObjective: 'action', soundtrack: 'pulse',
    summaryZh: '第一幕交代已核准售價，後續用商品與資訊幫觀眾判斷。', summaryEn: 'Show the approved price immediately, then give the product information needed to decide.',
    hooks: [['先看價格，再決定要不要繼續看。', 'Start with the price. Decide what to inspect next.', 'Xem giá trước, rồi quyết định muốn tìm hiểu gì tiếp.'], ['選擇之前，先把資訊看清楚。', 'See the information before you choose.', 'Trước khi chọn, hãy xem rõ thông tin.'], ['不藏價格，直接說清楚。', 'No hidden price. Put it on the frame.', 'Đưa giá rõ ràng lên khung hình.']],
    beats: [beat('hook','poster','price','hero',1.15,'pop','cut','開場直接給售價，避免先看完整片才知道。','Lead with the price so viewers do not wait until the end.','使用可以與價格並排的完整商品圖。','Choose a full product image that leaves room for the price.'), beat('proof','detail','feature','detail',1.35,'rise','wipe','補充已確認商品資訊，讓價格有判斷依據。','Add confirmed product information to support a decision.','提供實際細節，不能用文案補出不存在的規格。','Use a real detail instead of inventing a specification.'), beat('choice','split','choose','hero',1.1,'typewriter','cut','把決定留給觀眾，不添加折扣壓力。','Leave the decision with the viewer without inventing a discount or urgency.','回到商品本身，留足閱讀空間。','Return to the product and allow enough space for reading.'), end(.9)],
  },
  {
    id: 'brand-postcard', titleZh: '品牌明信片', titleEn: 'A brand postcard', category: 'story', evidence: 'basic', requiredRoles: [], preferredObjective: 'awareness', soundtrack: 'ambient',
    summaryZh: '以品牌為署名、商品為主體，做一段可辨識的短篇。', summaryEn: 'A short visual note signed by the brand, with the product at its centre.',
    hooks: [['這一張畫面，想留給誰？', 'Who would you send this frame to?', 'Bạn muốn gửi khung hình này cho ai?'], ['從一個畫面，認識一個品牌。', 'Meet a brand through one frame.', 'Làm quen với một thương hiệu qua một khung hình.'], ['為今天，留一張明信片。', 'Keep a postcard from today.', 'Giữ lại một tấm bưu thiếp của hôm nay.']],
    beats: [beat('hook','quote','hook','context',1.35,'fade','fade','用一個開放式問句建立觀看心情。','Set the mood with an open question.','選具有空間感的照片，避免用不存在的品牌歷史。','Choose a sense-of-place image without inventing brand history.'), beat('reveal','poster','brand','hero',1.05,'typewriter','cut','讓品牌名稱成為清楚署名。','Make the brand name a clear signature.','保留可辨識主體與品牌，不加入虛構成立年代。','Keep the product and brand legible without inventing a founding date.'), beat('proof','split','product','hero',1.65,'rise','wipe','以實際商品為短篇落點。','Ground the note in the actual product.','補完整商品照，與開場保持同一光線與色調。','Use a full product image that is coherent with the opening light and colour.'), end(1.05)],
  },
  {
    id: 'photo-remix', titleZh: '影像重混切片', titleEn: 'Photo remix', category: 'story', evidence: 'basic', requiredRoles: [], preferredObjective: 'awareness', soundtrack: 'pulse',
    summaryZh: '用不同圖像尺度和節拍建立變化，文字保持精簡。', summaryEn: 'Use changes of image scale and beat to create variation while keeping copy concise.',
    hooks: [['同一件商品，換幾個角度看看。', 'One product. A few different angles.', 'Một sản phẩm, thử nhìn từ vài góc khác nhau.'], ['讓照片，換一個出場順序。', 'Give the photos a different entrance.', 'Để những tấm ảnh xuất hiện theo một thứ tự khác.'], ['先看畫面，再記住主角。', 'See the frames. Remember the product.', 'Xem những khung hình, ghi nhớ sản phẩm.']],
    beats: [beat('hook','split','hook','hero',.65,'pop','cut','以短句定義這是一組視覺重組。','Establish a visual remix with a short opening.','準備不同角度；只有一張照片時會明確循環裁切。','Prepare different angles; a single photo will be reused rather than faking extra footage.'), beat('proof','split','look','context',.7,'pop','wipe','切換照片與文字比例，形成第一個反差。','Change the balance of photo and type for the first contrast.','使用與主視覺不同景別的照片。','Use a different shot scale from the hero image.'), beat('proof','detail','closer','detail',.85,'rise','cut','用近景改變尺度，而非僅更換顏色。','Change scale with a close view rather than a recolour.','細節圖應仍能辨識商品關係。','Keep the relationship between the detail and product recognisable.'), beat('reveal','hero','product','hero',1.35,'fade','wipe','在快切後給完整商品一個較長停留。','Give the whole product a longer hold after quick cuts.','完整畫面保持主體，不再連續裁切。','Hold the full product without another abrupt crop.'), beat('proof','quote','brand','context',.65,'typewriter','cut','以品牌短停頓改變節奏。','Use a brief brand hold to break the rhythm.','背景可以簡化，確保品牌名稱可讀。','Simplify the background so the brand name can be read.'), end(.8)],
  },
  {
    id: 'decision-checklist', titleZh: '選擇前的資訊清單', titleEn: 'A decision checklist', category: 'education', evidence: 'feature', requiredRoles: [], preferredObjective: 'consideration', soundtrack: 'none',
    summaryZh: '將商品、已確認特色與價格拆成可讀的判斷項目。', summaryEn: 'Separate the product, confirmed detail and price into readable decision points.',
    hooks: [['選擇之前，你想先知道什麼？', 'What would you want to know before choosing?', 'Trước khi chọn, bạn muốn biết điều gì?'], ['先把資訊看清楚，再決定。', 'Understand the information, then decide.', 'Xem rõ thông tin rồi quyết định.'], ['這次，用一張清單認識主角。', 'Meet the product through a short checklist.', 'Lần này, làm quen với sản phẩm qua một danh sách ngắn.']],
    beats: [beat('hook','quote','hook','context',.85,'typewriter','cut','把觀看目標設成資訊判斷。','Set a decision-focused viewing goal.','用簡潔場景開場，避免同時塞入所有資訊。','Start with a simple image rather than every fact at once.'), beat('reveal','steps','product','hero',1.1,'rise','wipe','第一項只確認商品身份。','First identify the product.','商品全貌與名稱需要對得上。','The full image and product name should match.'), beat('proof','steps','feature','detail',1.55,'rise','cut','第二項使用原始核准資訊，不編造優點。','Use the approved information for the second point without inventing a benefit.','補與這項資訊對應的細節照片。','Add a photo that supports this item of information.'), beat('choice','steps','price','hero',1.15,'rise','cut','第三項顯示已核准售價；未有價格依據就提示缺漏。','Show the approved price; flag missing evidence rather than guess.','價格文字保留乾淨背景和讀取時間。','Leave a clean background and enough time to read the price.'), end(.9)],
  },
  {
    id: 'hands-on-guide', titleZh: '兩步實作小教學', titleEn: 'A two-step practical guide', category: 'education', evidence: 'process', requiredRoles: ['process'], preferredObjective: 'consideration', soundtrack: 'none',
    summaryZh: '使用兩筆已核准操作步驟與過程照片，教觀眾做一件事。', summaryEn: 'Use two approved process steps and process photos to teach one concrete task.',
    hooks: [['這件事，從哪一步開始？', 'Where would you start this task?', 'Bạn sẽ bắt đầu việc này từ bước nào?'], ['先看步驟，再跟著操作。', 'See the steps before trying them.', 'Xem các bước trước khi thực hành.'], ['把操作過程，拆開說清楚。', 'Break the process into clear steps.', 'Chia quá trình thao tác thành các bước rõ ràng.']],
    beats: [beat('hook','poster','hook','hero',.75,'typewriter','cut','提出操作目標，不宣稱觀眾已經成功。','Introduce the process without claiming an achieved result.','準備完整商品與操作環境。','Prepare the product and its real working environment.'), beat('process','steps','process-one','process',1.7,'rise','wipe','逐字呈現第一筆核准步驟。','Show the first approved step without changing its meaning.','過程照片需實際對應第一個步驟。','The process image must correspond to the first step.'), beat('process','detail','process-two','process',1.9,'rise','cut','再展示第二個步驟，讓畫面支持操作。','Show the second step with an image that supports the action.','補不同的過程角度，不以商品照假裝已示範操作。','Add another process angle instead of passing a hero photo off as an action demonstration.'), beat('proof','split','product','hero',1.1,'fade','wipe','回到商品身份，不捏造操作成效。','Return to the product without inventing a performance result.','若要展示成果，先補可核實的成果照片與資訊。','Provide verified result photos and information before making outcome claims.'), end(.9)],
  },
  {
    id: 'before-after', titleZh: '有根據的前後對照', titleEn: 'An evidenced before / after', category: 'comparison', evidence: 'before-after', requiredRoles: ['before','after'], preferredObjective: 'consideration', soundtrack: 'ambient',
    summaryZh: '使用標記為前、後的不同原圖和對照資料，不合成不存在的效果。', summaryEn: 'Use separate labelled before and after originals with approved comparison information; never invent a result.',
    hooks: [['把前後放在一起，看看實際差別。', 'Put before and after together. Inspect the difference.', 'Đặt trước và sau cạnh nhau, xem khác biệt thực tế.'], ['先看原始畫面，再看對照。', 'See the originals before the comparison.', 'Xem ảnh gốc trước khi xem đối chiếu.'], ['這次，用證據說明前後。', 'Let the evidence describe before and after.', 'Lần này, để bằng chứng mô tả trước và sau.']],
    beats: [beat('hook','poster','hook','before',.8,'typewriter','cut','先說明這是前後對照，而不是虛構轉變。','Frame the sequence as a comparison rather than an invented transformation.','確認兩張照片是同一個比較情境且有使用權。','Confirm that both images belong to the same comparison context and can be used.'), beat('problem','hero','before','before',1.05,'fade','cut','分開展示原始前圖，保留脈絡。','Show the original before image separately for context.','手動將原圖標記為「前」；不要用 AI 改圖冒充原始結果。','Manually label the original before image; do not pass generated alterations off as evidence.'), beat('reveal','hero','after','after',1.25,'rise','wipe','展示原始後圖，不追加未提供的改善幅度。','Show the original after image without adding an unsupported improvement claim.','以相近角度與光線呈現後圖，讓差異可檢查。','Use a comparable angle and light so the difference can be inspected.'), beat('proof','comparison','comparison','before',1.65,'fade','cut','並排兩張照片，引用已核准對照說明。','Place the two originals side by side and cite the approved comparison description.','保留原始影像，不使用不對等裁切誇大差異。','Keep both originals and avoid unequal crops that exaggerate a difference.'), end(.9)],
  },
  {
    id: 'side-by-side', titleZh: '雙主角並排選擇', titleEn: 'A side-by-side choice', category: 'comparison', evidence: 'comparison', requiredRoles: ['hero','alternative'], preferredObjective: 'action', soundtrack: 'none',
    summaryZh: '讓兩個已提供對象同框，以核准資料說明，不自動判定誰比較好。', summaryEn: 'Show two provided subjects together and use approved information without declaring an unsupported winner.',
    hooks: [['放在一起，你會先看哪裡？', 'Side by side, where would you look first?', 'Đặt cạnh nhau, bạn sẽ nhìn vào đâu trước?'], ['選擇之前，先並排看看。', 'Compare them side by side before choosing.', 'Trước khi chọn, hãy xem chúng cạnh nhau.'], ['把兩個選項，放進同一個畫面。', 'Put both options into the same frame.', 'Đặt hai lựa chọn vào cùng một khung hình.']],
    beats: [beat('hook','comparison','hook','hero',1,'pop','cut','先建立兩個對象，而非預設勝負。','Establish two subjects without presuming a winner.','手動標記主商品與比較對象；應有相近的呈現尺度。','Manually tag the main subject and alternative and present them at comparable scales.'), beat('reveal','split','product','hero',1.1,'rise','wipe','確認本專案商品身份。','Identify the project product.','使用可核實的主商品照片與名稱。','Use an identifiable image and the verified main product name.'), beat('proof','comparison','comparison','alternative',1.65,'fade','cut','只展示原始比較資訊，不臆測其他商品規格。','Use only the approved comparison information without guessing the alternative’s specifications.','照片需對應已核准的比較對象，不能以任意照片代表競品。','The alternative photo must match the approved comparison subject; do not use an arbitrary photo as a competitor.'), beat('choice','quote','choose','hero',1.05,'typewriter','fade','留一拍讓觀眾做自己的判斷。','Allow a beat for the viewer’s own decision.','保持中立，不加入第一名、最有效等未核准標語。','Keep the comparison neutral without unsupported winner or effectiveness claims.'), end(.9)],
  },
  {
    id: 'one-photo-story', titleZh: '一張照片的短篇', titleEn: 'A one-photo short', category: 'story', evidence: 'basic', requiredRoles: [], preferredObjective: 'awareness', soundtrack: 'ambient',
    summaryZh: '只有一張圖也能以提問、局部和完整揭示安排敘事，明確使用同一原圖。', summaryEn: 'Build a question, close view and reveal from one original photo without pretending to have extra footage.',
    hooks: [['一張照片，能說清楚什麼？', 'What can one photo make clear?', 'Một tấm ảnh có thể nói rõ điều gì?'], ['只留一張圖，你會留下哪個畫面？', 'If you kept one image, what would it show?', 'Nếu chỉ giữ một tấm ảnh, bạn muốn giữ khung hình nào?'], ['讓同一張圖，慢慢展開。', 'Let one image unfold.', 'Để một tấm ảnh dần mở ra câu chuyện.']],
    beats: [beat('hook','hero','hook','hero',1.15,'typewriter','fade','先定義單張影像的觀看問題。','Set a viewing question for the single original.','選解析度足夠的原圖；此格式會重用它。','Choose a sufficiently detailed original; this format deliberately reuses it.'), beat('proof','detail','closer','hero',1.6,'fade','wipe','以局部觀看形成第二個節點。','Use a closer view as the second story beat.','預留裁切空間，不以放大假裝拍攝新素材。','Allow room for cropping without pretending a crop is new footage.'), beat('reveal','hero','product','hero',1.9,'rise','fade','最後回到完整照片並確認商品。','Return to the complete original and identify the product.','讓完整畫面停留，保留商品原貌。','Hold the full composition and preserve the product’s appearance.'), end(.85)],
  },
];

/** Product patterns, not a promise of machine-generated footage or verified audience performance. */
export const CREATOR_FORMATS: readonly CreatorFormat[] = definitions.map(({ hooks: _hooks, beats: _beats, soundtrack: _soundtrack, ...metadata }) => metadata);
const unique = <T,>(values: T[]) => [...new Set(values)];
const identityRefs = (sources: Source[], value: string) => value.trim() ? sources.filter(source => source.value.includes(value.trim())).sort((a,b)=>Number(b.value.trim()===value.trim())-Number(a.value.trim()===value.trim())).slice(0,4).map(source => source.id) : [];
const labelled = (sources: Source[], expression: RegExp) => sources.filter(source => expression.test(source.label));
const usableText = (source: Source) => source.value.trim().length > 0 && source.value.trim().length <= 76;
const roleTitles: Record<StoryRole,[string,string]> = { hook:['開場問題','Opening hook'],problem:['前圖脈絡','Before context'],reveal:['主角揭曉','Product reveal'],proof:['核准資訊','Confirmed information'],process:['操作步驟','Process step'],choice:['判斷與選擇','Decision'],cta:['下一步','Next step'] };

function approvedContext(project: Project) {
  const sources = project.facts.filter(source => source.approved && source.source.trim() && source.value.trim()).map(({id,value,label}) => ({id,value,label}));
  const guidance = project.wiki.filter(source => source.approved && source.source.trim() && source.content.trim()).map(source => source.id);
  const productRefs = identityRefs(sources,project.product), brandRefs = identityRefs(sources,project.brand);
  const priceRefs = sources.filter(source => labelled([source],/價格|售價|定價|\bprice\b/i).length && [...source.value.matchAll(/(?:NT\$|NTD|TWD|新臺幣|新台幣)\s*([\d,]+(?:\.\d+)?)|([\d,]+(?:\.\d+)?)\s*(?:元|塊)/gi)].some(match=>Number((match[1]||match[2]).replaceAll(',',''))===project.price)).map(source=>source.id);
  const features = labelled(sources,/特色|特點|商品資訊|產品資訊|材質|成分|風味|\b(feature|material|ingredient|flavou?r|product information)/i).filter(usableText);
  const process = [...new Map(labelled(sources,/步驟|操作|製作過程|使用方法|\b(step|process|procedure|instruction)/i).filter(usableText).map(source=>[source.value.trim(),source])).values()];
  const comparison = labelled(sources,/前後|對照|比較|\b(comparison|before.?after|versus)/i).filter(usableText);
  const context = labelled(sources,/使用情境|使用場合|用途|情境|\b(use case|context|occasion)/i).filter(usableText);
  const baseRefs=unique([...productRefs,...brandRefs,...guidance]).slice(0,12);
  return {sources,guidance,productRefs,brandRefs,priceRefs,features,process,comparison,context,baseRefs};
}

function photoPool(project: Project): Asset[] {
  const authored=project.assets.filter(asset=>!asset.src.startsWith('/assets/demo/'));
  const source=authored.length?authored:project.assets;
  const byId=new Map(source.map(asset=>[asset.id,asset]));
  return unique([...project.scenes.map(scene=>scene.assetId).filter(id=>byId.has(id)),...source.map(asset=>asset.id)]).map(id=>byId.get(id)!);
}

function cloneCreatorProject(project: Project): Project {
  // Large base64 image strings are immutable. Copy their asset records without
  // serialising the image bytes twelve times while building twelve proposals.
  const clone:Project=structuredClone({...project,assets:[] as Asset[]});
  clone.assets=project.assets.map(asset=>({...asset}));
  return clone;
}

/** Whole-frame allocation keeps rhythm differences without cumulative MP4/SRT drift. */
function allocateFrames(totalFrames: number, weights: number[]): number[] {
  const frames=weights.map(()=>24);let remaining=totalFrames-frames.length*24;
  while(remaining>0){
    const available=weights.map((weight,index)=>({weight,index})).filter(({index})=>frames[index]<480);
    if(!available.length)throw new RangeError('The requested duration exceeds the scene capacity.');
    const sum=available.reduce((total,row)=>total+row.weight,0);
    const shares=available.map(row=>({...row,share:remaining*row.weight/sum}));
    let assigned=0;
    for(const row of shares){const amount=Math.min(480-frames[row.index],Math.floor(row.share));frames[row.index]+=amount;assigned+=amount;}
    remaining-=assigned;
    for(const row of shares.sort((a,b)=>(b.share%1)-(a.share%1)||a.index-b.index)){if(!remaining)break;if(frames[row.index]<480){frames[row.index]++;remaining--;assigned++;}}
    if(!assigned)throw new RangeError('Cannot allocate the requested scene duration.');
  }
  return frames;
}

function fittedBeats(definition: FormatDefinition, totalFrames: number): Beat[] {
  const beats=[...definition.beats];
  while(beats.length*24>totalFrames&&beats.length>2){
    const optional=beats.findIndex((row,index)=>index>0&&index<beats.length-1&&row.role==='proof');
    beats.splice(optional>0?optional:beats.length-2,1);
  }
  while(beats.length*480<totalFrames){
    const source=beats.find(row=>row.role==='proof')||beats.find(row=>row.role==='reveal')||beats[0];
    beats.splice(beats.length-1,0,{...source,weight:source.weight*.85,intentZh:'保留較長時長所需的補充觀看段，不新增事實。',intentEn:'Add an inspection hold for the requested length without adding a new claim.'});
  }
  return beats;
}

function missingInputs(project: Project, definition: FormatDefinition, pool: Asset[], ctx: ReturnType<typeof approvedContext>): CreatorMissing[] {
  const missing:CreatorMissing[]=[];
  const need=(condition:boolean,role:string,zh:string,en:string)=>{if(!condition)missing.push({role,messageZh:zh,messageEn:en});};
  need(pool.length>0,'photo','先加入自己的照片，或明確使用內建示範素材。','Add your own photos or deliberately use the bundled demonstration assets.');
  need(ctx.productRefs.length>0,'product-fact','核准一筆包含目前商品名稱且有來源的事實。','Approve a sourced fact containing this project’s product name.');
  need(ctx.brandRefs.length>0,'brand-fact','核准一筆包含目前品牌名稱且有來源的事實。','Approve a sourced fact containing this project’s brand name.');
  need(project.product.trim().length>0&&project.product.trim().length<=65,'product-name','商品顯示名稱需要 1–65 字，避免短片字幕被截斷。','Use a product display name of 1–65 characters for readable captions.');
  for(const role of definition.requiredRoles)need(pool.some(asset=>asset.role===role),role,`請將一張原始照片標記為「${({hero:'商品全貌',detail:'細節',context:'情境',process:'過程',before:'前',after:'後',alternative:'比較對象'})[role]}」。`,`Tag an original photo as “${role}”.`);
  if(definition.evidence==='feature')need(ctx.features.length>0,'feature-fact','加入一筆簡短、已核准且有來源的商品特色。','Add one concise, approved and sourced product feature.');
  if(definition.evidence==='price'||definition.id==='decision-checklist')need(ctx.priceRefs.length>0,'price-fact','以有來源的核准事實確認目前售價；不會猜測價格或優惠。','Confirm the current price in an approved sourced fact. A price or promotion will not be guessed.');
  if(definition.evidence==='process')need(unique(ctx.process.map(row=>row.value.trim())).length>=2,'process-facts','需要至少兩筆不同的核准步驟資料，才能製作兩步教學。','Provide at least two distinct approved process steps for the two-step guide.');
  if(definition.evidence==='process')need(new Set(pool.filter(asset=>asset.role==='process').map(asset=>asset.src)).size>=2,'process-photos','兩步教學需要兩張不同的過程照片，分別對應兩個步驟。','The two-step guide needs two distinct process photos, one for each step.');
  if(definition.evidence==='before-after'||definition.evidence==='comparison')need(ctx.comparison.length>0,'comparison-fact','加入一筆已核准的對照說明，避免只靠兩張圖宣稱效果或優劣。','Add an approved comparison description instead of inferring a result or winner from photos alone.');
  if(definition.evidence==='before-after'){
    const before=pool.find(asset=>asset.role==='before'),after=pool.find(asset=>asset.role==='after');
    need(!before||!after||(before.id!==after.id&&before.src!==after.src),'comparison-originals','前、後必須是不同的原始照片，不能重複同一張圖。','Before and after must be separate originals, not duplicate copies of the same photo.');
  }
  if(definition.evidence==='comparison'){
    const hero=pool.find(asset=>asset.role==='hero'),alternative=pool.find(asset=>asset.role==='alternative');
    need(!hero||!alternative||(hero.id!==alternative.id&&hero.src!==alternative.src),'comparison-originals','主商品與比較對象需要不同的原始照片。','The main subject and alternative need different original photos.');
  }
  return missing;
}

/** Produces explicit, editable proposals. This deterministic planner never calls a model. */
export function buildCreatorConcepts(project: Project, options: {objective:CreatorObjective;platform:CreatorPlatform}): CreatorConcept[] {
  if(!['awareness','consideration','action'].includes(options.objective)||!['reels','shorts','feed'].includes(options.platform))throw new RangeError('Unknown creator objective or platform.');
  if(!Number.isFinite(project.brief.duration)||project.brief.duration<5||project.brief.duration>120)throw new RangeError('Creator films must be between 5 and 120 seconds.');
  const totalFrames=Math.round(project.brief.duration*24),pool=photoPool(project),ctx=approvedContext(project);
  const product=ctx.productRefs.length&&project.product.trim().length<=65?project.product.trim():'這件商品';
  const brand=ctx.brandRefs.length?project.brand:'品牌';
  const hooks=(definition:FormatDefinition):Hook[]=>definition.hooks.map(([zh,en,vi],index)=>({id:`${definition.id}-hook-${index+1}`,zh,en,vi}));
  const citation=(...ids:string[][])=>unique(ids.flat()).slice(0,20);
  const exact=(source:Source|undefined,zh:string,vi:string):{zh:string;vi:string;refs:string[]}=>source?{zh:source.value.trim(),vi:source.value.trim()==='青檸與氣泡的清爽風味'?'Vị chanh và bọt khí tươi mát':`Dữ kiện gốc: ${source.value.trim()}`,refs:citation([source.id],ctx.productRefs,ctx.guidance)}:{zh,vi,refs:ctx.baseRefs};
  const price=ctx.priceRefs.length?`${product} · NT$${project.price}`:product;
  const closings: Record<string,Record<CreatorObjective,[string,string]>> = {
    'question-reveal': {awareness:['你先注意到哪個細節？','Bạn đã chú ý chi tiết nào trước?'],consideration:['回看開場線索，再看完整商品','Xem lại gợi ý mở đầu rồi nhìn toàn bộ sản phẩm'],action:[`從這個細節，查看${product}的資訊`,`Từ chi tiết này, xem thông tin của ${product}`]},
    'bold-hook': {awareness:[`先記住${product}這個名字`,`Trước hết, ghi nhớ tên ${product}`],consideration:['把剛才的資訊再看一遍','Xem lại những thông tin vừa xuất hiện'],action:[`帶著剛才的重點，了解${product}`,`Tìm hiểu ${product} với những điểm vừa xem`]},
    'detail-study': {awareness:['收藏這些細節，留著慢慢看','Lưu những chi tiết này để ngắm kỹ hơn'],consideration:['把細節留下，慢慢比較','Giữ lại các chi tiết để từ từ đối chiếu'],action:[`對照這些細節，查看${product}的資訊`,`Đối chiếu các chi tiết rồi xem thông tin của ${product}`]},
    'everyday-pov': {awareness:['你會把它放進哪個日常片刻？','Bạn sẽ đặt sản phẩm vào khoảnh khắc thường ngày nào?'],consideration:['想像自己的情境，再看是否合適','Hình dung hoàn cảnh của bạn rồi cân nhắc sự phù hợp'],action:['先想清楚使用情境，再看商品資訊','Xác định hoàn cảnh sử dụng rồi xem thông tin sản phẩm']},
    'price-first': {awareness:[`記下售價，再認識${product}`,`Ghi nhận giá rồi tìm hiểu ${product}`],consideration:['把售價與資訊放在一起，再決定','Cân nhắc giá cùng thông tin rồi quyết định'],action:[`查看${product}的已提供資訊`,`Xem những thông tin đã cung cấp về ${product}`]},
    'brand-postcard': {awareness:[`讓${brand}，成為這張畫面的署名`,`Để ${brand} ký tên cho khung hình này`],consideration:[`回看${brand}與商品的這組畫面`,`Xem lại những khung hình về ${brand} và sản phẩm`],action:[`從${brand}的商品資訊，繼續了解`,`Tiếp tục tìm hiểu từ thông tin sản phẩm của ${brand}`]},
    'photo-remix': {awareness:['哪個角度，讓你想再看一次？','Góc nhìn nào khiến bạn muốn xem lại?'],consideration:['停在想看的角度，再看清楚','Dừng ở góc bạn muốn xem rồi nhìn kỹ hơn'],action:['選一個想了解的角度，再看商品資訊','Chọn góc muốn tìm hiểu rồi xem thông tin sản phẩm']},
    'decision-checklist': {awareness:['選擇前，你還想補上哪項資訊？','Trước khi chọn, bạn còn muốn bổ sung thông tin nào?'],consideration:['帶著這份資訊清單，再做選擇','Mang theo danh sách thông tin này khi lựa chọn'],action:['核對清單與自己的需求，再決定','Đối chiếu danh sách với nhu cầu của bạn rồi quyết định']},
    'hands-on-guide': {awareness:['收藏兩個步驟，需要時再核對','Lưu hai bước để đối chiếu khi cần'],consideration:['先核對步驟，再準備操作','Đối chiếu các bước rồi chuẩn bị thao tác'],action:['核對兩步資料，再開始操作','Kiểm tra dữ kiện của hai bước rồi bắt đầu thao tác']},
    'before-after': {awareness:['回看兩張原圖，找出實際差別','Xem lại hai ảnh gốc để tìm khác biệt thực tế'],consideration:['把原圖與對照說明，一起看完','Xem cả ảnh gốc và mô tả đối chiếu'],action:['先核對對照依據，再做判斷','Kiểm tra căn cứ đối chiếu rồi đưa ra nhận định']},
    'side-by-side': {awareness:['兩個畫面，你會先看哪一邊？','Giữa hai khung hình, bạn sẽ nhìn bên nào trước?'],consideration:['用同一組對照資訊，分別看兩邊','Dùng cùng thông tin đối chiếu để xem cả hai bên'],action:['對照自己的需求，再選擇','Đối chiếu với nhu cầu của bạn rồi lựa chọn']},
    'one-photo-story': {awareness:['回到第一眼，再看一次這張原圖','Trở về cái nhìn đầu tiên, xem lại ảnh gốc này'],consideration:['回到完整原圖，重新看一次細節','Trở lại ảnh gốc đầy đủ để nhìn lại các chi tiết'],action:['從這張原圖，繼續查看商品資訊','Từ ảnh gốc này, tiếp tục xem thông tin sản phẩm']},
  };
  const caption=(kind:CaptionKind,hook:Hook,formatId:string)=>{
    switch(kind){
      case 'hook':return {zh:hook.zh,vi:hook.vi,refs:ctx.baseRefs};
      case 'product':return {zh:product,vi:product,refs:citation(ctx.productRefs,ctx.guidance)};
      case 'brand':return {zh:brand,vi:brand,refs:citation(ctx.brandRefs,ctx.guidance)};
      case 'feature':return exact(ctx.features[0],'把細節，看清楚','Ngắm kỹ các chi tiết');
      case 'feature-two':return exact(ctx.features[1]||ctx.features[0],'再換一個角度看看','Thử nhìn từ một góc khác');
      case 'context':return exact(ctx.context[0],'你會把它放進哪個片刻？','Bạn sẽ đặt sản phẩm vào khoảnh khắc nào?');
      case 'price':return {zh:price,vi:price,refs:citation(ctx.priceRefs,ctx.productRefs,ctx.guidance)};
      case 'process-one':return exact(ctx.process[0],'第一個步驟：待補核准資料','Bước thứ nhất: cần bổ sung dữ kiện đã duyệt');
      case 'process-two':return exact(ctx.process[1],'第二個步驟：待補核准資料','Bước thứ hai: cần bổ sung dữ kiện đã duyệt');
      case 'comparison':return exact(ctx.comparison[0],'對照說明：待補核准資料','Mô tả đối chiếu: cần bổ sung dữ kiện đã duyệt');
      case 'before':return {zh:'前 · 原始照片',vi:'Trước · Ảnh gốc',refs:citation(ctx.comparison.map(row=>row.id),ctx.baseRefs)};
      case 'after':return {zh:'後 · 原始照片',vi:'Sau · Ảnh gốc',refs:citation(ctx.comparison.map(row=>row.id),ctx.baseRefs)};
      case 'closer':return {zh:'靠近一點，再看一眼',vi:'Lại gần hơn, nhìn thêm một lần',refs:ctx.baseRefs};
      case 'look':return {zh:'換一個角度，看見主角',vi:'Đổi góc nhìn, ngắm nhân vật chính',refs:ctx.baseRefs};
      case 'pause':return {zh:'讓畫面，留一拍',vi:'Để khung hình dừng lại một nhịp',refs:ctx.baseRefs};
      case 'choose':return {zh:'看清楚，再決定',vi:'Xem rõ rồi quyết định',refs:ctx.baseRefs};
      case 'cta':{const [zh,vi]=closings[formatId][options.objective];const evidence=formatId==='hands-on-guide'?ctx.process.slice(0,2).map(row=>row.id):['before-after','side-by-side'].includes(formatId)?ctx.comparison.map(row=>row.id):['price-first','decision-checklist'].includes(formatId)?ctx.priceRefs:[];return {zh,vi,refs:citation(evidence,ctx.productRefs,ctx.brandRefs,ctx.guidance)};}
    }
  };
  return definitions.map(definition=>{
    const beatRows=fittedBeats(definition,totalFrames),frames=allocateFrames(totalFrames,beatRows.map(row=>row.weight)),hookOptions=hooks(definition),staged=cloneCreatorProject(project),missing=missingInputs(project,definition,pool,ctx);
    const roleUse=new Map<PhotoRole,number>();
    const roleAsset=(role:PhotoRole,index:number)=>{
      const candidates=pool.filter(asset=>asset.role===role);
      const used=roleUse.get(role)||0;roleUse.set(role,used+1);
      return candidates.length?candidates[used%candidates.length]:pool[index%Math.max(1,pool.length)];
    };
    const single=definition.id==='one-photo-story'?roleAsset('hero',0):undefined;
    const scenes:Scene[]=beatRows.map((row,index)=>{
      const text=caption(row.caption,hookOptions[0],definition.id);
      if(definition.id==='price-first'&&index===0){text.zh=`${hookOptions[0].zh}\n${text.zh}`;text.vi=`${hookOptions[0].vi}\n${text.vi}`;}
      const asset=definition.id==='one-photo-story'?single:roleAsset(row.photo,index);
      let secondary:Asset|undefined;
      if(row.layout==='comparison')secondary=definition.id==='before-after'?pool.find(item=>item.role==='after'):definition.id==='side-by-side'?pool.find(item=>item.role===(asset?.role==='alternative'?'hero':'alternative')):pool.find(item=>item.id!==asset?.id);
      if(row.layout==='split')secondary=pool.find(item=>item.id!==asset?.id&&item.src!==asset?.src);
      const motion:NonNullable<Scene['motion']>={preset:row.layout==='detail'?'push-in':index%2?'pan-left':'pull-out',intensity:definition.soundtrack==='pulse'?.7:.3,fade:false};
      return {id:`creator-${definition.id}-${String(index+1).padStart(2,'0')}`,assetId:asset?.id||'',title:`${String(index+1).padStart(2,'0')} · ${roleTitles[row.role][0]}`,lineZh:text.zh,lineVi:text.vi,duration:frames[index]/24,sourceIds:[...text.refs],
        motion,design:{layout:row.layout,animation:row.animation,transition:row.transition,role:row.role,...(secondary&&secondary.id!==asset?.id?{secondaryAssetId:secondary.id}:{})}};
    });
    staged.scenes=scenes;staged.activeStrategyId=`creator:${definition.id}`;
    staged.creator={formatId:definition.id,hookId:hookOptions[0].id,objective:options.objective,platform:options.platform};
    staged.brief={...staged.brief,aspect:options.platform==='feed'?'1:1':'9:16',duration:totalFrames/24};
    staged.style={...staged.style,soundtrack:definition.soundtrack};
    // No placeholder is silently called an export-ready concept.
    if(scenes.some(scene=>!scene.sourceIds.length))missing.push({role:'source',messageZh:'目前沒有可供這組場景引用的核准來源。',messageEn:'There are no approved sources for this sequence.'});
    if(scenes.some(scene=>[...`${scene.lineZh}\n${scene.lineVi}`.matchAll(/(?:NT\$|NTD|TWD|新臺幣|新台幣)\s*([\d,]+(?:\.\d+)?)|([\d,]+(?:\.\d+)?)\s*(?:元|塊)/gi)].some(match=>Number((match[1]||match[2]).replaceAll(',',''))!==project.price)))missing.push({role:'price-consistency',messageZh:'原始文字含有與目前商品售價不同的金額，請先核對資料。',messageEn:'The original text contains an amount that differs from the current product price. Reconcile the facts first.'});
    if(scenes.some(scene=>scene.lineZh.length>100||scene.lineVi.length>180))missing.push({role:'caption-length',messageZh:'原始資料太長，請縮短核准的顯示文字再套用。',messageEn:'The original text is too long. Shorten the approved display copy before applying.'});
    return {id:definition.id,titleZh:definition.titleZh,titleEn:definition.titleEn,summaryZh:definition.summaryZh,summaryEn:definition.summaryEn,hookOptions,ready:missing.length===0,missing,storyboard:beatRows.map(({role,intentZh,intentEn,shootZh,shootEn})=>({role,intentZh,intentEn,shootZh,shootEn})),project:staged,engine:'local-creator-planner' as const};
  }).sort((a,b)=>Number(b.ready)-Number(a.ready)||Number(definitions.find(row=>row.id===b.id)?.preferredObjective===options.objective)-Number(definitions.find(row=>row.id===a.id)?.preferredObjective===options.objective));
}

/** Change only the authored hook, retaining the concept's complete independent draft. */
export function chooseCreatorHook(concept: CreatorConcept, hookId: string): CreatorConcept {
  const hook=concept.hookOptions.find(option=>option.id===hookId);
  if(!hook)throw new RangeError('The selected hook does not belong to this concept.');
  const next={...structuredClone({...concept,project:null}),project:cloneCreatorProject(concept.project)};
  const first=next.project.scenes[0];
  // Price-first keeps the approved numeric price as its opening; the selected
  // verbal hook is a separate second line, not a replacement for that fact.
  if(concept.id==='price-first'){
    const price=first.lineZh.split('\n').at(-1)||first.lineZh;
    first.lineZh=`${hook.zh}\n${price}`;
    first.lineVi=`${hook.vi}\n${price}`;
  }else{first.lineZh=hook.zh;first.lineVi=hook.vi;}
  if(next.project.creator)next.project.creator.hookId=hookId;
  next.missing=next.missing.filter(item=>item.role!=='caption-length');
  if(next.project.scenes.some(scene=>scene.lineZh.length>100||scene.lineVi.length>180))next.missing.push({role:'caption-length',messageZh:'這個開場與原始名稱太長，請縮短顯示文字再套用。',messageEn:'This hook and the original name are too long together. Shorten the display copy before applying.'});
  next.ready=next.missing.length===0;
  return next;
}

/** A reviewable post draft plus its production references, never a fake testimonial. */
export function creatorPublishText(concept: CreatorConcept): string {
  if(!concept.ready)throw new RangeError('Complete the missing inputs before creating a publish draft.');
  const project=concept.project;
  const refs=unique(project.scenes.flatMap(scene=>scene.sourceIds));
  const sources=[...project.facts.filter(row=>row.approved&&row.source.trim()).map(row=>({id:row.id,label:row.label,source:row.source})),...project.wiki.filter(row=>row.approved&&row.source.trim()).map(row=>({id:row.id,label:row.title,source:row.source}))].filter(row=>refs.includes(row.id));
  const zh=unique(project.scenes.map(scene=>scene.lineZh.trim()).filter(Boolean));
  const vi=unique(project.scenes.map(scene=>scene.lineVi.trim()).filter(Boolean));
  return `${project.brand} · ${project.product}\n${concept.titleZh} / ${concept.titleEn}\n\n【繁體中文貼文草稿】\n${zh.join('\n')}\n\n【Bản nháp nội dung tiếng Việt】\n${vi.join('\n')}\n\n【製作依據 / Production references — not part of the post】\n${sources.map(row=>`[${row.id}] ${row.label} — ${row.source}`).join('\n')}\n\n這是可編輯的內容草稿；尚未發布，也未驗證受眾成效。\nEditable draft; not published and no audience-performance claim is made.\n`;
}
