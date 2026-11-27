# TabiNote 旅記 — 日本自由行 PWA

專為 **12/15–12/30 日本冬季 16 天旅行** 打造的免建置（Zero-Build）PWA 網頁 App，支援手機主畫面安裝、離線快取、旅伴共同編輯與分帳、以及日本售價關鍵字一鍵轉導。

## 主要功能

1. **行程與路線規劃 (`12/15–12/30`)**
   - 16 天行程時間軸，支援切換每日城市（東京／河口湖／京都／大阪／奈良／箱根／札幌）。
   - 景點上下排序、新增刪除、單點 Google Maps 查詢，以及**一鍵開啟當日完整大眾運輸路線**。
2. **即時天氣與出門穿搭提醒**
   - 串接免費 **Open-Meteo API**（免金鑰）取得當地即時氣溫、體感溫度與降雨機率，自動給出雨具與冬季穿搭建議，並提供離線快取。
3. **購物清單與關鍵字轉導比價**
   - 輸入中文或日文商品（內建常見藥妝／電器中日文對照），一鍵轉導至 **価格.com (Kakaku)、Amazon JP、樂天市場 JP、Yahoo! Shopping JP、Google 購物 (日本)**。
   - 內建 ¥5,000 免稅試算進度條，勾選已買後可**一鍵轉入記帳**。
4. **記帳、台日即時匯率與多人分帳**
   - 串接即時匯率 API（JPY ⇄ TWD 雙向換算＋免稅 10% 試算），亦支援手動輸入換匯均價。
   - 記帳可指定墊付人與分攤對象，自動計算**旅伴分帳結算建議**。
5. **附近餐廳與景點探索**
   - 一鍵在 Google Maps 搜尋附近拉麵／藥妝／咖啡／超商，並可將精選推薦地點直接加入當日行程。
6. **共同編輯（支援三種方式）**
   - **同裝置即時同步**：透過 `BroadcastChannel` 多分頁即時連動。
   - **免伺服器分享連結**：點擊右上角「👥 共同編輯」→「複製分享連結」傳到 LINE 群組即可同步。
   - **多裝置即時雲端共同編輯（選配 Supabase）**：在 Supabase 建立以下資料表並填入 URL 與 Anon Key 即可多人手機同步：

```sql
create table if not exists public.trip_rooms (
  room_id text primary key,
  payload jsonb not null,
  updated_at bigint not null
);
alter table public.trip_rooms enable row level security;
create policy "allow_all_trip_rooms" on public.trip_rooms
  for all using (true) with check (true);
```

## 本機啟動方式

```bash
cd /Users/jping/.gemini/antigravity/scratch/tabinote-pwa
python3 -m http.server 8080
```

開啟瀏覽器前往 `http://localhost:8080` 即可使用。

## 部署到手機安裝成 PWA

將整個 `tabinote-pwa` 資料夾直接部署到 **GitHub Pages / Netlify / Cloudflare Pages**（需 HTTPS）：
- **iPhone (Safari)**：點擊底部「分享」→「加入主畫面」。
- **Android (Chrome)**：點擊 App 右上角「安裝 App」按鈕或瀏覽器選單「安裝應用程式」。
