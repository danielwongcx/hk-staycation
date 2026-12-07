# hk-staycation

2026 聖誕家庭 Staycation 企劃與執行指南（爸爸療程畢業 + 大女呈分試後慶祝之旅）。純靜態零建置設計，可直接部署於 GitHub Pages 並支援手機離線瀏覽（PWA）。

- **Live Site:** https://danielwongcx.github.io/hk-staycation/
- **最終定案執行指南：** https://danielwongcx.github.io/hk-staycation/discovery-bay.html

## 檔案結構

- `index.html` — 四大酒店方案比較（愉景灣 × 迪士尼最終定案、香港迪士尼樂園酒店、迪士尼探索家酒店、富麗敦海洋公園酒店）
- `discovery-bay.html` — 12 月 27–29 日《愉景灣 × 迪士尼》三日兩夜執行指南（含實景相、2026 聖誕限定活動、熱食餐廳一撳致電與地圖、交通醫療補給、雨天 Plan B 及出發前清單）
- `assets/`
  - `shared.css` / `shared.js` — 共用設計系統、大人／小朋友模式切換、按需載入中文字型選單、浮動章節導覽、清單進度與兩步重設確認
  - `index.css` / `index.js` — 首頁酒店卡片橫向比較、日切換指示與小朋友模式塗鴉視差
  - `discovery-bay.css` / `discovery-bay.js` — 執行指南時間軸、左右滑動切日、原生燈箱大圖檢視
  - `icon.svg` / `icon-192.png` / `icon-512.png` — 網站與 PWA 圖示
- `photos/` — 12 張實景相片（每張均提供 WebP 與漸進式 JPEG，已移除多餘 EXIF 並按頁面需要縮放）
- `manifest.webmanifest` / `sw.js` — PWA 離線快取設定（支援加到主畫面及無訊號時查閱行程）
- `scripts/validate.py` & `.github/workflows/validate.yml` — HTML、圖片尺寸、相對路徑、無障礙標籤與離線快取清單自動檢查

## 本機預覽與驗證

```bash
# 本機開啟靜態伺服器預覽
python3 -m http.server 8000

# 執行靜態檢查（僅需 Python 3 標準函式庫）
python3 scripts/validate.py

# 檢查 JavaScript 語法
node --check assets/*.js sw.js
```

## 相片授權與來源

`photos/` 內所有相片均來自 Wikimedia Commons，採用 CC BY-SA 4.0 或 CC BY-SA 3.0 授權。每張相片的攝影師、原始連結、授權條款及修改紀錄已詳列於 [photos/CREDITS.md](photos/CREDITS.md) 及頁面各相片說明中。
