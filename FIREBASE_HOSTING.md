# TabiNote 旅記 — Firebase Hosting 部署指南（`firebase-hosting` 分支）

這個分支專門用來測試與部署 **Firebase Hosting** 版本，不會影響 `main` 分支與現有的 GitHub Pages 線上網站。

## 設定說明

- `firebase.json`：
  - 直接以專案根目錄（`.`）作為靜態網站目錄（免建置）。
  - 針對 `/sw.js` 設 `no-cache, no-store, must-revalidate`，避免 iOS / Android 主畫面 PWA 卡在舊版 Service Worker。
  - 針對 `/index.html`、`*.js`、`*.css` 與 `/manifest.webmanifest` 設 `no-cache, must-revalidate`（因為檔名未帶 hash）。
  - 針對 `/icons/**` 設 `max-age=86400`。
  - 忽略 `README.md`、`FIREBASE_HOSTING.md`、`.firebase/` 等非部署檔案，保留 `templates/itinerary-import-template.csv` 供離線快取使用。
- 由於 App 本身已使用相對路徑（`./`），未更動任何應用程式原始碼。

## 部署步驟

1. **建立 / 指定 Firebase 專案**
   將 `.firebaserc.example` 複製為 `.firebaserc`，填入你的 Firebase Project ID：
   ```json
   {
     "projects": {
       "default": "your-firebase-project-id"
     }
   }
   ```

2. **本機預覽（模擬 Firebase Hosting headers）**
   ```bash
   npx -y firebase-tools@latest emulators:start --only hosting
   ```
   開啟 `http://localhost:5000` 即可測試。

3. **先部署到 Preview Channel 測試（選用，不覆蓋正式網址）**
   ```bash
   npx -y firebase-tools@latest hosting:channel:deploy preview --non-interactive --project YOUR_PROJECT_ID
   ```

4. **正式部署到 Firebase Hosting**
   ```bash
   npx -y firebase-tools@latest deploy --only hosting --non-interactive --project YOUR_PROJECT_ID
   ```

## 與 `main` 分支同步更新

當 `main` 有新功能更新時，切到此分支合併即可：
```bash
git checkout firebase-hosting
git merge main
```
