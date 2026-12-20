# House Layout — 室內平面設計工具

在瀏覽器裡畫室內平面配置圖：<https://house-layout.tinycloud.tw>

📖 [完整使用教學](https://house-layout.tinycloud.tw/guide.html)｜[English guide](https://house-layout.tinycloud.tw/guide.en.html)

🌐 介面支援繁體中文（預設）與英文：從選單列的「🌐 語言」切換，或在網址加上 `?lang=en`（例如 <https://house-layout.tinycloud.tw/?lang=en>）。

- **先匯入自己的房屋底圖**：匯入底圖／專案檔（.json）、上傳平面圖圖片並以兩點校正比例，或輸入外框尺寸建立外牆。
- **AI 產生底圖**：複製內建提示詞（[PROMPT.md](PROMPT.md)）給 ChatGPT／Claude／Gemini，附上平面尺寸圖或不動產說明書，把回覆貼回網頁即可套用；會自動修正小誤差並列出提醒。
- **專案與方案分頁**：一間房子一個專案；畫布下方像 Excel 工作表，一頁一個設計方案（雙擊改名、右鍵複製／刪除／排序），可疊圖或並排比較。「儲存檔案」把底圖與所有方案存成一個 .json。
- **編輯底圖**：畫牆（鎖水平／垂直、吸附端點）、在牆上加窗／門（可設鉸鏈與開向）／開口、柱子、雨遮、不在設計範圍區、房間名稱、固定設備；也可從空白開始畫。
- **拖拉家具元件**：床、衣櫃、沙發、餐桌、書桌、化妝台、各式門與隔間（含弧形牆、弧形拉門）等 80 種建商平面圖風格圖例，可設定寬深與角度。
- **同一比例（公分）**：比例尺、量測工具、1 cm 吸附格線，方便評估空間感。
- **存檔與匯出**：專案檔（.json，含底圖）可再次開啟；匯出 PNG 或 1:50 實際尺寸的 SVG。
- **3D 與施工圖**（範例「方案 C」示範）：
  - **3D 檢視**（three.js）：環繞／俯視／漫遊、剖切、隱藏天花、夜間模式、門片與櫃門開關、材質刷、匯出圖片；真實掃描材質（木地板、木皮、灰泥、布料、皮革）、室內 HDR 環境光與環境遮蔽、軟包沙發床椅；**寫實算圖**（WebGPU 路徑追蹤）與 **GLB 匯出**（Blender、SketchUp）。
  - **配色方案**：日式無印、Japandi、北歐、現代黑白灰、輕奢、工業風、暖木胡桃一鍵套用到全屋或單一房間，保留手動指定的材質；房間面積依牆線自動計算。
  - **圖面別**：平面配置圖、地坪材質圖、天花板圖（RCP）、燈具開關迴路圖、插座弱電配置圖、空調全熱交換風管圖。
  - **立面圖**：選牆面自動產生，可直接拖曳物件、加尺寸／文字／材質標示；櫃門可切換開關。
  - **系統櫃／木作櫃**：參數化分格、門抽、檯面與材質，櫃體工程圖（關門／開門／剖面）、裁切清單、五金清單。
  - **裝修與水電空調**：地坪、天花（平釘／降板／間照／包樑）、每面牆材質、踢腳板、窗簾、門窗樣式；插座、開關、燈具、走線迴路、全熱交換機與風管。
  - **材質庫**（90 種內建＋自訂）、**數量估算表**（CSV）、**施工圖集**（含圖框，列印或單一 HTML 下載）。
  - 擴充架構說明：[docs/ARCHITECTURE-3D.md](docs/ARCHITECTURE-3D.md)。

## 用 Claude 調整圖稿（MCP）

網頁可以連到本機的 MCP server，讓 Claude（Claude Code／Claude Desktop）用工具直接讀取、修改並截圖查看圖稿：擺家具、畫櫃體、配燈具插座與走線、畫風管、換材質、改底圖門窗、開新方案分頁…，每一步都能在網頁上「復原」。

```
Claude ⇄ MCP（stdio 或 HTTP）⇄ scripts/mcp-server.mjs ⇄ WebSocket（僅 127.0.0.1）⇄ 開著的網頁
```

1. 啟動 MCP server（擇一）：
   - **Claude Code**：在這個資料夾執行 `claude`，會自動載入 `.mcp.json`；或在任何地方 `claude mcp add house-layout -- node /完整路徑/house-layout/scripts/mcp-server.mjs`。
   - **Claude Desktop**：在 `claude_desktop_config.json` 加入 `"house-layout": { "command": "node", "args": ["/完整路徑/house-layout/scripts/mcp-server.mjs"] }`。
   - **HTTP 模式**：`npm run mcp`（`http://127.0.0.1:8765/mcp`），再 `claude mcp add --transport http house-layout http://127.0.0.1:8765/mcp`。
2. 在網頁「設計 → 🤖 連線 Claude（MCP）」按「連線」（或網址加 `?mcp=1`）。
3. 對 Claude 說需求，例如「把客廳電視櫃改成 240 公分、加六盞嵌燈接同一個開關，畫好給我看 3D」。

工具：`get_state`、`get_catalog`、`list_materials`、`add_items`、`update_items`、`delete_items`、`draw_run`、`set_spec`、`set_wall_finish`、`list_palettes`、`apply_palette`、`edit_base`、`designs`、`screenshot`（平面／3D／立面／櫃體圖片）、`show`、`get_schedule`、`get_cabinet`、`undo`、`redo`。

> 隱私：連線後 Claude 會讀到目前專案（含底圖格局）並送到 Anthropic 處理；不按「連線」就不會傳送。WebSocket 只綁定 127.0.0.1，並只接受 localhost 與 house-layout.tinycloud.tw 的網頁連線。

## 隱私

整個工具只有一個靜態網頁（`index.html`），沒有後端、沒有追蹤程式。你的底圖與設計稿只存在瀏覽器（localStorage）與你下載的檔案中，不會上傳到任何伺服器。

## 專案架構

純前端。開發時 `index.html` 以瀏覽器原生 ES Modules 直接載入 `src/main.js`（不需建置）；部署時 GitHub Actions 以 esbuild 打包成內容雜湊檔名（`dist/assets/app-[hash].js`），避免瀏覽器快取到舊版，並對建置結果跑 e2e 測試後才發布到 GitHub Pages。

```
index.html            頁面結構（不含程式與樣式）
css/
  base.css            版面骨架、按鈕、選單列與工具列
  panels.css          元件庫、屬性面板、分頁列、縮放列
  dialogs.css         對話框、匯入畫面、底圖編輯列
  canvas.css          SVG 畫布：牆、門窗、家具圖例
src/
  main.js             進入點：初始化各模組、還原上次的專案
  core/               store（共用狀態 S）、dom 工具、history（復原／重做）、geometry
  shapes/             library（元件定義）、draw（平面圖例繪製）
  model/base.js       底圖資料：驗證、AI 回覆解析與正規化
  canvas/             view（縮放平移）、base-render、items、selection、interact
  tools/              measure（量測）、calibrate（圖片比例校正）
  edit/               actions、clipboard、align（對齊／分布／貼合）
  base-edit/          底圖編輯模式
  project/            project（專案與暫存）、sheets（方案分頁）、compare、manager
  io/                 file（存檔／開檔）、export（PNG／SVG／列印）
  ui/                 palette、props、menubar、toolbar、zoombar、gate、ai、keyboard、context-menu
  ext/                擴充註冊表（registry）、圖層與圖面別（plans）、檢視切換（views）、立體尺寸與設計規格（heights）
  materials/          材質庫、程序化紋理、材質挑選器
  arch/               裝修：地坪、天花、牆面、窗簾、門板、「裝修」分頁
  cabinet/            參數化櫃體、櫃體工程圖、裁切與五金清單
  mep/                插座、開關、燈具、走線、全熱交換與風管
  view3d/             3D 檢視（three.js，按需載入）
  docs/               立面圖、數量表、圖框與施工圖集
  i18n/               英文字典（每個模組一個檔）
scripts/serve.mjs     開發用靜態伺服器（零相依）
scripts/mcp-server.mjs  MCP server（Claude ⇄ 網頁橋接）；src/mcp/ 為網頁端的工具實作
scripts/build.mjs     正式版建置（esbuild）
tests/*.test.mjs      端對端測試（Playwright；e2e 與各模組）
eslint.config.js      ESLint 設定（flat config＋eslint-config-prettier）
.prettierrc.json      Prettier 設定（printWidth 120）
PROMPT.md             AI 產生底圖的提示詞（網頁執行時讀取）
guide.html            使用教學頁（css/guide.css、docs/img 截圖）；guide.en.html 為英文版（docs/img/en）
examples/             範例專案（範例兩房，非真實住家）
```

慣例：每個模組只放宣告；需要綁定事件的模組匯出 `init()`，由 `main.js` 依序呼叫。跨模組共用的可變狀態都在 `core/store.js` 的 `S`。

## 開發

需要 Node.js 26（見 `.nvmrc`，可用 `nvm use`）。

```bash
nvm use
npm install
npm run test:install   # 第一次：下載測試用的 Chromium
npm run dev            # http://127.0.0.1:8000/
npm test               # 端對端測試
npm run lint           # ESLint
npm run format         # Prettier 格式化（JS／CSS）
npm run check          # lint + 格式檢查 + 測試（CI 同步執行）
npm run screenshots    # 重新產生教學截圖（docs/img，使用範例專案）
npm run screenshots:en # 英文版教學截圖（docs/img/en）
npm run build          # 正式版建置到 dist/（JS／CSS 打包成內容雜湊檔名）
npm run preview        # 建置並在 http://127.0.0.1:8001/ 預覽
```

ES Modules 不能用 `file://` 直接開啟，請用 `npm run dev`。

## 開發者

- Josh Tsai（[@u9951064](https://github.com/u9951064)）
- 原始碼：<https://github.com/u9951064/house-layout>
- 問題回報與建議：<https://github.com/u9951064/house-layout/issues>

## 授權

[MIT License](LICENSE) © 2026 Josh Tsai
