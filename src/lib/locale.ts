export type UiLocale = 'zh-TW' | 'en';

export const tText = (locale: UiLocale, zh: string, en: string): string => locale === 'en' ? en : zh;

// Translate only application-owned messages. Project text, source records and
// unknown provider/user copy must pass through unchanged.
const messages: Record<string, string> = {
  '分鏡的鏡頭運動格式不正確。': 'The scene camera motion has an invalid format.',
  '專案格式不支援，請匯入 ClipPilot v2 專案。': 'Unsupported project format. Import a ClipPilot v2 project.',
  '請填寫專案名稱、品牌與商品。': 'Enter a project title, brand and product.',
  '商品售價必須是有效的非負金額。': 'The product price must be a valid nonnegative amount.',
  '請保留 1–20 個分鏡。': 'Keep between 1 and 20 scenes.',
  '素材 ID 重複。': 'Asset IDs must be unique.',
  '來源 ID 重複，無法唯一追溯。': 'Source IDs must be unique so each source can be traced.',
  '至少需要一筆已確認且有來源的商品事實。': 'Add at least one approved product fact with a source.',
  '影片總長度最多 120 秒。': 'The film can be at most 120 seconds long.',
  '影片總長度至少 5 秒。': 'The film must be at least 5 seconds long.',
  '影片比例不支援。': 'Unsupported film aspect ratio.',
  '建議在已確認事實中明確登錄售價。': 'Record the price explicitly in the approved facts.',
  '規則檢查無法代替人工查核；輸出前仍須確認品牌、價格、圖片權利與文案。': 'Rule checks do not replace human review. Confirm the brand, price, image rights and copy before export.',
  '圖片來源不支援，請重新上傳原始 PNG、JPG 或 WebP。': 'Unsupported image source. Upload the original PNG, JPG or WebP again.',
  '圖片讀取失敗，請檢查素材。': 'Could not load the image. Check the asset.',
  '讀取原始圖片': 'Loading original images',
  '無法建立影片畫布。': 'Could not create the film canvas.',
  '已取消輸出，專案仍完整保留。': 'Export cancelled. Your project has been preserved.',
  '影片、字幕與專案已從同一版本完成': 'Film, subtitles and project completed from the same snapshot',
  '這個瀏覽器不支援 MP4 編碼。請使用最新版 Chrome／Edge，或啟動本機 ClipPilot 後端再輸出。': 'This browser cannot encode MP4. Use the latest Chrome or Edge, or start the local ClipPilot service to export.',
  '無法啟動後端輸出，請使用 Chrome／Edge 或確認本機服務已啟動。': 'Could not start the export service. Use Chrome or Edge, or check that the local service is running.',
  '已取消等待，專案仍完整保留。': 'Waiting cancelled. Your project has been preserved.',
  '影片輸出狀態讀取失敗。': 'Could not read the film export status.',
  '影片輸出失敗，專案仍完整保留。': 'Film export failed. Your project has been preserved.',
  '本機影片輸出中': 'Exporting with the local service',
  '完成': 'Complete',
  '檔案沒有可辨識的專案內容。': 'The file does not contain a recognizable project.',
  '請選擇 ClipPilot Studio 第 2 版的專案 JSON。': 'Choose a ClipPilot Studio v2 project JSON file.',
  '專案超出支援的分鏡或素材數量。': 'The project exceeds the supported scene or asset limits.',
  '專案的商品欄位格式不正確。': 'The product fields have an invalid format.',
  '創作簡報的格式不正確。': 'The creative brief has an invalid format.',
  '影片風格的格式不正確。': 'The film style has an invalid format.',
  '商品資料格式不正確。': 'The product facts have an invalid format.',
  '品牌規範格式不正確。': 'The brand guidelines have an invalid format.',
  '素材只能是有效的內嵌 PNG、JPG、WebP 或內建示範圖。': 'Assets must be valid embedded PNG, JPG or WebP images, or built-in demo images.',
  '分鏡資料格式不正確。': 'The scene data has an invalid format.',
  '拍攝清單格式不正確。': 'The shot list has an invalid format.',
  '尚無可改編的分鏡。': 'There are no scenes to adapt yet.',
  '請輸入有效的目標秒數。': 'Enter a valid target duration.',
  '無法配置這組分鏡的秒數，請調整目標。': 'Could not allocate this duration across the scenes. Adjust the target.',
  '未設定本機 AI 金鑰。示範引擎仍可使用；設定伺服器環境變數後即可啟用即時 AI。': 'No local AI key is configured. The demo engine remains available; configure the server environment to enable live AI.',
  '未設定本機 AI 金鑰；目前僅能使用清楚標示的示範引擎。': 'No local AI key is configured. Only the clearly labeled demo engine is available.',
  '未設定本機 AI 金鑰。可先使用示範助理，或依設定說明啟用即時 AI。': 'No local AI key is configured. Use the demo assistant or follow the setup instructions to enable live AI.',
  '無法連線至模型服務或等待逾時。專案內容已保留，請稍後重試。': 'The model service could not be reached or timed out. Your project was preserved; try again later.',
  '模型服務回傳格式不符預期。專案內容未變更。': 'The model service returned an unexpected format. Your project has not been changed.',
  '請先加入並確認至少一筆有來源的 Wiki 或商品事實。': 'Add and approve at least one Wiki entry or product fact with a source first.',
};

const sceneMessages: Record<string, string> = {
  ' 的鏡頭運動格式不正確。': ' has invalid camera motion settings.',
  ' 的 ID 空白或重複。': ' has a missing or duplicate ID.',
  ' 缺少可用圖片。': ' needs an available image.',
  ' 秒數須介於 1–20 秒。': ' must last between 1 and 20 seconds.',
  ' 尚未填寫中文字幕。': ' needs a Chinese subtitle.',
  ' 尚未填寫越南文字幕。': ' needs a Vietnamese subtitle.',
  ' 字幕過長，請拆分鏡頭以維持可讀性。': ' has subtitles that are too long. Split the scene to keep them readable.',
  ' 尚未連結已確認來源。': ' needs an approved source.',
  ' 引用了未確認或不存在的來源。': ' cites an unapproved or missing source.',
  ' 的價格尚未獲得該鏡頭來源支持。': ' has a price that is not supported by its cited sources.',
  ' 的外文優惠或功效敘述缺少來源。': ' has an unsupported promotion or benefit claim in another language.',
  ' 沒有標題。': ' has no title.',
  ' 中文字幕偏快，建議延長秒數或精簡。': ' has Chinese subtitles that read too quickly. Extend the duration or shorten the copy.',
};

export function localizeKnownMessage(message: string, locale: UiLocale): string {
  if (locale !== 'en') return message;
  if (messages[message]) return messages[message];
  if (message.includes('\n')) return message.split('\n').map(line => localizeKnownMessage(line, locale)).join('\n');
  if (message.startsWith('貼文文案：')) return `Post caption: ${localizeKnownMessage(message.slice(5), locale)}`;
  const scene = /^分鏡 (\d+)(.*)$/.exec(message);
  if (scene && sceneMessages[scene[2]]) return `Scene ${scene[1]}${sceneMessages[scene[2]]}`;
  let match = /^分鏡 (\d+) 售價 (.+) 與專案售價 (.+) 不一致。$/.exec(message);
  if (match) return `Scene ${match[1]} has price ${match[2]}, which differs from the project price ${match[3]}.`;
  match = /^分鏡 (\d+) 的「(.+)」缺少引用來源，請修改或補充事實。$/.exec(message);
  if (match) return `Scene ${match[1]} has no cited source for “${match[2]}”. Revise it or add supporting facts.`;
  match = /^目前分鏡總長 (.+) 秒，與企劃目標 (.+) 秒不同；輸出以實際分鏡為準。$/.exec(message);
  if (match) return `Scenes currently total ${match[1]} seconds, different from the ${match[2]}-second brief. Export uses the actual scene timing.`;
  match = /^這個版本的秒數須介於 (.+) 與 (.+) 秒。$/.exec(message);
  if (match) return `This version must last between ${match[1]} and ${match[2]} seconds.`;
  if (message.startsWith('製作 ')) return `Rendering ${message.slice(3) === '分鏡' ? 'scene' : message.slice(3)}`;
  match = /^輸出檔 (.+) 讀取失敗。$/.exec(message);
  if (match) return `Could not read export file ${match[1]}.`;
  if (message.startsWith('AI 草稿在最多三次呼叫後仍未通過檢查，未套用至專案：')) return `The AI draft failed validation after at most three calls and was not applied: ${message.split('：').slice(1).join('：')}`;
  if (message.startsWith('AI 修改建議未通過檢查，未套用：')) return `The suggested AI revision failed validation and was not applied: ${message.split('：').slice(1).join('：')}`;
  return message;
}
