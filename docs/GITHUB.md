# GitHub 儲存庫與可重現交付

本專案使用獨立儲存庫，保留完整程式與原始素材。根目錄 README 說明用途、執行方式和限制；`AGENTS.md` 指定後續開發規則；`docs/` 保存需求、課程整合、架構、正式報告與驗證證據。

- 原始碼：[p16157038-max/clippilot-studio-final](https://github.com/p16157038-max/clippilot-studio-final)
- 公開體驗：[ClipPilot Studio](https://clippilot-studio-p16157038.knobbyharp64.chatgpt.site/)
- 遠端檢查：[GitHub Actions](https://github.com/p16157038-max/clippilot-studio-final/actions)

## 審查順序

1. 閱讀 README 的功能、模型狀態與執行方式。
2. 查看 `src/` 的工作區、`backend/` 的實際模型及原生輸出服務。
3. 查看 `docs/evidence/` 的實際測試與操作截圖。
4. 執行 `node tools/test-core.mjs`、`python -m pytest tests/test_backend.py` 及 `npm run build`。
5. 以示範專案完成一次 MP4、字幕、JSON 及雜湊紀錄輸出，再檢查匯入與還原。

## 版本原則

程式版號與專案資料格式分開管理：套件版本從 `1.0.0` 起，專案 JSON 使用 `schemaVersion: 2`。Git 記錄保存程式變動；應用中的版本快照保存每次創作的完整資料。

本機測試成功與 GitHub Actions 成功是兩種證據。只有遠端工作流程實際執行成功後，才可宣稱 Actions 通過。網站發布也需有實際發布結果，不能以預期網址代替。

## 不納入儲存庫

模型金鑰、`.env`、使用者私人照片與專案、工作目錄、渲染暫存、依賴快取及認證資料均不應提交。內建虛構專案與原創示範圖片可以隨程式公開，用途及生成來源另載於素材文件。

## 發布資訊

儲存庫與公開網站位址如上；實際程式版本以 GitHub 的 commit 紀錄為準，遠端檢查結果以對應 commit 的 Actions 執行紀錄為準。已發布頁面提供示範模式；實際模型服務仍須在本機設定供應商金鑰。
