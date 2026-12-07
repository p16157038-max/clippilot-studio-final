import type { ChatMessage, Project, Scene, Strategy } from '../types';
import { tText, type UiLocale } from './locale';

export function createDemoProject(): Project {
  return {
    schemaVersion: 2, id: 'clippilot-qingqing', title: '把清爽，留給這一刻', brand: '晴青飲所', product: '青檸氣泡飲', price: 60,
    brief: { audience: '喜歡清爽飲品的年輕上班族', goal: '新品介紹，讓觀眾記住商品與價格', tone: '清新、精緻、有留白', language: 'both', duration: 20, aspect: '9:16' },
    facts: [
      { id: 'F01', label: '品牌名稱', value: '晴青飲所', source: '內建虛構品牌示範資料', approved: true },
      { id: 'F02', label: '商品名稱', value: '青檸氣泡飲', source: '內建虛構品牌示範資料', approved: true },
      { id: 'F03', label: '商品價格', value: 'NT$60', source: '內建虛構品牌示範資料', approved: true },
      { id: 'F04', label: '已提供的商品資訊', value: '青檸與氣泡的清爽風味', source: '內建虛構品牌示範資料', approved: true },
    ],
    wiki: [
      { id: 'W01', title: '品牌語氣', content: '清新、精緻、日常。用簡短句子描述感受，避免誇大的健康功效與未提供的促銷。', source: '內建虛構品牌示範設定', approved: true },
      { id: 'W02', title: '創作與事實的界線', content: '商品名稱與價格必須引用已核准資料。可以創作情境與感受，不得自行加入原料產地、熱量、折扣、營業時間或健康功效。', source: '示範專案內容規範', approved: true },
    ],
    assets: [
      { id: 'A01', name: '商品主視覺', src: '/assets/demo/01-product.png', origin: 'AI 生成的虛構商品示範圖' },
      { id: 'A02', name: '青檸與風味', src: '/assets/demo/02-lime.png', origin: 'AI 生成的虛構商品示範圖' },
      { id: 'A03', name: '氣泡細節', src: '/assets/demo/03-detail.png', origin: 'AI 生成的虛構商品示範圖' },
      { id: 'A04', name: '日常情境', src: '/assets/demo/04-lifestyle.png', origin: 'AI 生成的虛構商品示範圖' },
      { id: 'A05', name: '品牌收尾', src: '/assets/demo/05-brand.png', origin: 'AI 生成的虛構商品示範圖' },
    ], scenes: [], activeStrategyId: 'introduction', style: { theme: 'atelier', characterInVideo: false, treatment: 'cinematic' },
  };
}

const durationSplit = (total: number, length: number) => {
  const each = Math.floor(total * 10 / length) / 10;
  return Array.from({ length }, (_, i) => i === length - 1 ? Math.round((total - each * (length - 1)) * 10) / 10 : each);
};

export function makeStrategies(project: Project): Strategy[] {
  const p = project.product, brand = project.brand, price = `NT$${project.price}`;
  // Once authored photos exist, staged directions must not bring sample photos back.
  // Current custom assignments express the user's order; unused uploads follow them.
  const customAssets = project.assets.filter(asset => !/^\/assets\/demo\//.test(asset.src));
  const customById = new Map(customAssets.map(asset => [asset.id, asset]));
  const assetPool = customAssets.length
    ? [...new Set([...project.scenes.map(scene => scene.assetId).filter(id => customById.has(id)), ...customAssets.map(asset => asset.id)])].map(id => customById.get(id)!)
    : project.assets;
  const facts = project.facts.filter(f => f.approved && f.source.trim());
  const productRefs = facts.filter(f => f.value.includes(p) || /商品名稱|產品名稱|\bproduct name\b/i.test(f.label)).map(f => f.id);
  const brandRefs = facts.filter(f => f.value.includes(brand) || /品牌名稱|\bbrand name\b/i.test(f.label)).map(f => f.id);
  const priceRefs = facts.filter(f => /價格|售價|定價|\bprice\b/i.test(f.label) && Number(f.value.replace(/[^\d.]/g, '')) === project.price).map(f => f.id);
  const feature = facts.find(f => ![...productRefs, ...brandRefs, ...priceRefs].includes(f.id) && /資訊|特色|風味|特點|材質|成分|\b(information|features?|flavou?r|material|ingredients?)\b/i.test(f.label));
  const guidanceRefs = project.wiki.filter(w => w.approved && w.source.trim()).slice(0, 1).map(w => w.id);
  const factualProduct = productRefs.length ? p : '今天的主角';
  const factualBrand = brandRefs.length ? brand : '你的品牌';
  const hasPrice = productRefs.length > 0 && priceRefs.length > 0;
  const isSampleFeature = feature?.value === '青檸與氣泡的清爽風味';
  const featureText = isSampleFeature ? feature.value : `${factualProduct}，細節值得慢慢看`;
  const featureVi = isSampleFeature ? 'Vị chanh và bọt khí tươi mát' : `${factualProduct} · Những chi tiết đáng để ngắm nhìn`;
  const productAndPrice = hasPrice ? `${factualProduct}・${price}` : factualProduct;
  const refs = (roles: string[]) => [...new Set(roles.flatMap(role => role === 'product' ? productRefs : role === 'brand' ? brandRefs : role === 'price' ? priceRefs : role === 'feature' && feature ? [feature.id] : guidanceRefs))];
  const definitions = [
    { id: 'introduction', title: '新品，留下第一印象', hook: `讓${factualProduct}成為今天的小期待。`, description: '先建立商品印象，再交代特色與價格，適合新品曝光。', angle: '商品介紹', rows: [
      ['序幕', '把喜歡，留給這一刻', 'Dành khoảnh khắc này cho điều bạn yêu thích', 0, ['guidance']],
      ['商品登場', factualProduct, factualProduct, 0, ['product']],
      ['特色特寫', featureText, featureVi, 1, isSampleFeature ? ['feature'] : ['product', 'guidance']],
      ['商品資訊', productAndPrice, productAndPrice, 2, ['product', ...(hasPrice ? ['price'] : [])]],
      ['品牌記憶', `${factualBrand}，日常的小期待`, `${factualBrand} · Một niềm vui nhỏ mỗi ngày`, 4, ['brand', 'guidance']],
    ] },
    { id: 'sensory', title: '用細節，說一個故事', hook: '放慢一點，發現日常裡的細節。', description: '以細節特寫打開畫面，接續生活情境，讓商品有感官記憶。', angle: '感官敘事', rows: [
      ['感官開場', '放慢一點，看見喜歡的細節', 'Chậm lại một chút, ngắm những chi tiết bạn yêu thích', 2, ['guidance']],
      ['特色線索', featureText, featureVi, 1, isSampleFeature ? ['feature'] : ['product', 'guidance']],
      ['生活片刻', '把忙碌暫停，留一刻給自己', 'Tạm dừng bận rộn, dành một phút cho mình', 3, ['guidance']],
      ['揭示主角', productAndPrice, productAndPrice, 0, ['product', ...(hasPrice ? ['price'] : [])]],
      ['品牌留白', `${factualBrand}，日常也值得細細品味`, `${factualBrand} · Thưởng thức những điều thường ngày`, 4, ['brand', 'guidance']],
    ] },
    { id: 'choice', title: '一句話，幫觀眾做選擇', hook: hasPrice ? `${factualProduct}，${price}。今天的小期待。` : `${factualProduct}，今天的小期待。`, description: '第一幕直接提供商品資訊，再補上特色與情境，適合快速選購。', angle: '價格與選擇', rows: [
      ['直接給選擇', productAndPrice, productAndPrice, 0, ['product', ...(hasPrice ? ['price'] : [])]],
      ['選擇理由', featureText, featureVi, 1, isSampleFeature ? ['feature'] : ['product', 'guidance']],
      ['適合的片刻', '讓今天，多一個小小期待', 'Thêm một niềm vui nhỏ cho hôm nay', 3, ['guidance']],
      ['再次記住', productAndPrice, productAndPrice, 2, ['product', ...(hasPrice ? ['price'] : [])]],
      ['品牌收束', `在${factualBrand}，找到你的日常片刻`, `Tìm khoảnh khắc thường ngày tại ${factualBrand}`, 4, ['brand', 'guidance']],
    ] },
  ];
  return definitions.map(def => ({ ...def, scenes: def.rows.map((row, i) => ({
    id: `scene-${i + 1}`, title: row[0] as string, lineZh: row[1] as string, lineVi: row[2] as string,
    assetId: assetPool[customAssets.length ? (row[3] as number) % assetPool.length : Math.min(row[3] as number, assetPool.length - 1)]?.id || '',
    sourceIds: refs(row[4] as string[]), duration: durationSplit(project.brief.duration, def.rows.length)[i],
  })) }));
}

export function retrieveSources(project: Project, query: string): { id: string; title: string; content: string; source: string }[] {
  const terms = query.toLowerCase().split(/[\s，。！？、；:：]+/).filter(Boolean);
  const rows = [
    ...project.facts.filter(f => f.approved).map(f => ({ id: f.id, title: f.label, content: f.value, source: f.source })),
    ...project.wiki.filter(w => w.approved).map(w => ({ id: w.id, title: w.title, content: w.content, source: w.source })),
  ];
  const score = (text: string) => terms.reduce((s, term) => s + (text.toLowerCase().includes(term) ? term.length : 0) + Array.from(term).filter(c => /[\u3400-\u9fff]/.test(c) && text.includes(c)).length * .25, 0);
  if (!query.trim()) return rows.slice(0, 5);
  return rows.map(r => ({ ...r, score: score(`${r.title} ${r.content}`) })).filter(r => r.score > 0).sort((a, b) => b.score - a.score).slice(0, 5);
}

/** Localize only unchanged built-in presentation metadata, never authored copy. */
export function localizeStrategy(strategy: Strategy, locale: UiLocale): Strategy {
  if (locale !== 'en') return { ...strategy };
  const known: Record<string, Record<string, string>> = {
    title: { '新品，留下第一印象': 'A new product, a lasting first impression', '用細節，說一個故事': 'Tell a story through the details', '一句話，幫觀眾做選擇': 'One clear line to help viewers choose' },
    angle: { '商品介紹': 'Product introduction', '感官敘事': 'Sensory storytelling', '價格與選擇': 'Price and choice' },
    description: { '先建立商品印象，再交代特色與價格，適合新品曝光。': 'Introduce the product first, then its features and price. Suited to new product launches.', '以細節特寫打開畫面，接續生活情境，讓商品有感官記憶。': 'Open with close-up details, then everyday moments to create a sensory memory of the product.', '第一幕直接提供商品資訊，再補上特色與情境，適合快速選購。': 'Lead with product information, then features and context. Suited to quick purchase decisions.' },
  };
  if (!['introduction', 'sensory', 'choice'].includes(strategy.id)) return { ...strategy };
  const hook = strategy.hook === '放慢一點，發現日常裡的細節。' ? 'Slow down. Discover the details in everyday life.' : strategy.hook.replace(/^讓(.+)成為今天的小期待。$/, 'A little anticipation for today, with $1.').replace(/^(.+)，今天的小期待。$/, '$1. A little anticipation for today.').replace(/^(.+)，(NT\$[\d.,]+)。今天的小期待。$/, '$1, $2. A little anticipation for today.');
  return { ...strategy, title: known.title[strategy.title] || strategy.title, angle: known.angle[strategy.angle] || strategy.angle, description: known.description[strategy.description] || strategy.description, hook };
}

export function demoReply(project: Project, message: string, scene: Scene, locale: UiLocale = 'zh-TW'): Omit<ChatMessage, 'id' | 'role'> {
  const citations = retrieveSources(project, message);
  if (/改|修改|修|rewrite|revise|shorten|edit this scene|sửa/i.test(message)) {
    const productRefs = project.facts.filter(f => f.approved && f.value.includes(project.product)).map(f => f.id);
    const priceRefs = project.facts.filter(f => f.approved && /價格|售價|定價|\bprice\b/i.test(f.label) && Number(f.value.replace(/[^\d.]/g, '')) === project.price).map(f => f.id);
    const withPrice = scene.lineZh.includes('NT$') && priceRefs.length > 0;
    const revised = { ...scene, lineZh: `${project.product}，留一刻給喜歡的日常${withPrice ? `・NT$${project.price}` : ''}`, lineVi: `${project.product} · Một khoảnh khắc cho ngày thường${withPrice ? ` · NT$${project.price}` : ''}`, sourceIds: [...new Set([...productRefs, ...(withPrice ? priceRefs : []), ...project.wiki.filter(w => w.approved).slice(0, 1).map(w => w.id)])] };
    return { text: tText(locale, '我整理了一個更簡潔的本幕版本，保留商品名稱與已核准資料。你可以先看提案，再決定是否套用；其他分鏡會保留。', 'I prepared a shorter version of this scene, preserving the product name and approved facts. Review the suggestion before applying it. Your other scenes will be preserved.'), citations: revised.sourceIds, scene: revised, engine: 'demo' };
  }
  if (/方向|差異|策略|三個|strateg|compare|difference|three/i.test(message)) return { text: tText(locale, '「新品」先介紹商品，再呈現特色與價格；「感官」從細節進入生活情境，較晚揭示商品；「選擇」第一幕就提供商品與價格。三個方向共用已核准資料，但敘事順序與開場目的不同。情境創作會連結品牌語氣規範，與商品事實分開。', '“Introduction” presents the product before its features and price. “Sensory” starts with details and everyday moments, revealing the product later. “Choice” leads with the product and price. All three use the same approved facts with different openings and scene order. Creative settings cite the brand tone guidelines and remain distinct from product facts.'), citations: project.wiki.filter(w => w.approved).slice(0, 2).map(w => w.id), engine: 'demo' };
  if (/檢查|注意|資料|來源|價格|功效|check|facts?|sources?|price|claims?/i.test(message)) return { text: tText(locale, `目前可使用的品牌資料有 ${project.facts.filter(f => f.approved).length} 筆；商品價格設定為 NT$${project.price}。價格、商品資訊與來源需一致。未提供的折扣、產地與健康功效應先補充來源，再放入腳本。你也可以在「品牌 Wiki」停用尚未確認的資料。`, `There are ${project.facts.filter(f => f.approved).length} approved product facts. The project price is NT$${project.price}. Prices and product details must agree with their sources. Add supporting sources before including discounts, origins or health claims. You can also disable unconfirmed entries in Brand Wiki.`), citations: citations.map(s => s.id), engine: 'demo' };
  return { text: tText(locale, `這是依專案資料運作的示範導演。你可以請我比較三個方向、整理已核准資料，或輸入「幫我修改這一幕」取得可套用的提案。目前選取「${scene.title}」，我會保留其他分鏡。${citations.length ? '' : '這個問題沒有找到相關的已核准來源。'}連接本機模型服務後，可以使用自由對話與模型改稿。`, `This is a demo director using your project data. Ask me to compare the three strategies, review approved facts, or “rewrite this scene” for a suggestion you can apply. “${scene.title}” is selected; your other scenes will be preserved. ${citations.length ? '' : 'No related approved source was found for this question. '}Connect the local model service for open-ended conversation and AI revisions.`), citations: [], engine: 'demo' };
}

export function starterProject(): Project { const p = createDemoProject(); p.scenes = makeStrategies(p)[0].scenes; return p; }

export function formatTime(seconds: number) { return `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`; }

export function projectDiff(a: Project, b: Project, locale: UiLocale = 'zh-TW'): string[] {
  const changes: string[] = [];
  const t = (zh: string, en: string) => tText(locale, zh, en);
  if (a.title !== b.title) changes.push(t(`專案名稱：${a.title} ／ ${b.title}`, `Project title: ${a.title} / ${b.title}`));
  if (a.brand !== b.brand || a.product !== b.product || a.price !== b.price) changes.push(t('品牌、商品或價格有所調整', 'Brand, product or price changed'));
  if (a.brief.aspect !== b.brief.aspect) changes.push(t(`畫面比例：${a.brief.aspect} ／ ${b.brief.aspect}`, `Aspect ratio: ${a.brief.aspect} / ${b.brief.aspect}`));
  if (a.style.theme !== b.style.theme) changes.push(t('視覺主題不同', 'Visual theme changed'));
  if (a.style.treatment !== b.style.treatment) changes.push(t('影片編排風格不同', 'Film visual treatment changed'));
  if(a.style.soundtrack!==b.style.soundtrack)changes.push(t('影片配樂不同','Film soundtrack changed'));
  if(JSON.stringify(a.creator)!==JSON.stringify(b.creator))changes.push(t('內容格式、開場或目標不同','Content format, hook or objective changed'));
  if (a.style.characterInVideo !== b.style.characterInVideo) changes.push(t('角色是否出鏡的設定不同', 'Character visibility in the film changed'));
  if (a.brief.audience !== b.brief.audience) changes.push(t('目標觀眾不同', 'Target audience changed'));
  if (a.brief.goal !== b.brief.goal) changes.push(t('影片目標不同', 'Film goal changed'));
  if (a.brief.tone !== b.brief.tone) changes.push(t('品牌語氣不同', 'Brand tone changed'));
  if (a.brief.language !== b.brief.language) changes.push(t('字幕語言不同', 'Subtitle language changed'));
  if (a.brief.duration !== b.brief.duration) changes.push(t(`企劃目標時長：${a.brief.duration} ／ ${b.brief.duration} 秒`, `Target duration: ${a.brief.duration} / ${b.brief.duration} seconds`));
  if (a.activeStrategyId !== b.activeStrategyId) changes.push(t('採用的敘事方向不同', 'Selected narrative strategy changed'));
  if (a.scenes.map(s => s.id).join('|') !== b.scenes.map(s => s.id).join('|')) changes.push(t('分鏡順序或分鏡組成不同', 'Scene order or composition changed'));
  if (a.scenes.length !== b.scenes.length) changes.push(t(`分鏡數：${a.scenes.length} ／ ${b.scenes.length}`, `Scene count: ${a.scenes.length} / ${b.scenes.length}`));
  for (const s of a.scenes) { const other = b.scenes.find(row => row.id === s.id); if (other && JSON.stringify(s) !== JSON.stringify(other)) changes.push(t(`「${s.title}」的文案、圖片、鏡頭運動、時長或來源不同`, `Copy, image, camera motion, duration or sources changed for “${s.title}”`)); }
  if (JSON.stringify(a.facts) !== JSON.stringify(b.facts) || JSON.stringify(a.wiki) !== JSON.stringify(b.wiki)) changes.push(t('品牌知識或來源有所調整', 'Brand knowledge or sources changed'));
  if (JSON.stringify(a.assets) !== JSON.stringify(b.assets)) changes.push(t('影像素材不同', 'Image assets changed'));
  if (JSON.stringify(a.shoot) !== JSON.stringify(b.shoot)) changes.push(t('拍攝清單、完成進度或拍攝筆記不同', 'Shot list, completion progress or shoot notes changed'));
  return changes;
}
