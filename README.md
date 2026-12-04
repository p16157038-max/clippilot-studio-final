# ClipPilot Studio

### 有來源的商品短影音創作工作室

ClipPilot 將品牌資料、三種敘事方向、拍攝指引、分鏡編輯、可比較的鏡頭與節奏實驗，以及多版影片交付整合在同一份專案。創意實驗室保留原稿，讓使用者先比較運鏡和時長，再決定套用；原創 2D 導演 PIP 小拍提供引導、單幕提案與選用的語音朗讀。商品事實、原始照片、字幕、來源和版本由使用者掌握。

**期末專案 · 成功大學 P16157038 系統碩一 陳世豐**

## 成果入口

- [公開工作室：直接體驗](https://clippilot-studio-p16157038.knobbyharp64.chatgpt.site/) — 不需登入；可編輯、保存與輸出影片。
- [創意實驗室：比較鏡頭與節奏](https://clippilot-studio-p16157038.knobbyharp64.chatgpt.site/?view=lab) — 直接進入同一專案的 A/B 工作區。
- [GitHub 原始碼](https://github.com/p16157038-max/clippilot-studio-final) · [自動檢查](https://github.com/p16157038-max/clippilot-studio-final/actions)
- [繁體中文成果報告](docs/report-zh.md) · [越文對照](docs/report-vi.md) · [驗收證據](docs/acceptance.md)

![ClipPilot Studio 實際首頁：原創導演 PIP 與商品創作入口](docs/evidence/01-studio-home.jpg)

## 快速體驗

頁面右上方可選擇 **繁體中文 / English**。介面語言會保留於此瀏覽器，涵蓋工作區、拍攝指引、Wiki、版本、交付與對話提示。切換介面不會改寫商品事實、圖片、分鏡或字幕；影片的繁中／越文字幕選項另於創作簡報設定。品牌內容依原作者語言保留。

1. 使用內建的虛構飲品專案，或在「品牌 Wiki」提供自己的商品事實與原始圖片。
2. 在企劃中設定目標、語氣、影片比例和字幕語言，產生並選擇一個敘事方向。
3. 編輯各幕文字、圖片、來源與秒數；播放檢查節奏，必要時保存版本。
4. 進入「創意實驗室」，為本幕或整片試用推近、拉遠、平移或定鏡，微調強度與淡入淡出；可依 BPM 與每組四拍／八拍調整時長。這些修改先留在草稿，不新增文案或配樂。
5. 播放同步 A/B 預覽，選擇「只套用本幕」或「套用全部修改」。系統先備份完整原稿，再帶回編輯區；開啟設定中的小拍出鏡選項，可在影片角落加入 2D 角色動畫。
6. 檢查來源與價格後，輸出 MP4、SRT、完整專案 JSON 和 SHA-256 輸出紀錄，或製作直式、方形與橫式內容套組。

內建圖片是預先生成的 AI 概念圖，品牌與售價是虛構示範資料。系統不會把圖片內容當成已確認的商品配方。

## 已實作的功能

| 工作 | 功能 |
| --- | --- |
| 工作室首頁 | 原創導演、可建立自己的商品專案、最近八個本機專案與實際可編輯的敘事方向 |
| 品牌知識 | 可編輯事實與 Wiki、來源 ID、核准狀態、詞彙檢索與引用 |
| 敘事設計 | 商品介紹、感官敘事、價格與選擇三種方向；實際模型有批次生成、檢查及必要修正的呼叫上限 |
| 分鏡工作區 | 圖片上傳、鏡頭排序、新增／刪除、繁中與越文字幕、秒數、比例、視覺主題 |
| 創意實驗室 | 獨立草稿、逐幕或整片運鏡方案、強度與淡入淡出、節拍量化時長、同步 A/B、備份後明確套用；保留原始事實、照片、字幕與來源 |
| 導演助理 | 原創六格 2D 待機／說明動畫、專案知識回覆、單幕提案與手動套用；按下按鈕才以瀏覽器語音朗讀，可隨時停止 |
| 版本管理 | IndexedDB 自動儲存、命名快照、差異對照、完整還原與還原前備份 |
| 現場拍攝 | 依目前分鏡提供構圖、光線與安全區建議；逐鏡上傳照片、選用相機取景、完成狀態、現場筆記與離線拍攝手冊 |
| 內容套組 | 保留原稿來源，改編直式完整故事、方形商品重點與橫式品牌故事；實際三版影片、字幕、貼文、JSON 與雜湊 ZIP |
| 交付 | 瀏覽器與本機 FFmpeg MP4 均採用專案運鏡、淡入淡出及選用的 PIP 角落動畫；同快照 SRT、JSON 和檔案雜湊紀錄 |

**模型狀態會明確顯示。** 未設定模型金鑰時，使用可檢查的本機示範規則，不會宣稱呼叫了 AI。設定本機模型服務後，才啟用實際模型對話與有上限的 Reflection。檢索目前採詞彙比對，並非向量嵌入。來源標記與規則檢查不能取代人工語義查核。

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
node tools/test-camera.mjs
node tools/test-campaign.mjs
node tools/test-versions.mjs
node tools/test-motion.mjs
node tools/test-i18n.mjs
python -m pytest tests/test_backend.py
npm run build
```

目前前端六組檢查共 **89 項**（27 來源與時間軸、4 相機生命週期、18 套組、5 版本隔離、20 介面語言、15 運鏡與節奏）；最新後端整組檢查 **55 項通過、0 跳過**，合計 **144 項**。後端結果包含實際運鏡及動畫 PIP 的 H.264 合成、解碼、字型與來源驗證；舊版 29／31 項後端結果不重複累加。原始紀錄見 [驗收狀態](docs/acceptance.md) 與 [最新後端結果](docs/evidence/motion-backend-tests.json)。模型編排使用受控替身，不代表已連線到真實供應商。

實際瀏覽器按鈕已完成一組 20 秒影片及三版套組。四支影片皆已完整解碼，MP4／SRT／JSON 雜湊與交付紀錄一致；三版套組為 720×1280／20 秒、720×720／10 秒及 1280×720／20 秒。詳見 [單版成片驗證](docs/evidence/browser-export-check.json) 與 [整組成片驗證](docs/evidence/campaign-browser-check.json)。相機生命週期以受控替身驗證，尚未啟用實體裝置測試。

另以實際操作在創意實驗室設定運鏡與節拍、套用後下載影片，得到 **720×1280、24fps、575 影格、23.9583 秒**的成片。各幕運鏡及角色出鏡設定保留，MP4／SRT／JSON 與快照 hash 均相符，完整解碼 exit code 0。見 [創意實驗室成片驗證](docs/evidence/creative-lab-export-check.json) 與 [同版檔案](docs/evidence/creative-lab-film/)。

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
- PIP 使用原創光柵 2D 六格圖集及位置校正資料，支援待機、眨眼和說明姿態；並非 3D、Live2D 或音素同步。圖像 API 尚未整合到執行時，角色及示範照片為開發時生成並保留來源的資產。
- 創意實驗室調整既有畫面的呈現，不生成商品事實或字幕，也不提供爆款分數、流量預測或商業成效保證。
- 自動測試與開發者操作驗證不等於目標使用者研究。尚未完成五人使用者研究，亦未取得正式期末評分結果。

## AI 協作與授權

ChatGPT／Codex 協助需求分析、程式、文件、測試及原創視覺資產。所有結果仍須由作者檢查與選擇。程式碼採 MIT 授權；隨附字型依各自 SIL Open Font License 使用，詳見 `public/assets/fonts/`。圖片的生成來源及使用界線另載於素材文件。
