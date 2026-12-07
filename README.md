# ClipPilot Studio

### 有來源的商品短影音創作工作室

ClipPilot 協助小型店家從商品事實和自有照片，完成可修改、可檢查及可交付的品牌短影音。製作工作台依目前專案指出下一步、素材缺口及待覆核事項；品牌起點讓下一支影片沿用語氣而不沿用舊商品價格。導演會議室與創意實驗室提供有依據的提案及 A/B 比較，最終輸出影片、字幕、專案與製作手冊。HW12 原創攝影機「小映」以即時三維演出回應工作，使用者仍掌握內容、修改及交付。

**期末專案 · 成功大學 P16157038 系統碩一 陳世豐**

## v12：商品內容企劃與可比較成片

[直接開啟 Creator 工作區](https://p16157038-max.github.io/clippilot-studio-final/?view=creator)。從目標、核准資料與自有照片，選擇十二種不同內容結構，查看三種 hook、拍攝缺口及逐幕目的，再輸出 2–3 個方案的影片、字幕、可回編專案、紀錄、拍攝計畫與貼文草稿。八種逐幕版型、四種文字動畫及三種進場可繼續修改；Ambient／Pulse 配樂成功編碼後實際進入 MP4。

[三案實際影片](docs/evidence/creator-campaign-v12/different-content-cuts.mp4) · [內容設計與限制](docs/creator-product-v12.md)。本機規則企劃不是未經證實的模型生成；對照與教學有明確素材門檻。353 項檢查達成，原生 H.264/AAC 及 ZIP 已驗證；瀏覽器互動與 AAC 輸出仍待實測。

GitHub Pages 是同一儲存庫的現行示範入口。原 Sites 網址仍保留舊版，因現有連線沒有編輯權限而未更新。兩個網站的瀏覽器本機資料彼此獨立；需移轉既有作品時，先由舊版下載 JSON，再於新版開啟。

## 成果入口

- [公開工作室：直接體驗](https://p16157038-max.github.io/clippilot-studio-final/) — 不需登入；可編輯、保存與輸出影片。
- [分鏡工作區：素材、畫面與時間軸](https://p16157038-max.github.io/clippilot-studio-final/?view=studio) — 同畫面選圖、改稿、調整運鏡、時間定位及交付。
- [製作工作台：找到下一步](https://p16157038-max.github.io/clippilot-studio-final/?view=production) — 查看來源、照片、字幕及交付檢查，直接前往要處理的場景。
- [導演會議室：閱讀、比較與決定](https://p16157038-max.github.io/clippilot-studio-final/?view=director) — 檢視具體依據，再試用敘事提案。
- [創意實驗室：比較鏡頭與節奏](https://p16157038-max.github.io/clippilot-studio-final/?view=lab) — 直接進入同一專案的 A/B 工作區。
- [PIP 互動演出室：直接體驗角色](https://p16157038-max.github.io/clippilot-studio-final/?view=pip) — 指向走位、輕碰回應、可中止連續演出與角色短片。
- [GitHub 原始碼](https://github.com/p16157038-max/clippilot-studio-final) · [自動檢查](https://github.com/p16157038-max/clippilot-studio-final/actions)
- [繁體中文成果報告](docs/report-zh.md) · [越文對照](docs/report-vi.md) · [產品調研與設計決策](docs/product-benchmark.md) · [驗收證據](docs/acceptance.md)

目前角色與介面以本版操作證據為準；[先前首頁紀錄](docs/evidence/01-studio-home.jpg)保留為歷史版本，畫面中的人類角色已由 HW12 小映取代。

## v11：同一組照片，實際不同的影片編排

分鏡預覽旁選 **影片風格 / Choose film style**，先用同一幕照片及字幕比較 **Cinematic／Editorial／Kinetic**；舊專案可繼續選 Classic。更換編排不重寫文案、時長或來源。上傳多張照片後，選 **使用自己的照片排列分鏡 / Arrange my photos across scenes**，先備份，再按順序安排到整片；新方向不再自動帶回示範圖。

[觀看三種同輸入成片](docs/evidence/film-treatments-v11/same-input-comparison.mp4) · [固定畫格比較](docs/evidence/film-treatments-v11/same-input-comparison.jpg) · [設計及驗證界線](docs/creative-variation-v11.md)。三支原生 MP4 實際完整解碼；288 項自動檢查通過。最終手機及新風格瀏覽器輸出操作因瀏覽器存取中止而未完成，詳見[本輪核對](docs/evidence/film-treatments-v11/verification.json)。這仍是照片動態圖像，沒有生成新的實景影片或音軌。

## 快速體驗

頁面右上方可選擇 **繁體中文 / English**。介面語言會保留於此瀏覽器，涵蓋工作區、拍攝指引、Wiki、版本、交付與對話提示。切換介面不會改寫商品事實、圖片、分鏡或字幕；影片的繁中／越文字幕選項另於創作簡報設定。品牌內容依原作者語言保留。

1. 建立自己的商品影片，設定用途、比例、目標時長、品牌及商品資料；也可先使用虛構飲品示範。
2. 到「製作工作台」閱讀目前狀態及下一個動作。缺照片時前往對應場景或拍攝教練；缺核准資料時前往品牌 Wiki，避免在工具間猜測。
3. 在 Wiki 確認商品事實與品牌語氣，產生及選擇敘事方向，再編輯各幕圖片、字幕、來源與秒數。
4. 在「導演會議室」檢視具體依據、比較故事順序；需要細調時到「創意實驗室」比較運鏡及節奏。提案明確採用前先保存原稿。
5. 回製作台查看逐幕照片聯絡表及輸出檢查，播放覆核字幕、裁切與內容。人工確認綁定目前內容，修改後重新覆核；可下載含畫面、文字及來源的離線製作手冊。
6. 開啟「PIP 互動演出室」，用游標、拖曳、位置按鈕或方向鍵指引小映；試用輕碰、擊掌、三場有限演出、暫停與復位。角色工作室提供七種姿態、四十二段演出及透明圖集；演出室另可製作同模型的 720×720 MP4 短片。商品影片的角色出鏡另行選擇。
7. 輸出同版 MP4、SRT、完整專案 JSON 和 SHA-256 輸出紀錄，或製作直式、方形與橫式內容套組。
8. 在首頁保存品牌起點，下一件商品可沿用品牌名稱、語氣、受眾及視覺主題；新商品的價格、事實、照片與分鏡獨立建立。

內建圖片是預先生成的 AI 概念圖，品牌與售價是虛構示範資料。系統不會把圖片內容當成已確認的商品配方。

## 已實作的功能

| 工作 | 功能 |
| --- | --- |
| 工作室首頁 | 原創導演、可建立自己的商品專案、最近八個本機專案與實際可編輯的敘事方向 |
| 製作工作台 | 根據真實專案狀態的下一步、逐幕素材聯絡表、缺漏與重複照片提示、硬性錯誤及建議分列、綁定內容的人工覆核、可下載離線製作手冊 |
| 品牌起點 | 在此瀏覽器保存並重用品牌、語氣、受眾與主題；排除舊商品價格、照片、事實與場景，降低跨活動資料混用 |
| 品牌知識 | 可編輯事實與 Wiki、來源 ID、核准狀態、詞彙檢索與引用 |
| 敘事設計 | 商品介紹、感官敘事、價格與選擇三種方向；實際模型有批次生成、檢查及必要修正的呼叫上限 |
| 分鏡工作區 | 圖片上傳、鏡頭排序、新增／刪除、繁中與越文字幕、秒數、比例、視覺主題 |
| 創意實驗室 | 獨立草稿、逐幕或整片運鏡方案、強度與淡入淡出、節拍量化時長、同步 A/B、備份後明確套用；保留原始事實、照片、字幕與來源 |
| 導演會議室 | 讀取當前字幕密度、同圖連用、商品／售價出場與節奏；三種保留原寫內容的故事視角、故事順序圖、A/B 試映及明確套用；只允許順序、運鏡與時長變更，過期提案不覆寫新稿 |
| 小映互動與對話 | HW12 身份的關節三維角色；七種工作姿態與四十二段情境演出，擴充聆聽、擊掌、構圖、比較、記錄及完整轉身等動作；操作事件觸發、有界排程及平順收尾；專案對話、單幕建議和選用瀏覽器朗讀 |
| 版本管理 | IndexedDB 自動儲存、命名快照、差異對照、完整還原與還原前備份 |
| 現場拍攝 | 依目前分鏡提供構圖、光線與安全區建議；逐鏡上傳照片、選用相機取景、完成狀態、現場筆記與離線拍攝手冊 |
| 內容套組 | 保留原稿來源，改編直式完整故事、方形商品重點與橫式品牌故事；實際三版影片、字幕、貼文、JSON 與雜湊 ZIP |
| 交付 | 瀏覽器與本機 FFmpeg MP4 採用專案運鏡、淡入淡出及選用小映 48 格動畫；同快照 SRT、JSON 和檔案雜湊紀錄。即時角色演出與影片圖格合成各自保留驗證範圍 |

**模型狀態會明確顯示。** 未設定模型金鑰時，使用可檢查的本機示範規則，不會宣稱呼叫了 AI。設定本機模型服務後，才啟用實際模型對話與有上限的 Reflection。檢索目前採詞彙比對，並非向量嵌入。來源標記與規則檢查不能取代人工語義查核。

## 本輪改進的依據

本輪比較六項官方產品文件，將可採用的工作原則轉為 ClipPilot 的功能：Descript 的目標導向編輯對應清楚的下一步；Canva 與 LTX 的資產重用對應品牌起點及固定角色身份；Adobe Express 的交付前準備對應製作台、覆核和手冊；Rive 的輸入與狀態轉換對應可中止的角色回應。HeyGen 的即時角色與成片用途分流，則提醒介面明確區分三維演出、朗讀與模型對話。完整來源及適用界線見[產品調研](docs/product-benchmark.md)。這些服務未被描述為已接入的供應商，亦沒有複製其商標、角色或介面。

## 本機執行

需求：Node.js 20.19+、Python 3.11+。建議使用近期 Chrome 或 Edge 以支援瀏覽器 MP4 編碼。

```powershell
npm ci
npm run dev
```

開啟終端顯示的本機網址，即可使用示範模式、編輯與瀏覽器輸出。

要啟用本機模型及 FFmpeg 備援，另開終端：

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend/requirements.txt
python backend/run.py
```

複製 `.env.example` 為 `.env`，在本機設定自己的供應商金鑰、相容 API 網址與模型名稱後重新啟動服務。`.env` 已排除於 Git。不要把金鑰貼到專案、網頁、對話或報告。完整 API 說明見 [backend/README.md](backend/README.md)。

## 檢查與建置

```powershell
node tools/test-core.mjs
node tools/test-editor-transport.mjs
node tools/test-camera.mjs
node tools/test-campaign.mjs
node tools/test-versions.mjs
node tools/test-motion.mjs
node tools/test-i18n.mjs
node tools/test-director-review.mjs
node tools/test-avatar-rig.mjs
node tools/test-avatar-events.mjs
node tools/test-avatar-dynamics.mjs
node tools/test-production.mjs
node tools/test-brand-starters.mjs
python -m pytest tests/test_backend.py
npm run build
```

v10 完整重跑為 **245 項通過**：前端十三組 186 項、後端 59 項，零失敗、後端零略過；TypeScript 與正式建置通過。從空白新商品實際上傳五張 AI 概念測試圖，逐幕指定、設定運鏡及開啟小映後，下載 **720×720、24fps、480 格、20 秒** MP4／SRT／JSON／紀錄；全片解碼、四檔雜湊、快照及圖片原始位元組核對通過。見 [v10 檔案核對](docs/evidence/workspace-v10/file-verification.json)、[實際操作](docs/evidence/workspace-v10/browser-checks.json)、[自動檢查](docs/evidence/workspace-v10/test-summary.json)及[工作流程調研](docs/workflow-benchmark-v10.md)。

v9 的 **235 項通過**保留為前版基準：前端十二組 176 項、後端 59 項，零失敗與後端零跳過；TypeScript 和正式建置通過。PIP 新演出短片由實際操作介面下載，**720×720、24fps、420 格、17.5 秒**，完整解碼且各段角色區域逐格相異。見 [v9 核對](docs/evidence/pip-live-v9/file-verification.json)、[操作紀錄](docs/evidence/pip-live-v9/browser-checks.json)及[檢查彙總](docs/evidence/pip-live-v9/test-summary.json)。

v8 的 224 項結果保留為歷史基準。實際操作下載的轉身圖集有 88 個相異圖格，其影片已完整解碼；品牌隔離與五張內嵌圖片手冊也已核對。見[本輪結果](docs/evidence/product-v8/test-summary.json)與[驗收狀態](docs/acceptance.md)。發布 CI 依同一 commit 另核對。

前版 v7 的 **193 項**保留為歷史基準，對應 [v7 CI](https://github.com/p16157038-max/clippilot-studio-final/actions/runs/47529089323)，不重複累計。模型編排使用受控替身，不代表已連線真實供應商。

歷史版本的瀏覽器按鈕已完成一組 20 秒影片及三版套組。四支影片皆已完整解碼，MP4／SRT／JSON 雜湊與交付紀錄一致；三版套組為 720×1280／20 秒、720×720／10 秒及 1280×720／20 秒。詳見 [單版成片驗證](docs/evidence/browser-export-check.json) 與 [整組成片驗證](docs/evidence/campaign-browser-check.json)。相機生命週期以受控替身驗證，尚未啟用實體裝置測試。

前版另有 **720×1280、24fps、575 影格、23.9583 秒**的實驗室成片，MP4／SRT／JSON 與快照 hash 相符且完整解碼；見 [成片歷史紀錄](docs/evidence/creative-lab-export-check.json)。該片使用銀髮人類原型，僅證明當時的運鏡、節拍與匯出流程，不能證明本次小映造型或新角色動畫已進入影片。

## 小映身份與本次角色修正

HW12 已提交的「ClipPilot 映像小隊」角色是**無性別攝影機小映**：暖象牙白圓角長方形機身、正中央唯一一枚大香檳金鏡頭、頭頂兩個小圓角凸起、短小深藍手腳，以及霧青綠三角領巾。當時的正式作品採水粉厚塗與紙張顆粒；人類／動漫初稿被明確退回修正。先前網站的銀髮人類 PIP 不是此角色的延續，本次予以校正。

期末專案依互動需求，以 Three.js 程式建立同一身份的三維模型：象牙白圓角陶瓷機身、單一暗色玻璃鏡頭與金色對焦環／七片光圈、雙取景器拱、深藍關節手腳、霧青綠領巾，以及導演板和筆。Group 關節控制七種工作姿態；四十二段一次性演出另安排預備、動作與收尾，步行包含身體位移及交替抬腳。聆聽、比較、構圖、記錄、邀請及擊掌提供不同的互動語彙，動作暫時接管關節後再交還當前姿態，避免多種舉手角度相加。

工作區以本機事件連結角色與操作：選取問題可轉向／指引，準備提案時呈現，開始合成時打板，成功完成才確認或慶祝，錯誤則提醒。排程限制待播數、合併重複及過期事件，重要提醒可平順取代目前動作；不阻擋主要編輯。不可見、分頁隱藏或非使用中停止演出，減少動態偏好保留靜態姿態。使用者可在角色工作室手動試看動作。這是**保留 HW12 身份、改變媒材及互動方式的延伸**，沒有將原本水粉作品描述成已製作 3D，也未以動作表示模型已理解照片或使用者情緒。

48 格、24fps、兩秒的透明圖集由同一模型實際渲染並透過介面下載；其尺寸、透明通道、格數及逐格可見內容已記錄於[角色資產核對](docs/evidence/hw12-character-assets.json)。即時三維畫面、事件操作與 MP4 合成分開驗收；渲染更新不等於已量測固定幀率，影片角落圖集亦不等於即時三維場景完整輸出。

[小映走入片段](docs/evidence/hw12-acting/walk-enter.mp4)由實際角色工作室控制項製作並下載：71 個相異 RGBA 圖格、192×256、24fps、2.9583 秒；預覽影片完整解碼 71 影格、exit code 0，PNG／JSON／MP4 雜湊見[片段驗證](docs/evidence/hw12-acting/verification.json)。這是實際動作交付證據，取樣時長包含收尾，不表示裝置固定以 24fps 顯示即時三維。

## 專案結構

```text
src/                   React 工作區、來源檢索、版本管理、瀏覽器 MP4 編碼
backend/               FastAPI、相容模型介面、Reflection、原生 FFmpeg 輸出
public/assets/         保留原圖、原創角色、字型及授權
tests/                 後端驗證與實際編碼測試
tools/                 可重現檢查與打包工具
docs/                  需求、架構、課程整合、報告與實際證據
AGENTS.md              後續擴充與品質規則
```

## 課程整合與證據

本專案將 HW6 角色對話、HW7 來源檢索、HW8 Reflection、HW9 AGENTS.md、HW10 Wiki 與檢查流程，以及 HW12 一致角色風格轉化為可操作功能。對應方式、實作範圍和證據請見 [課程整合](docs/course-integration.md)、[驗證計畫](docs/evaluation-plan.md) 與 [素材來源](docs/asset-provenance.md)。

## 目前界線

- 公開靜態版提供本機示範引擎及瀏覽器輸出；含金鑰的模型服務在本機執行，不會部署到靜態網站。
- 瀏覽器編碼視硬體及 WebCodecs 支援而定；不支援時需啟動本機後端。影片目前無音軌；節拍設定只改時長，瀏覽器朗讀只供介面說明，不會寫入 MP4。
- 小映的身份依 HW12 原作核對，三維互動屬期末的新媒材延伸；新角色須單獨驗證，不由舊銀髮角色的圖集或影片推論通過。圖像 API 尚未整合到執行時。
- 情境導演與創意實驗室依現有文字、標記及時間軸調整呈現，沒有辨識照片內容、生成新商品事實、評估觀看者反應或提供流量分數。閱讀密度與敘事順序是可試用的參考，不是美感或商業效果判定。
- 自動測試與開發者操作驗證不等於目標使用者研究。尚未完成五人使用者研究，亦未取得正式期末評分結果。
- 製作台的進度與覆核依目前資料計算，不是作品美感、觀看量或銷售分數。品牌起點與覆核保存在目前瀏覽器；正式多人商用仍需帳戶、資料隔離、用量及營運驗證。

## AI 協作與授權

ChatGPT／Codex 協助需求分析、程式、文件、測試及原創視覺資產。所有結果仍須由作者檢查與選擇。程式碼採 MIT 授權；隨附字型依各自 SIL Open Font License 使用，詳見 `public/assets/fonts/`。圖片的生成來源及使用界線另載於素材文件。

## v9：從選播動作到可指引的角色

獨立演出室將使用者輸入與角色全身連動：目標位置經阻尼轉為腳步與身體位移，依移動距離安排左右支撐／擺動腳；停止後步幅收回，領巾與導演板保留短暫延遲。輕碰以有界回彈回應。這是程式化的動態層，不是完整物理模擬或動作捕捉。新增十四段走位、側讓、恢復平衡、輕躍、雙手歡迎、心意與靈感等演出，共四十二段；保留預備、動作、收尾的結構。

三場排練可隨時停止；指向操作接回控制，暫停凍結畫面，復位清除速度。演出室讀取目前作品缺圖狀況，引導回拍攝或故事比較。方形演出短片從同一模型與控制器編排生成，與錄製使用者操作、商品影片的角落圖集及瀏覽器朗讀分開。實際 [17.5 秒影片](docs/evidence/pip-live-v9/PIP-Living-Atelier.mp4)可供檢視。未以編碼 fps 宣稱裝置即時效能，亦未以動作數量宣稱優於其他作品。

## v10：把編輯工作放回畫面中心

本輪以 Adobe Express、Canva、Descript 及 CapCut 的官方影片操作文件，比較素材、預覽、屬性、時間軸與交付的對應關係。這是公開文件研究，沒有登入競品或試用付費工具；[來源與決策表](docs/workflow-benchmark-v10.md)將競品觀察、ClipPilot 的設計推論及已驗證範圍分列。

分鏡工作區改為左素材、中預覽、右調整、下時間軸；品牌簡報及故事方向由明確面板開啟。素材可依檔名及使用狀態搜尋，顯示使用幕數與來源；支援點選和指標拖曳套用。時間定位不自動播放，暫停保留目前鏡頭；移幕、複製及刪幕後重新對齊選取和時間。放大控制開啟真正的可播放畫布，匯出後可先播放這次產生的 MP4，再下載同版四檔。這些改動改善操作連續性，沒有新增生成影片模型、音軌或雲端帳戶。
