# 1122926 HW6 — Web 井字棋

標準井字棋。玩家固定先手 X，電腦固定後手 O；電腦採完整 Minimax 搜尋，保證不敗，雙方最佳對弈會平手。

## 遊玩

直接用瀏覽器開啟 **index.html**，不需安裝、伺服器或網路；HTML 已內嵌全部 CSS、JavaScript 及 SVG。

- 按「開始遊戲」後開始倒數，玩家每回合 **3 秒**。
- 點擊空格落下 X，電腦隨後落下 O。
- 超時跳過玩家回合，不會自動替玩家落子。
- 棋子保留在棋盤，不再使用上一版的三子輪替規則。
- 橫、直或斜線連成三子獲勝；九格填滿且無勝方則平手。
- 「重新開始」可隨時取消原局的倒數及電腦動作，清空棋盤，玩家重新先手。
- 支援手機螢幕、鍵盤 Tab／Enter，以及棋盤方向鍵。

## 不敗驗證

`engine.mjs` 以完整終局搜尋評分，不使用深度截斷、隨機落子或近似估分。評估也納入玩家超時跳過的情況。

`test.mjs` 從空棋盤遍歷玩家所有合法選擇與每一回合超時，並遍歷電腦所有等價最佳回應，確認沒有任何可達的玩家獲勝局面。另驗證倒數邊界、背景分頁後的逾時點擊、重開取消舊回合、勝負與平手。

```powershell
node test.mjs
node build.mjs
```

只修改 `engine.mjs`、`controller.mjs`、`app.mjs`、`styles.css`、`index.template.html` 來源，再執行建置更新單檔 `index.html`。

## GitHub

本專案放置於 [ostriichLEN/game 的 hw6-web 資料夾](https://github.com/ostriichLEN/game/tree/master/hw6-web)。要部署到 GitHub Pages，可在儲存庫 Settings → Pages 設定以 master 分支根目錄發佈；遊戲路徑為 `/game/hw6-web/`。
