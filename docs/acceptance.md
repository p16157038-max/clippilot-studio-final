# 交付驗收狀態

紀錄基準：2026 年 12 月 3–4 日（Asia/Taipei）。本表只將已保存且可定位的證據標成已驗證；程式已存在與端到端已通過分開。後續更新須保留對應版本與原始結果。

## 已保存的結果

| 項目 | 狀態 | 證據與涵蓋範圍 |
| --- | --- | --- |
| 前端匯出領域規則 | 已驗證 27／27 | [core-tests.json](evidence/core-tests.json)：價格、來源、優惠、ID、圖片、時長、SRT、三稿、自訂商品、差異比較與不變性；不是瀏覽器操作測試 |
| 最新後端規則及整合 | 已驗證 55／55，零跳過 | [motion-backend-tests.json](evidence/motion-backend-tests.json)：完整後端套件，含模型編排替身、來源、語言、運鏡契約、字型及實際 H.264 運鏡／PIP 動畫合成；舊 29／31 項結果保留但不重複累計 |
| 內容套組資料與封存 | 已驗證 18／18 | [campaign-tests.json](evidence/campaign-tests.json)：三種改編、原稿與來源保留、親子雜湊及 ZIP 契約；封存測試使用 fixture bytes，實際影片另驗 |
| 相機生命週期 | 已驗證 4／4 | [camera-lifecycle-tests.json](evidence/camera-lifecycle-tests.json)：受控串流替身驗證關閉、權限晚到與重新開啟的資源釋放；未啟用實體相機 |
| 專案版本隔離 | 已驗證 5／5 | [version-isolation-tests.json](evidence/version-isolation-tests.json)：每案獨立版本清單、每案十二版及其他專案歷史保留 |
| 介面語言與資料隔離 | 已驗證 20／20 | [i18n-tests.json](evidence/i18n-tests.json)：繁中／英文、偏好及原寫內容和輸出快照隔離 |
| 運鏡、節拍與圖格 | 已驗證 15／15 | [motion-tests.json](evidence/motion-tests.json)：覆蓋裁切、方向、強度、全畫面淡入淡出、預覽／編碼影格端點、時長量化、舊專案相容與六格動畫選取 |
| 公開網站指定操作 | 已驗證 10／10 | [browser-ui-checks.json](evidence/browser-ui-checks.json)：保存後重載、比較與還原、價格與來源阻擋、自訂商品、單鏡修改及 390px 四畫面；未呼叫真實模型或啟用實體相機 |
| 瀏覽器實際成片 | 已驗證五支 | [browser-export-check.json](evidence/browser-export-check.json)、[campaign-browser-check.json](evidence/campaign-browser-check.json) 與 [creative-lab-export-check.json](evidence/creative-lab-export-check.json)：實際下載、雜湊核對及完整解碼；新增實驗室運鏡、節拍與 PIP 成片為 720×1280、24fps、575 影格／23.9583 秒，原四支歷史結果保留 |
| 代表性原生合成 | 已驗證一組 | [backend-tests.json](evidence/backend-tests.json) 的 nativeDemo：20 秒、720×1280、24fps、480 影格、H.264、無音軌，完整解碼 exit code 0，保存來源／輸出 hash |
| 原創角色與動畫資產 | 靜態及兩組六格圖集已檢視 | [asset-provenance.md](asset-provenance.md)、[character-animation-prompts.md](character-animation-prompts.md)：兩張 1254×1254 透明 2D 圖集、特徵及各格位置校正；不是 3D、Live2D 或音素同步 |
| 創意實驗室及語音操作 | 指定情境已驗證 | [creative-lab-browser-checks.json](evidence/creative-lab-browser-checks.json)：獨立草稿、全片及單幕套用、備份、原寫內容保持、跨分頁保留草稿、隱藏時停止播放、390px 中英介面、朗讀啟動／停止與角色狀態；本紀錄為本機瀏覽器驗證，公開部署另核對 |
| 需求與課堂映射 | 文件已建立 | [requirements.md](requirements.md)、[course-integration.md](course-integration.md)；不推定教師期末評分規準 |

前端六組共八十九項，加最新後端五十五項，合計一百四十四項通過。瀏覽器操作及五支瀏覽器成片另列，不重複計入；舊版後端結果不累加。界面語音由瀏覽器提供，節拍只調整時長，MP4 目前仍無音軌。

## 交付與後續修改的核對標準

以下列出持續適用的核對標準。已完成的指定情境以上表及原始證據為準，不因列入本節而改列為未完成；尚未驗證的裝置、模型或其他情境仍須另外保存結果。

| 優先序 | 項目 | 完成條件 |
| --- | --- | --- |
| P0 | 瀏覽器主要任務 | 企劃→三稿→編輯→保存→比較→還原→匯出完成；保存輸入、結果與完整畫面 |
| P0 | 瀏覽器 MP4 | 從實際按鈕下載同一版 MP4／SRT／JSON／manifest；完整解碼並核對畫面及時碼，不只檔案存在 |
| P0 | API 模式界線 | 無服務／無金鑰明示示範；已設定後的 request/response 格式相容；真實供應商未測不得寫成已測 |
| P0 | 改商品與變更來源 | 示範不沿用錯誤風味；未核准或零命中不引用成事實；價格與來源更新後重新驗證 |
| P0 | 完整比較與還原 | 受眾、目標、語氣、語言、時長、順序、角色出鏡、知識與素材都能偵測或還原；不能錯顯「一致」 |
| P1 | 多輪與單鏡操作 | 最新更正進入下一輪；只套用指定鏡頭；舊建議與新版不符時可辨識或重新檢查 |
| P1 | 角色實際狀態 | 忙碌圖只對應真實生成／對話處理，錯誤不顯示成功；出鏡不遮字幕 |
| P1 | 窄螢幕與鍵盤 | 390px 無整頁橫向溢出，按鈕可到達、焦點可見，對話不擋主要功能 |
| P1 | GitHub 與重現 | 正確儲存庫 URL、乾淨 checkout 可依 README 跑；無金鑰、個人暫存及未說明依賴 |
| P1 | 正式文件一致 | 中越報告、README、畫面、程式模式及最新測試結果相符；以實際 Git commit 及證據為準 |

## 尚無證據的研究與外部條件

- 真實模型供應商的內容品質與可用性，尚不能由替身測試推定。
- 五位目標使用者的時間、修改量、理解與採用意願研究尚未進行；不填虛構數據。
- 未取得完整教師期末題目與評分規準，因此不宣稱已滿足所有正式提交要求或保證分數。

這些界線應在交付說明與報告保留。可完成的技術驗收應先做完；必須依賴真人或外部帳戶的部分，明確列出所需條件與目前狀態。
