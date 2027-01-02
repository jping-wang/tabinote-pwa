import {
  COUNTRY_PROFILES,
  getCountryProfile,
  getThemePalette,
  createPackingListForTrip,
  getCitiesForCountry,
  formatShortRange,
  generateDaysForRange,
  createNewTrip,
  createBlankTrip,
  createInitialWorkspaceState
} from './data.js';
import { fetchCityWeather, geocodeCity, fetchLiveRateToTwd, fetchNearbyPlaces, fetchGoogleNearbyPlaces } from './api.js';
import { getLocalGreeting, getLandmarkWatermarkSvg } from './countries.js';
import { CollabEngine, calculateSplitSettlements, mergeWorkspaces } from './collab.js';
import { FirebaseCloudEngine } from './firebase-cloud.js';
import { openPrintableItineraryWindow } from './print.js';
import { icon } from './icons.js';

const FONT_PREF_KEY = 'tabinote_font_xlarge_v1';
const THEME_MODE_KEY = 'tabinote_theme_mode_v1';
const GOOGLE_PLACES_KEY = 'tabinote_google_places_key_v1';
const LAST_EXPORT_KEY = 'tabinote_last_export_at_v1';
const HIDE_DONE_KEY = 'tabinote_hide_done_v1';
const APP_VERSION = 'v59';

const RELEASE_NOTES = [
  {
    version: 'v43',
    date: '2026-12-19',
    title: '一鍵即時同步、全行程搜尋、每人已付小計與同步穩定度修復',
    items: [
      '標題列新增「一鍵立即同步」按鈕（雲端啟用時顯示），點一下即執行雙向合併並帶旋轉回饋，免再進工具箱 3 層操作。',
      '標題列新增「全行程搜尋」放大鏡，可一次跨天搜尋所有景點／交通／航班、共享與私人購物清單及記帳花費，點結果直接跳轉。',
      '記帳總覽新增「每人已付」小計膠囊，快速掌握每位旅伴已先墊付的台幣總額；並修正台幣花費在調整匯率後的分帳換算基準。',
      '強化多人同步穩定度：補上快速連續編輯的待推排隊佇列、補齊票券／飯店／行李／旅伴／旅程的刪除墓碑防復活、全項目編輯補上 updatedAt 時間戳，並修正連線狀態標籤底色。'
    ]
  },
  {
    version: 'v42',
    date: '2026-12-19',
    title: '一鍵開新房（隨機專屬房號）',
    items: [
      '「共同編輯」新增「一鍵開新房」按鈕，自動沿用目前資料庫網址並隨機產生專屬房號，開新旅遊群組只需輸入團名即可建立並分享邀請連結。'
    ]
  },
  {
    version: 'v41',
    date: '2026-12-19',
    title: '智慧雙向合併同步 & 新增「活動」行程類別',
    items: [
      '修正兩人同時編輯互相覆蓋的問題：上傳前先讀取雲端並以項目 ID 進行智慧雙向合併（含刪除標記），保留雙方各自的新增與修改。',
      '行程分類新增「活動」（景點／活動／美食／購物／交通／住宿），新增與編輯皆可使用。'
    ]
  },
  {
    version: 'v40',
    date: '2026-12-19',
    title: '所在地 × 4 時段 × 天氣情境氛圍引擎',
    items: [
      '時間從日／夜 2 段升級為「清晨・白天・黃昏・夜晚」4 時段，頂部毛玻璃與在地問候語隨當地時間柔和切換。',
      '今日總覽卡加入各國專屬實心層次地標剪影（富士山＋鳥居、台北101＋九份燈籠、韓屋＋南山塔、凱旋門＋鐵塔等 8 組）。',
      '總覽卡底色與邊框會依晴朗、陰天、雨天、降雪／低溫呈現對應微漸層，並遵守系統「減少動態效果」設定。'
    ]
  },
  {
    version: 'v39',
    date: '2026-12-19',
    title: 'UI/UX Pro Max 無障礙、載入回饋與自訂確認卡升級',
    items: [
      'P0 無障礙升級：支援系統「減少動態效果」、補齊鍵盤 focus-visible 焦點框、Escape 鍵關閉彈窗、對話框 role="dialog" 與按鈕 aria-label。',
      'P0 長輩友善字級：將全站 10px/11px 偏小字級全面提升至至少 12px (text-xs)，閱讀更輕鬆。',
      'P1 載入與色彩一致性：天氣與附近店家加入骨架屏載入動畫，並將硬編碼狀態色收斂為主題語意色。',
      'P2 自訂確認彈窗：將 8 處原生瀏覽器 confirm() 升級為與 App 主題一致的 iOS 底部確認卡。'
    ]
  },
  {
    version: 'v38',
    date: '2026-12-19',
    title: '旅程國家選項加入「台灣」',
    items: [
      '「建立新旅程」國家選單新增「🇹🇼 台灣」，內建 14 個台灣旅遊城市與離島、玉山茶青／九份燈火日夜主題配色。',
      '提供台幣 (NT$)、悠遊卡／行動支付選項、高鐵台鐵票券、台灣 110/119/1999 緊急電話與國旅專用行李清單。'
    ]
  },
  {
    version: 'v37',
    date: '2026-12-13',
    title: '修正 iPhone 主畫面 App 雲端設定與一鍵貼上邀請連結',
    items: [
      '「共同編輯」新增「貼上家人邀請連結」欄位，在 iPhone 主畫面 App 內直接貼上 LINE 邀請連結即可自動連線並載入最新行程。',
      '貼上 Firebase 或 Supabase 網址時會自動辨識並切換對應模式，減少手動選錯導致無法同步的問題。'
    ]
  },
  {
    version: 'v36',
    date: '2026-12-12',
    title: '優化「下一站」卡片外框樣式',
    items: [
      '移除圓角卡片左側不均勻的粗邊框，改為貼合圓角的均勻外框光暈與「下一站」標籤，視覺更協調。'
    ]
  },
  {
    version: 'v35',
    date: '2026-12-12',
    title: '「下一站」高亮提醒與彈窗滑入動畫',
    items: [
      '當天第一個尚未完成的行程會自動加上「下一站」標記與左側醒目邊框，視線一眼鎖定。',
      '所有底部彈窗新增 iOS 原生感滑入動畫，開關視覺更柔和流暢。'
    ]
  },
  {
    version: 'v34',
    date: '2026-12-12',
    title: '彈窗置頂標題、隱藏已完成行程與複製到別天',
    items: [
      '所有彈窗標題列改為固定置頂（Sticky Header），滑到底部也能隨時點選「完成／關閉」。',
      '行程列表新增「隱藏已完成」開關，可一鍵收起已打勾項目，直接專注下一站。',
      '行程卡片「管理」新增「複製」到其他天數，連住飯店或去回程交通免重打。'
    ]
  },
  {
    version: 'v33',
    date: '2026-12-12',
    title: '分帳明細強化與一鍵離線預載天氣',
    items: [
      '記帳明細顯示分攤對象（幾人平分／人名），並新增「付款人」與「分類」篩選。',
      '「旅伴分帳結算」新增「複製結算」按鈕，一鍵複製結算摘要貼到 LINE 群組。',
      '「旅程」分頁新增「預載整趟天氣」，出門前先快取全行程各城市天氣，離線也能查看。'
    ]
  },
  {
    version: 'v32',
    date: '2026-12-12',
    title: '修正手機版介面遮擋與文字截斷',
    items: [
      '頂部標題列補齊 iPhone 瀏海／動態島安全區間距（safe-area-inset-top），並精簡時鐘標籤避免擠壓或遮擋「TabiNote 旅記」。',
      '修正天氣卡片氣溫顯示被截斷的問題，改為自動換行排版，確保城市與氣溫完整顯示。',
      '同步優化行程出發倒數、機場／車站名稱、記帳總額與底部彈窗／提示列的安全間距。'
    ]
  },
  {
    version: 'v31',
    date: '2026-12-12',
    title: '自動時光機備份與切換雲端防互蓋',
    items: [
      '新增「自動備份快照（時光機）」，每次編輯（每 12 小時）、切換雲端或覆蓋匯入前都會自動存檔，可在「共同編輯」一鍵還原。',
      '每組雲端設定檔現在各自保存獨立的本機暫存，切到新的空雲端房號時可選擇從空白新旅程開始，不再誤把上一組行程蓋過去。',
      '「旅程」分頁新增定期檔案備份提醒（超過 3 天未匯出時提示）。'
    ]
  },
  {
    version: 'v30',
    date: '2026-12-12',
    title: '出發前穩定度與實用細節強化',
    items: [
      '刪除旅程新增確認提示與 5 秒「復原」按鈕，防止誤刪整趟行程。',
      '「編輯景點」的地圖連結欄位同樣支援貼上手機 Google Maps 分享文字與短網址。',
      '天氣與附近店家快取會自動清理過期資料，並在「旅程」頁顯示手機儲存空間用量與一鍵清除暫存。',
      '標題列顯示出發倒數（或旅程進行第幾天）；雲端邀請連結可勾選一併帶入 Google 店家金鑰。'
    ]
  },
  {
    version: 'v29',
    date: '2026-12-09',
    title: '支援匯出行程 CSV 與匯入新增／覆蓋選項',
    items: [
      '「旅程」分頁新增「匯出行程 CSV」，可直接匯出完整行程（含景點、新幹線交通與航班）用 Excel 編輯。',
      '匯入行程 CSV 時會跳出選擇視窗，可自由選擇「新增到現有行程」或「覆蓋現有行程」（均支援 5 秒復原）。'
    ]
  },
  {
    version: 'v28',
    date: '2026-12-08',
    title: '附近分頁支援 Google Places API (New)',
    items: [
      '「附近」分頁新增 Google Maps API 金鑰設定，啟用後可直接顯示 Google 真實店家、星等評分、營業中狀態與短地址。',
      '同步升級免費備案 OpenStreetMap Overpass 查詢（支援建築區塊 nwr 查詢）。'
    ]
  },
  {
    version: 'v27',
    date: '2026-12-08',
    title: '附近店家改為真實定位與所選城市查詢',
    items: [
      '「附近」分頁支援點擊「使用目前位置 (GPS)」取得手機真實座標周邊的餐廳、咖啡、藥妝超商與景點。',
      '切換不同日期或城市時，改為即時查詢該城市座標周邊真實店家（OpenStreetMap），不再固定顯示東京預設清單。'
    ]
  },
  {
    version: 'v26',
    date: '2026-12-08',
    title: '旅伴設定跟隨雲端同步設定檔',
    items: [
      '每組雲端設定檔（Supabase / Firebase）現在會各自記憶專屬的「旅伴名單」與「我的編輯者身份」。',
      '切換不同雲端群組時會自動套用該群組的旅伴設定，接收旅伴雲端更新時也不會被蓋掉自己的編輯者身份。'
    ]
  },
  {
    version: 'v25',
    date: '2026-12-08',
    title: '多組雲端切換、行程改期與 CSV 匯入',
    items: [
      '「共同編輯」支援儲存並一鍵切換多組雲端設定（支援 Supabase 與 Firebase），可自訂好記名稱給不同旅伴群組。',
      '行程卡片「管理」新增「調整日期（移至其他天）」，可把景點、交通或航班直接搬移到別天（支援 5 秒復原）。',
      '「旅程」分頁新增「下載行程 CSV 範本」與「匯入行程 CSV」，支援大量批次匯入景點、新幹線交通與航班。'
    ]
  },
  {
    version: 'v24',
    date: '2026-12-07',
    title: '修正彈窗下拉關閉手勢',
    items: [
      '修正工具箱、共同編輯等底部彈窗在頂部下拉時會帶動整個背景頁面的問題。',
      '正式支援在彈窗頂部向下滑動即可流暢關閉選單。'
    ]
  },
  {
    version: 'v23',
    date: '2026-12-07',
    title: '可移除旅伴與記帳支援台幣幣別',
    items: [
      '「共同編輯」的編輯者名單新增「✕」可移除旅伴（至少保留 1 位，並支援 5 秒誤刪復原）。',
      '新增與編輯記帳支援切換「當地貨幣」或「台幣 (TWD)」，刷台幣買網卡、門票可直接輸入台幣並自動換算分帳。'
    ]
  },
  {
    version: 'v22',
    date: '2026-12-06',
    title: '短網址解析、誤刪復原與導航起點選擇',
    items: [
      '支援直接貼上手機 Google Maps App 分享文字與短網址（maps.app.goo.gl），自動拆出地點名稱與連結。',
      '刪除行程、購物、花費、票券、飯店或行李項目後，底部提供 5 秒「復原」按鈕防止誤刪。',
      '「整日路線」可選擇從「目前位置出發」、「住宿飯店出發」或「僅串聯當日景點」。',
      '工具箱按鈕與共同編輯視窗顯示 Firebase 雲端即時同步狀態與最後同步時間。'
    ]
  },
  {
    version: 'v21',
    date: '2026-12-06',
    title: '自動定位到今天行程',
    items: [
      '出發期間打開 App 或切換旅程時，自動選取「今天」對應的行程天數與天氣。',
      '日期列標示「今天」，瀏覽其他天數時上方提供「今天」按鈕一鍵跳回當日。'
    ]
  },
  {
    version: 'v20',
    date: '2026-12-06',
    title: '交通專卡、日期連動天氣與體驗優化',
    items: [
      '行程規劃新增「交通」種類（比照航班卡片，支援新幹線、特急、巴士、月台與座位資訊）。',
      '天氣與穿搭建議會隨著所選日期連動更新（支援 16 天預報與往年同期參考）。',
      '修正橫向日期列在點選日期或重新整理後跳回 Day 1 的問題。',
      '新增版本更新日誌（Release Notes），可於「旅程」頁或「工具箱」隨時查看。'
    ]
  },
  {
    version: 'v19',
    date: '2026-12-03',
    title: '私人購物清單',
    items: [
      '購物分頁新增「私人清單」，僅存於本機、不同步至 Firebase 也不會出現在分享連結中。'
    ]
  },
  {
    version: 'v18',
    date: '2026-11-28',
    title: 'Firebase 即時雲端同步',
    items: [
      '改用 Firebase Realtime Database 即時推送，支援防覆蓋檢查與 LINE 一鍵家庭邀請連結。'
    ]
  },
  {
    version: 'v17',
    date: '2026-11-28',
    title: '精簡版面與扁平化線條圖示',
    items: [
      '整合旅途工具箱 2×3 選單與扁平化 SVG 圖示，提升長輩閱讀與單手操作體驗。'
    ]
  }
];

// --- App UI State ---
const ui = {
  activeTab: 'itinerary',
  selectedDayIdx: 0,
  dayPickerScrollLeft: 0,
  selectedWeatherCityKey: null,
  selectedNearbyCityKey: null,
  showAddForm: false,
  addFormMode: 'spot', // 'spot' | 'transit' | 'flight'
  pendingSpotPhotos: [],
  showAddShopping: false,
  shopScope: localStorage.getItem('tabinote_shop_scope_v1') || 'shared', // 'shared' | 'private'
  showAddExpense: false,
  showConverter: false,
  expenseFilterMember: '全部',
  expenseFilterCat: '全部',
  tripFormMode: null, // null | 'edit' | 'create'
  priceKeyword: '',
  nearbyFilter: '全部',
  nearbyOpenOnly: true,
  weatherByCity: {},
  nearbyPlacesByKey: {},
  nearbyLoading: false,
  nearbyGps: null, // { lat, lng }
  nearbyUseGps: false,
  showGoogleKeyForm: false,
  googlePlacesKey: localStorage.getItem(GOOGLE_PLACES_KEY) || '',
  nearbyError: '',
  deferredInstallPrompt: null,
  isXLargeFont: localStorage.getItem(FONT_PREF_KEY) === '1',
  themeOverride: localStorage.getItem(THEME_MODE_KEY) || 'auto',
  hideDoneSpots: localStorage.getItem(HIDE_DONE_KEY) === '1'
};

let workspace = null;

const collab = new CollabEngine(createInitialWorkspaceState, (incomingState, notice) => {
  workspace = incomingState;
  clampSelectedDay();
  render();
  if (notice) showToast(notice);
});

const fsCloud = new FirebaseCloudEngine();
let pendingFsInvite = fsCloud.parseInviteHash();
if (pendingFsInvite) {
  try { history.replaceState(null, '', window.location.pathname + window.location.search); } catch (_) {}
}

function renderFsHistoryItems(list = fsCloud.history) {
  if (!Array.isArray(list) || list.length === 0) {
    return `<div class="text-xs text-[var(--t-muted)] py-1.5">尚無編輯紀錄，修改行程或記帳後會自動記錄。</div>`;
  }
  return list.map((h) => {
    const t = h.updatedAt
      ? new Date(h.updatedAt).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
      : '';
    return `
      <div class="flex items-start justify-between gap-2 p-2 rounded-xl bg-[var(--t-bg)]">
        <div class="min-w-0">
          <div class="text-xs font-bold text-[var(--t-ink)] break-words">
            <span class="font-extrabold text-[var(--t-primary)]">${esc(h.author || '成員')}</span> ${esc(h.summary || '')}
          </div>
        </div>
        <span class="text-xs font-mono text-[var(--t-muted)] shrink-0">${esc(t)}</span>
      </div>`;
  }).join('');
}

function normalizeTimeInput(raw, fallback = '12:00') {
  const m = String(raw || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return fallback;
  const hh = Math.min(23, Math.max(0, Number(m[1])));
  const mm = Math.min(59, Math.max(0, Number(m[2])));
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function bindCurrentUserToNickname(trip) {
  if (!trip || !fsCloud.isSignedIn()) return false;
  let changed = false;
  if (!Array.isArray(trip.members)) trip.members = [];

  const activeRoom = fsCloud.getActiveRoom();
  if (activeRoom && Array.isArray(activeRoom.memberUids)) {
    const namesMap = activeRoom.memberNames || {};
    activeRoom.memberUids.forEach((uid) => {
      const mName = String(namesMap[uid] || '').trim();
      if (mName && !trip.members.includes(mName)) {
        trip.members.push(mName);
        changed = true;
      }
    });
  }

  const nick = fsCloud.getDisplayName();
  if (nick) {
    if (!trip.members.includes(nick)) {
      trip.members.push(nick);
      changed = true;
    }
    trip.currentUser = nick;
  }
  return changed;
}

function syncRoomMembersAcrossWorkspace() {
  if (!fsCloud.isSignedIn() || !workspace?.trips) return false;
  let anyChanged = false;
  workspace.trips.forEach((t) => {
    if (bindCurrentUserToNickname(t)) anyChanged = true;
  });
  return anyChanged;
}

function updateSyncStatusDot() {
  const dot = document.getElementById('headerCloudDot');
  const btn = document.getElementById('headerSyncBtn');
  if (!dot) return;
  dot.classList.remove('bg-[var(--t-primary)]', 'bg-emerald-500', 'bg-amber-500', 'bg-red-500', 'bg-stone-400');
  if (fsCloud.isActive()) {
    const status = fsCloud.getSyncStatus();
    if (status === 'synced') {
      dot.classList.add('bg-emerald-500');
      if (btn) {
        btn.title = 'Firestore 已連線同步（點此立即同步）';
        btn.setAttribute('aria-label', '同步狀態：已連線同步完成，點此立即同步');
      }
    } else if (status === 'error') {
      dot.classList.add('bg-red-500');
      if (btn) {
        btn.title = `同步異常：${fsCloud.lastError || '請檢查網路或權限'}`;
        btn.setAttribute('aria-label', `同步狀態：發生錯誤，${fsCloud.lastError || '請檢查網路或權限'}`);
      }
    } else {
      dot.classList.add('bg-amber-500');
      const msg = status === 'offline' ? '離線模式（連線後自動同步）' : '同步中／待上傳變更';
      if (btn) {
        btn.title = msg;
        btn.setAttribute('aria-label', `同步狀態：${msg}`);
      }
    }
  } else if (collab.isCloudEnabled()) {
    dot.classList.add('bg-[var(--t-primary)]');
    if (btn) {
      btn.title = '點此立即雙向同步';
      btn.setAttribute('aria-label', '同步狀態：舊版雲端，點此立即同步');
    }
  } else if (fsCloud.isSignedIn()) {
    dot.classList.add('bg-amber-500');
    if (btn) {
      btn.title = '已登入，點此建立或加入同步群組';
      btn.setAttribute('aria-label', '同步狀態：已登入但尚未選擇群組，點此開啟設定');
    }
  } else {
    dot.classList.add('bg-stone-400');
    if (btn) {
      btn.title = '尚未啟用雲端同步（點此登入設定）';
      btn.setAttribute('aria-label', '同步狀態：尚未啟用，點此登入設定');
    }
  }
}

function showCopySheet(title, text) {
  const modal = document.getElementById('modalOverlay');
  const box = document.getElementById('modalContent');
  if (!modal || !box) return;
  box.innerHTML = `
    <div class="ios-sheet-handle"></div>
    <div class="flex items-center justify-between gap-2">
      <h2 class="text-base font-extrabold text-[var(--t-ink)]">${esc(title || '複製內容')}</h2>
      <button id="closeModalBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">完成</button>
    </div>
    <div class="ios-card p-3 space-y-2.5">
      <p class="text-xs text-[var(--t-muted)]">點擊下方按鈕即可全選並複製：</p>
      <textarea id="copySheetArea" readonly rows="6" class="w-full px-3 py-2.5 ios-input text-xs font-mono leading-relaxed">${esc(text || '')}</textarea>
      <button id="copySheetBtn" type="button" class="w-full py-2.5 rounded-xl kyoto-btn-primary text-sm font-extrabold">全選並複製</button>
    </div>
  `;
  modal.classList.remove('hidden');
  document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
  modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
  const area = document.getElementById('copySheetArea');
  const btn = document.getElementById('copySheetBtn');
  if (area) setTimeout(() => { try { area.focus(); area.select(); } catch (_) {} }, 50);
  if (btn && area) {
    btn.onclick = async () => {
      area.focus();
      area.select();
      try {
        await navigator.clipboard.writeText(area.value);
        showToast('已複製到剪貼簿');
      } catch (_) {
        try { document.execCommand('copy'); showToast('已複製到剪貼簿'); } catch (_) { showToast('請長按上方文字手動複製'); }
      }
    };
  }
}

function startFirestoreSubscription(roomId) {
  if (!roomId || !fsCloud.isSignedIn()) return;
  fsCloud.subscribeRoom(
    roomId,
    (assembled, notice) => {
      // Smart item-level merge so concurrent local edits to the same day aren't overwritten
      const localTs = Number(workspace?.updatedAt || 0);
      const remoteTs = Number(assembled?.updatedAt || 0);
      if (fsCloud.hasPendingWrites && localTs > 0 && remoteTs > 0 && localTs >= remoteTs) {
        workspace = mergeWorkspaces(workspace, assembled);
      } else {
        workspace = assembled;
      }
      const membersChanged = syncRoomMembersAcrossWorkspace();
      collab.saveLocalOnly(workspace);
      if (membersChanged && fsCloud.isActive()) {
        fsCloud.pushWorkspace(workspace).catch(() => {});
      }
      clampSelectedDay();
      render();
      ensureWeatherForSelectedDay();
      if (notice) showToast(notice);
    },
    (historyList) => {
      const box = document.getElementById('fsHistoryList');
      if (box) box.innerHTML = renderFsHistoryItems(historyList);
    },
    () => updateSyncStatusDot()
  );
}

const loaded = collab.loadState();
workspace = loaded.state;

// --- Active Trip, Country & Currency Helpers ---
function getActiveTrip() {
  return workspace.trips.find((t) => t.id === workspace.activeTripId) || workspace.trips[0];
}

function getActiveProfile() {
  const trip = getActiveTrip();
  return getCountryProfile(trip.countryCode || 'JP');
}

function getCurrency() {
  const trip = getActiveTrip();
  const profile = getActiveProfile();
  return {
    code: trip.currencyCode || profile.currencyCode,
    symbol: trip.currencySymbol || profile.currencySymbol,
    name: trip.currencyName || profile.currencyName
  };
}

function getAllCities() {
  const trip = getActiveTrip();
  return getCitiesForCountry(trip.countryCode || 'JP', workspace.customCities);
}

function getCityInfo(cityKey) {
  const all = getAllCities();
  const profile = getActiveProfile();
  return all[cityKey] || { name: cityKey, lat: 35.6762, lng: 139.6503, query: `${cityKey} ${profile.mapQuery}`.trim() };
}

function clampSelectedDay() {
  const trip = getActiveTrip();
  if (ui.selectedDayIdx >= trip.days.length) ui.selectedDayIdx = Math.max(0, trip.days.length - 1);
}

function getDestinationTodayIso() {
  try {
    const tz = getDestinationTimezone();
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch (_) {}
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function getTodayDayIndex(trip = getActiveTrip()) {
  const todayIso = getDestinationTodayIso();
  return (trip?.days || []).findIndex((d) => d.isoDate === todayIso);
}

function getTripStatusText(trip) {
  if (!trip?.startDate || !trip?.endDate) return '';
  const todayIso = getDestinationTodayIso();
  const toMs = (iso) => new Date(`${iso}T00:00:00Z`).getTime();
  const oneDay = 24 * 60 * 60 * 1000;
  const todayMs = toMs(todayIso);
  const startMs = toMs(trip.startDate);
  const endMs = toMs(trip.endDate);
  if (isNaN(todayMs) || isNaN(startMs) || isNaN(endMs)) return '';
  if (todayMs < startMs) {
    const daysLeft = Math.round((startMs - todayMs) / oneDay);
    return `還有 ${daysLeft} 天出發`;
  }
  if (todayMs <= endMs) {
    const dayNum = Math.round((todayMs - startMs) / oneDay) + 1;
    return `旅程第 ${dayNum}/${trip.days.length} 天`;
  }
  return '已圓滿結束';
}

function getLocalStorageUsageInfo() {
  let totalBytes = 0;
  let cacheBytes = 0;
  const cacheKeys = new Set(['tabinote_weather_cache_v4', 'tabinote_weather_cache_v3', 'tabinote_nearby_cache_v1', 'tabinote_gplaces_cache_v1']);
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      const v = localStorage.getItem(k) || '';
      const bytes = (k.length + v.length) * 2;
      totalBytes += bytes;
      if (cacheKeys.has(k)) cacheBytes += bytes;
    }
  } catch (_) {}
  const mb = (totalBytes / (1024 * 1024)).toFixed(2);
  const pct = Math.min(100, Math.round((totalBytes / (5 * 1024 * 1024)) * 100));
  return { mb, pct, cacheKb: Math.round(cacheBytes / 1024) };
}

function selectTodayIfInTrip() {
  const idx = getTodayDayIndex();
  ui.selectedDayIdx = idx >= 0 ? idx : 0;
  ui.dayPickerScrollLeft = 0;
  return idx >= 0;
}

// --- Utilities ---
const fmt = (n) => Number(n || 0).toLocaleString('zh-TW');
const toTwd = (amt) => Math.round((Number(amt) || 0) * getActiveTrip().exchangeRate);
function toLocalFromTwd(twdAmt) {
  const rate = getActiveTrip().exchangeRate || 1;
  if (rate <= 0) return 0;
  const raw = (Number(twdAmt) || 0) / rate;
  return rate >= 5 ? Number(raw.toFixed(2)) : Math.round(raw);
}
function getExpenseTwd(e) {
  if (e?.inputCurrency === 'TWD' && e.inputAmount != null) return Math.round(Number(e.inputAmount) || 0);
  return toTwd(e?.amountJpy);
}
function getExpenseLocalAmt(e) {
  if (e?.inputCurrency === 'TWD' && e.inputAmount != null) return toLocalFromTwd(e.inputAmount);
  return Number(e?.amountJpy) || 0;
}
const esc = (str) => String(str ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

function getDestinationTimezone() {
  const trip = getActiveTrip();
  const profile = getActiveProfile();
  const day = trip.days[ui.selectedDayIdx];
  const primaryKey = day?.cities?.[0];
  const dateKey = day?.isoDate || 'today';
  const weatherTz = primaryKey ? (ui.weatherByCity[`${profile.code}_${primaryKey}_${dateKey}`]?.timezone || ui.weatherByCity[`${profile.code}_${primaryKey}`]?.timezone) : null;
  const customTz = primaryKey ? workspace.customCities?.[primaryKey]?.timezone : null;
  return weatherTz || customTz || profile.timezone || 'Asia/Tokyo';
}

function getWeatherMood(weather) {
  if (!weather) return 'cloudy';
  const cond = String(weather.condition || '');
  const rain = Number(weather.rainProb || 0);
  if (cond.includes('雪')) return 'snow';
  if (cond.includes('雨') || rain >= 50) return 'rain';
  if (cond.includes('晴')) return 'clear';
  return 'cloudy';
}

const PHASE_META = {
  morning: { badge: '清晨', grad: 'linear-gradient(135deg, rgba(255,232,198,0.46), rgba(214,233,245,0.20))' },
  day:     { badge: '白天', grad: 'none' },
  sunset:  { badge: '黃昏', grad: 'linear-gradient(135deg, rgba(255,186,120,0.42), rgba(242,148,148,0.20))' },
  night:   { badge: '夜晚', grad: 'linear-gradient(135deg, rgba(38,52,82,0.45), rgba(18,22,28,0.20))' }
};

const WEATHER_AMBIENT = {
  clear: {
    gradLight: 'radial-gradient(circle at 92% 10%, rgba(255, 210, 110, 0.28), transparent 56%)',
    gradDark:  'radial-gradient(circle at 92% 10%, rgba(255, 198, 92, 0.16), transparent 55%)',
    borderLight: 'rgba(196, 147, 50, 0.30)',
    borderDark:  'rgba(227, 179, 82, 0.30)'
  },
  cloudy: {
    gradLight: 'linear-gradient(145deg, rgba(160, 168, 176, 0.14), transparent 60%)',
    gradDark:  'linear-gradient(145deg, rgba(140, 152, 168, 0.12), transparent 60%)',
    borderLight: 'rgba(110, 118, 126, 0.22)',
    borderDark:  'rgba(170, 182, 196, 0.20)'
  },
  rain: {
    gradLight: 'linear-gradient(155deg, rgba(78, 122, 164, 0.18), rgba(148, 168, 188, 0.08) 65%)',
    gradDark:  'linear-gradient(155deg, rgba(84, 134, 186, 0.22), transparent 68%)',
    borderLight: 'rgba(62, 108, 152, 0.38)',
    borderDark:  'rgba(110, 164, 222, 0.40)'
  },
  snow: {
    gradLight: 'linear-gradient(155deg, rgba(130, 184, 224, 0.22), rgba(220, 238, 252, 0.18) 68%)',
    gradDark:  'linear-gradient(155deg, rgba(128, 186, 232, 0.22), transparent 68%)',
    borderLight: 'rgba(92, 154, 204, 0.44)',
    borderDark:  'rgba(148, 204, 248, 0.42)'
  }
};

function applyDynamicTheme() {
  const trip = getActiveTrip();
  const profile = getActiveProfile();
  const tz = getDestinationTimezone();
  let localHour = new Date().getHours();
  let localMin = new Date().getMinutes();
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(new Date());
    const h = parseInt(parts.find((p) => p.type === 'hour')?.value, 10);
    const m = parseInt(parts.find((p) => p.type === 'minute')?.value, 10);
    if (!Number.isNaN(h)) localHour = h % 24;
    if (!Number.isNaN(m)) localMin = m;
  } catch (_) {}

  const totalMin = localHour * 60 + localMin;
  let autoPhase = 'day';
  if (totalMin >= 300 && totalMin < 540) autoPhase = 'morning';       // 05:00–08:59
  else if (totalMin >= 540 && totalMin < 990) autoPhase = 'day';      // 09:00–16:29
  else if (totalMin >= 990 && totalMin < 1140) autoPhase = 'sunset';  // 16:30–18:59
  else autoPhase = 'night';                                           // 19:00–04:59

  const phase = ui.themeOverride === 'night' ? 'night' : ui.themeOverride === 'day' ? 'day' : autoPhase;
  const isNight = phase === 'night';
  const pal = getThemePalette(profile.code, isNight);

  const day = trip?.days?.[ui.selectedDayIdx];
  const fallbackCity = Object.keys(profile.cities)[0] || 'tokyo';
  const cityKey = day?.cities?.includes(ui.selectedWeatherCityKey) ? ui.selectedWeatherCityKey : (day?.cities?.[0] || fallbackCity);
  const weather = ui.weatherByCity[`${profile.code}_${cityKey}_${day?.isoDate || 'today'}`];
  const mood = getWeatherMood(weather);
  const wAmb = WEATHER_AMBIENT[mood] || WEATHER_AMBIENT.cloudy;
  const pMeta = PHASE_META[phase] || PHASE_META.day;

  const root = document.documentElement;
  root.dataset.country = profile.code;
  root.dataset.timePhase = phase;
  root.dataset.weather = mood;

  const rootStyle = root.style;
  rootStyle.colorScheme = pal.scheme;
  rootStyle.setProperty('--t-outer', pal.outerBg);
  rootStyle.setProperty('--t-bg', pal.bg);
  rootStyle.setProperty('--t-card', pal.card);
  rootStyle.setProperty('--t-glass-top', pal.glassTop);
  rootStyle.setProperty('--t-floating-bar', pal.floatingBar);
  rootStyle.setProperty('--t-primary', pal.primary);
  rootStyle.setProperty('--t-deep', pal.deep);
  rootStyle.setProperty('--t-tint', pal.tint);
  rootStyle.setProperty('--t-tint-text', pal.tintText);
  rootStyle.setProperty('--t-accent-bg', pal.accentBg);
  rootStyle.setProperty('--t-accent-text', pal.accentText);
  rootStyle.setProperty('--t-accent-border', pal.accentBorder);
  rootStyle.setProperty('--t-danger', pal.danger);
  rootStyle.setProperty('--t-danger-bg', pal.dangerBg);
  rootStyle.setProperty('--t-ink', pal.ink);
  rootStyle.setProperty('--t-muted', pal.muted);
  rootStyle.setProperty('--t-input-bg', pal.inputBg);
  rootStyle.setProperty('--t-sep', pal.sep);
  rootStyle.setProperty('--phase-header-grad', pMeta.grad);
  rootStyle.setProperty('--weather-card-grad', isNight ? wAmb.gradDark : wAmb.gradLight);
  rootStyle.setProperty('--weather-border', isNight ? wAmb.borderDark : wAmb.borderLight);
  rootStyle.setProperty('--wm-opacity', isNight ? '0.17' : '0.13');

  const meta = document.getElementById('themeColorMeta');
  if (meta) meta.setAttribute('content', pal.bg);
  return { pal, isNight, tz, phase };
}

function updateHeaderClock() {
  const { isNight, tz } = applyDynamicTheme();
  const el = document.getElementById('headerTimeStrip');
  if (!el) return;
  const svgIcon = isNight ? icon('moon', 14) : icon('sun', 14);
  try {
    const now = new Date();
    const fmtTime = (zone) => new Intl.DateTimeFormat('zh-TW', { timeZone: zone, hour: '2-digit', minute: '2-digit', hour12: false }).format(now);
    const localStr = fmtTime(tz);
    const twStr = fmtTime('Asia/Taipei');
    const modeTag = ui.themeOverride === 'auto' ? '' : '·手動';
    el.innerHTML = `${svgIcon}<span>${localStr}${modeTag}</span>`;
    el.title = localStr === twStr ? `當地時間 ${localStr}（點此切換早晚主題）` : `當地 ${localStr}｜台灣 ${twStr}（點此切換早晚主題）`;
  } catch (_) {
    el.innerHTML = `${svgIcon}<span>${isNight ? '夜間' : '日間'}</span>`;
  }
}

function applyFontPreference() {
  document.documentElement.classList.toggle('font-xlarge', ui.isXLargeFont);
  const btn = document.getElementById('fontSizeToggleBtn');
  if (btn) {
    btn.innerHTML = `${icon('textSize', 14)}<span>${ui.isXLargeFont ? '放大 ✓' : '放大文字'}</span>`;
    btn.setAttribute('aria-pressed', ui.isXLargeFont ? 'true' : 'false');
    btn.className = `inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-1.5 rounded-full border active:scale-95 transition ${
      ui.isXLargeFont
        ? 'bg-[var(--t-tint)] border-[var(--t-primary)] text-[var(--t-tint-text)]'
        : 'bg-[var(--t-card)] border-[var(--t-sep)] text-[var(--t-ink)]'
    }`;
  }
}

// --- Private Shopping (device-only, never synced / shared / exported) ---
const PRIVATE_SHOP_KEY = 'tabinote_private_shopping_v1';
function loadPrivateShopMap() {
  try { return JSON.parse(localStorage.getItem(PRIVATE_SHOP_KEY) || '{}') || {}; } catch (_) { return {}; }
}
function getPrivateShopList() {
  const map = loadPrivateShopMap();
  const list = map[getActiveTrip().id];
  return Array.isArray(list) ? list : [];
}
function savePrivateShopList(list) {
  const map = loadPrivateShopMap();
  map[getActiveTrip().id] = list;
  try { localStorage.setItem(PRIVATE_SHOP_KEY, JSON.stringify(map)); } catch (_) { showToast('瀏覽器儲存空間已滿'); }
}
let privateShopCache = null;
function isPrivateShop() { return ui.shopScope === 'private'; }
function getShopList() {
  if (isPrivateShop()) { if (!privateShopCache) privateShopCache = getPrivateShopList(); return privateShopCache; }
  return getActiveTrip().shoppingList;
}
function setShopList(list) {
  if (isPrivateShop()) privateShopCache = list;
  else getActiveTrip().shoppingList = list;
}
function persistShop() {
  if (isPrivateShop()) { savePrivateShopList(privateShopCache || []); render(); }
  else persist();
}

function persist() {
  const ok = collab.broadcastAndPersist(workspace);
  if (fsCloud.isActive()) {
    fsCloud.pushWorkspace(workspace).catch((err) => {
      console.warn('Firestore push failed:', err);
    });
  }
  render();
  if (!ok) showToast('瀏覽器儲存空間已滿，建議刪除部分舊照片');
}

function compressImageFile(file, maxDim = 800, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('讀取照片失敗'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('照片格式不支援'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

async function compressAndUploadImage(file, folder = 'photos', maxDim = 800, quality = 0.72) {
  const dataUrl = await compressImageFile(file, maxDim, quality);
  if (fsCloud.isActive() && navigator.onLine !== false) {
    try {
      return await fsCloud.uploadRoomImage(dataUrl, folder);
    } catch (err) {
      console.warn('Storage upload fallback to data URL:', err);
    }
  }
  return dataUrl;
}

function openPhotoLightbox(photoDataUrl, caption) {
  const modal = document.getElementById('modalOverlay');
  const box = document.getElementById('modalContent');
  box.innerHTML = `
    <div class="ios-sheet-handle"></div>
    <div class="flex items-center justify-between gap-2">
      <h2 class="text-base font-extrabold text-[var(--t-ink)] truncate">${esc(caption || '檢視照片')}</h2>
      <button id="closeModalBtn" class="shrink-0 text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">關閉</button>
    </div>
    <div class="ios-card p-2 overflow-hidden">
      <img src="${photoDataUrl}" alt="${esc(caption)}" class="w-full max-h-[68dvh] object-contain rounded-xl bg-[var(--t-bg)]" />
    </div>
  `;
  modal.classList.remove('hidden');
  document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
  modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
}

function showToast(msg, onUndo = null) {
  const el = document.getElementById('toast');
  clearTimeout(window._tnToast);
  if (typeof onUndo === 'function') {
    el.innerHTML = `<div class="inline-flex items-center justify-center gap-2.5 flex-wrap"><span>${esc(msg)}</span><button id="toastUndoBtn" type="button" class="px-3 py-0.5 rounded-full bg-[var(--t-primary)] text-white text-xs font-extrabold active:scale-95">復原</button></div>`;
    el.classList.remove('hidden');
    document.getElementById('toastUndoBtn').onclick = () => {
      clearTimeout(window._tnToast);
      el.classList.add('hidden');
      onUndo();
    };
    window._tnToast = setTimeout(() => el.classList.add('hidden'), 5500);
    return;
  }
  el.textContent = msg;
  el.classList.remove('hidden');
  window._tnToast = setTimeout(() => el.classList.add('hidden'), 2600);
}

function showConfirmSheet({ title = '請確認', message = '', confirmText = '確定', cancelText = '取消', danger = false } = {}) {
  return new Promise((resolve) => {
    const overlay = document.getElementById('confirmOverlay');
    const content = document.getElementById('confirmContent');
    if (!overlay || !content) { resolve(window.confirm(message || title)); return; }
    content.innerHTML = `
      <div class="ios-sheet-handle"></div>
      <div class="space-y-1.5">
        <h3 class="text-base font-extrabold text-[var(--t-ink)]">${esc(title)}</h3>
        <p class="text-sm text-[var(--t-muted)] leading-relaxed whitespace-pre-line">${esc(message)}</p>
      </div>
      <div class="grid grid-cols-2 gap-2.5 pt-1">
        <button id="cfCancelBtn" type="button" class="py-3 rounded-2xl bg-[var(--t-bg)] text-[var(--t-ink)] text-sm font-extrabold">${esc(cancelText)}</button>
        <button id="cfConfirmBtn" type="button" class="py-3 rounded-2xl text-white text-sm font-extrabold ${danger ? 'bg-[var(--t-danger)]' : 'kyoto-btn-primary'}">${esc(confirmText)}</button>
      </div>
    `;
    overlay.classList.remove('hidden');
    const close = (val) => {
      overlay.classList.add('hidden');
      resolve(val);
    };
    document.getElementById('cfCancelBtn').onclick = () => close(false);
    document.getElementById('cfConfirmBtn').onclick = () => close(true);
    overlay.onclick = (e) => { if (e.target === overlay) close(false); };
  });
}

function resolveLocalKeyword(input) {
  const trimmed = (input || '').trim();
  if (!trimmed) return { display: '', local: '' };
  const profile = getActiveProfile();
  const hit = (profile.quickKeywords || []).find(
    (k) => trimmed.toLowerCase().includes(k.zh.toLowerCase()) || k.zh.toLowerCase().includes(trimmed.toLowerCase())
  );
  return { display: trimmed, local: hit ? hit.local : trimmed, matchedPreset: hit || null };
}

function extractPlaceNameFromGoogleMapsUrl(url) {
  try {
    const match = url.match(/\/maps\/place\/([^/@?]+)/);
    if (match && match[1]) return decodeURIComponent(match[1].replace(/\+/g, ' '));
    const u = new URL(url);
    return u.searchParams.get('q') || u.searchParams.get('query') || '';
  } catch (_) {}
  return '';
}

function parseGoogleMapsShareInput(rawInput) {
  const raw = String(rawInput || '').trim();
  if (!raw) return { url: '', title: '' };
  const urlMatch = raw.match(/https?:\/\/[^\s]+/i);
  const extractedUrl = urlMatch ? urlMatch[0] : '';
  let title = extractedUrl ? extractPlaceNameFromGoogleMapsUrl(extractedUrl) : '';
  if (!title && extractedUrl) {
    const textWithoutUrl = raw.replace(extractedUrl, ' ').trim();
    if (textWithoutUrl) {
      const firstLine = textWithoutUrl.split(/\r?\n/)[0].trim();
      title = firstLine
        .replace(/\s*[·・|｜]\s*Google\s*(Maps|地圖).*$/i, '')
        .replace(/\s*[·・]\s*〒?\d.*$/, '')
        .trim();
    }
  }
  return { url: extractedUrl || raw, title };
}

function buildSpotNavUrl(item, primaryCityName) {
  const profile = getActiveProfile();
  if (item.mapsUrl && /^https?:\/\//i.test(item.mapsUrl)) {
    const extracted = extractPlaceNameFromGoogleMapsUrl(item.mapsUrl);
    if (extracted) return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(extracted)}&travelmode=transit`;
    return item.mapsUrl;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${item.title} ${primaryCityName} ${profile.mapQuery}`.trim())}&travelmode=transit`;
}

function buildSpotViewUrl(item, primaryCityName) {
  const profile = getActiveProfile();
  if (item.mapsUrl && /^https?:\/\//i.test(item.mapsUrl)) return item.mapsUrl;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.title} ${primaryCityName} ${profile.mapQuery}`.trim())}`;
}

function buildDayGoogleMapsRouteUrl(day, startMode = 'spots') {
  const profile = getActiveProfile();
  const trip = getActiveTrip();
  const firstCityKey = day.cities?.[0] || Object.keys(profile.cities)[0] || 'tokyo';
  const primaryCity = getCityInfo(firstCityKey);
  const suffix = `${primaryCity.query} ${profile.mapQuery}`.trim();
  const places = day.items.filter((i) => !i.flight && !i.transit).map((i) => `${i.title} ${suffix}`.trim());
  if (places.length === 0) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(suffix || primaryCity.name)}`;

  if (startMode === 'current') {
    const destination = encodeURIComponent(places[places.length - 1]);
    const waypoints = places.slice(0, -1).map(encodeURIComponent).join('|');
    return `https://www.google.com/maps/dir/?api=1&destination=${destination}${waypoints ? `&waypoints=${waypoints}` : ''}&travelmode=transit`;
  }

  if (startMode === 'hotel' && trip.hotels?.[0]) {
    const ht = trip.hotels[0];
    const origin = encodeURIComponent(`${ht.jpName || ht.name} ${ht.address || ''}`.trim());
    const destination = encodeURIComponent(places[places.length - 1]);
    const waypoints = places.slice(0, -1).map(encodeURIComponent).join('|');
    return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}${waypoints ? `&waypoints=${waypoints}` : ''}&travelmode=transit`;
  }

  if (places.length === 1) return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(places[0])}&travelmode=transit`;
  const origin = encodeURIComponent(places[0]);
  const destination = encodeURIComponent(places[places.length - 1]);
  const waypoints = places.slice(1, -1).map(encodeURIComponent).join('|');
  return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}${waypoints ? `&waypoints=${waypoints}` : ''}&travelmode=transit`;
}

async function ensureWeatherForSelectedDay() {
  const trip = getActiveTrip();
  const profile = getActiveProfile();
  const day = trip.days[ui.selectedDayIdx];
  if (!day) return;
  const fallbackCity = Object.keys(profile.cities)[0] || 'tokyo';
  const keys = day.cities && day.cities.length > 0 ? day.cities : [fallbackCity];
  const dateKey = day.isoDate || 'today';
  const missingKeys = keys.filter((k) => !ui.weatherByCity[`${profile.code}_${k}_${dateKey}`]);
  if (missingKeys.length === 0) {
    updateHeaderClock();
    return;
  }
  await Promise.all(missingKeys.map(async (key) => {
    ui.weatherByCity[`${profile.code}_${key}_${dateKey}`] = await fetchCityWeather(key, workspace.customCities, profile.code, day.isoDate);
  }));
  updateHeaderClock();
  if (ui.activeTab === 'itinerary') render();
}

async function ensureNearbyPlaces(forceRefresh = false) {
  const trip = getActiveTrip();
  const profile = getActiveProfile();
  const day = trip.days[ui.selectedDayIdx];
  if (!day) return;
  const fallbackCity = Object.keys(profile.cities)[0] || 'tokyo';
  const dayCities = day.cities && day.cities.length > 0 ? day.cities : [fallbackCity];
  const activeCityKey = dayCities.includes(ui.selectedNearbyCityKey) ? ui.selectedNearbyCityKey : dayCities[0];
  const cityInfo = getCityInfo(activeCityKey);

  const targetLat = ui.nearbyUseGps && ui.nearbyGps ? ui.nearbyGps.lat : cityInfo.lat;
  const targetLng = ui.nearbyUseGps && ui.nearbyGps ? ui.nearbyGps.lng : cityInfo.lng;
  const useGoogle = Boolean(ui.googlePlacesKey);
  const baseKey = ui.nearbyUseGps && ui.nearbyGps
    ? `gps_${ui.nearbyGps.lat.toFixed(2)}_${ui.nearbyGps.lng.toFixed(2)}`
    : `city_${profile.code}_${activeCityKey}`;
  const cacheKey = useGoogle ? `gp_${baseKey}_${ui.nearbyFilter}` : baseKey;

  if (!forceRefresh && ui.nearbyPlacesByKey[cacheKey]) return;

  ui.nearbyLoading = true;
  ui.nearbyError = '';
  if (ui.activeTab === 'nearby') render();

  if (useGoogle) {
    const res = await fetchGoogleNearbyPlaces(targetLat, targetLng, ui.googlePlacesKey, ui.nearbyFilter);
    ui.nearbyLoading = false;
    if (res.ok) {
      ui.nearbyPlacesByKey[cacheKey] = res.items;
    } else {
      ui.nearbyError = res.error || 'Google Places 查詢失敗';
      if (res.items?.length) ui.nearbyPlacesByKey[cacheKey] = res.items;
    }
  } else {
    const items = await fetchNearbyPlaces(targetLat, targetLng);
    ui.nearbyLoading = false;
    if (Array.isArray(items)) {
      ui.nearbyPlacesByKey[cacheKey] = items;
    }
  }
  if (ui.activeTab === 'nearby') render();
}

function parseTimeMinutes(timeStr) {
  const m = String(timeStr || '').match(/(\d{1,2})\s*[:：]\s*(\d{2})/);
  return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : 99999;
}

// =========================================================================
// TAB 1 (FAR LEFT): DECLUTTERED TRIPS VIEW
// =========================================================================
function buildCountryCityOptionsHtml(countryCode) {
  const prof = getCountryProfile(countryCode);
  return Object.entries(prof.cities).map(([k, c]) => `<option value="${k}">${esc(c.name)}</option>`).join('');
}

function renderTrips() {
  const activeTrip = getActiveTrip();
  const activeProfile = getActiveProfile();
  const cur = getCurrency();

  const totalSpots = (activeTrip.days || []).reduce((s, d) => s + (Array.isArray(d.items) ? d.items.length : 0), 0);
  const totalSpend = (activeTrip.expenses || []).reduce((s, e) => s + getExpenseLocalAmt(e), 0);
  const totalSpendTwd = (activeTrip.expenses || []).reduce((s, e) => s + getExpenseTwd(e), 0);
  const budgetAmt = Number(activeTrip.budgetJpy) || 0;
  const budgetPct = budgetAmt > 0 ? Math.min(100, Math.round((totalSpend / budgetAmt) * 100)) : 0;
  const { transfers: dashTransfers } = calculateSplitSettlements(activeTrip.expenses || [], activeTrip.members || [], activeTrip.exchangeRate);
  const settledMap = activeTrip.settledTransfers || {};
  const unsettledCount = dashTransfers.filter((t) => !settledMap[`${t.from}->${t.to}`]).length;

  let countdownLabel = '';
  let countdownValue = '';
  try {
    const now = new Date();
    const today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const s0 = new Date(`${activeTrip.startDate}T00:00:00`).getTime();
    const e0 = new Date(`${activeTrip.endDate}T00:00:00`).getTime();
    const dayMs = 24 * 60 * 60 * 1000;
    if (!isNaN(s0) && !isNaN(e0)) {
      if (today0 < s0) {
        countdownLabel = '距離出發';
        countdownValue = `還有 ${Math.round((s0 - today0) / dayMs)} 天`;
      } else if (today0 <= e0) {
        countdownLabel = '旅程進行中';
        countdownValue = `第 ${Math.round((today0 - s0) / dayMs) + 1} / ${activeTrip.days.length} 天`;
      } else {
        countdownLabel = '旅程回憶';
        countdownValue = `已完成 ${activeTrip.days.length} 天`;
      }
    }
  } catch (_) {}

  return `
    <!-- Trip Overview Dashboard -->
    <section class="ios-card p-4 space-y-3 border border-[var(--t-primary)]/25">
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0">
          <div class="text-xs font-bold text-[var(--t-muted)]">${esc(countdownLabel || '目前旅程')}</div>
          <div class="text-lg font-extrabold text-[var(--t-ink)] truncate">${activeProfile.flag} ${esc(activeTrip.tripTitle)}</div>
        </div>
        ${countdownValue ? `<span class="shrink-0 text-xs font-extrabold px-2.5 py-1 rounded-full bg-[var(--t-tint)] text-[var(--t-tint-text)]">${esc(countdownValue)}</span>` : ''}
      </div>
      <div class="grid grid-cols-3 gap-2 text-center">
        <div class="p-2.5 rounded-2xl bg-[var(--t-bg)]">
          <div class="text-xs font-bold text-[var(--t-muted)]">已排景點</div>
          <div class="text-base font-extrabold font-mono text-[var(--t-ink)] mt-0.5">${totalSpots}</div>
        </div>
        <div class="p-2.5 rounded-2xl bg-[var(--t-bg)]">
          <div class="text-xs font-bold text-[var(--t-muted)]">累計台幣</div>
          <div class="text-base font-extrabold font-mono text-[var(--t-primary)] mt-0.5">$${fmt(totalSpendTwd)}</div>
        </div>
        <div class="p-2.5 rounded-2xl bg-[var(--t-bg)]">
          <div class="text-xs font-bold text-[var(--t-muted)]">待結清</div>
          <div class="text-base font-extrabold font-mono ${unsettledCount > 0 ? 'text-[var(--t-accent-text)]' : 'text-[var(--t-primary)]'} mt-0.5">${unsettledCount > 0 ? `${unsettledCount} 筆` : '已清 ✓'}</div>
        </div>
      </div>
      ${budgetAmt > 0 ? `
        <div class="space-y-1">
          <div class="flex justify-between text-xs font-bold text-[var(--t-muted)]">
            <span>預算進度</span>
            <span class="font-mono">${esc(cur.symbol)}${fmt(totalSpend)} / ${esc(cur.symbol)}${fmt(budgetAmt)} (${budgetPct}%)</span>
          </div>
          <div class="h-2 rounded-full bg-[var(--t-bg)] overflow-hidden">
            <div class="h-full rounded-full ${totalSpend > budgetAmt ? 'bg-[var(--t-danger)]' : 'bg-[var(--t-primary)]'}" style="width:${budgetPct}%"></div>
          </div>
        </div>
      ` : ''}
    </section>

    <!-- Saved Trips List -->
    <section class="ios-card p-4 space-y-3">
      <div class="flex items-center justify-between">
        <h2 class="text-base font-extrabold text-[var(--t-ink)]">我的旅程（${workspace.trips.length} 趟）</h2>
      </div>
      <div class="space-y-2">
        ${workspace.trips.map((t) => {
          const isCur = t.id === workspace.activeTripId;
          const tp = getCountryProfile(t.countryCode || 'JP');
          return `
            <div class="flex items-center justify-between gap-2 p-3.5 rounded-2xl transition ${
              isCur ? 'bg-[var(--t-tint)] border border-[var(--t-primary)]' : 'bg-[var(--t-bg)]'
            }">
              <button type="button" data-action="switch-trip" data-id="${t.id}" class="text-left flex-1 min-w-0">
                <div class="flex items-center gap-1.5">
                  <span class="text-base font-extrabold text-[var(--t-ink)] truncate">${tp.flag} ${esc(t.tripTitle)}</span>
                  ${isCur ? `<span class="shrink-0 text-xs px-2 py-0.5 rounded-full bg-[var(--t-primary)] text-white font-bold">目前</span>` : ''}
                </div>
                <div class="text-xs font-semibold text-[var(--t-muted)] mt-0.5">
                  ${t.startDate} ～ ${t.endDate} · ${t.days.length} 天 · ${esc(t.currencyCode || tp.currencyCode)}
                </div>
              </button>
              <button type="button" aria-label="刪除旅程" data-action="delete-trip" data-id="${t.id}" class="shrink-0 p-2 rounded-xl bg-[var(--t-danger-bg)] text-[var(--t-danger)]" title="${workspace.trips.length > 1 ? '刪除旅程' : '移除並改為空白新旅程'}">${icon('trash', 16)}</button>
            </div>`;
        }).join('')}
      </div>

      <!-- Two Clean Toggle Buttons instead of stacking two tall forms -->
      <div class="grid grid-cols-2 gap-2 pt-1">
        <button type="button" data-action="toggle-trip-form" data-mode="edit" class="inline-flex items-center justify-center gap-1.5 py-3 rounded-2xl text-sm font-extrabold transition ${
          ui.tripFormMode === 'edit' ? 'kyoto-btn-primary' : 'bg-[var(--t-bg)] text-[var(--t-ink)]'
        }">${icon('edit', 16)}<span>修改目前旅程</span></button>
        <button type="button" data-action="toggle-trip-form" data-mode="create" class="inline-flex items-center justify-center gap-1.5 py-3 rounded-2xl text-sm font-extrabold transition ${
          ui.tripFormMode === 'create' ? 'kyoto-btn-deep' : 'bg-[var(--t-tint)] text-[var(--t-tint-text)]'
        }">${icon('plus', 16)}<span>建立新旅程</span></button>
      </div>
    </section>

    ${ui.tripFormMode === 'edit' ? `
      <form id="editCurrentTripForm" class="ios-card p-4 space-y-3">
        <div class="text-base font-extrabold text-[var(--t-ink)]">修改目前旅程（${activeProfile.flag} ${esc(activeProfile.name)}）</div>
        <div class="space-y-1">
          <label class="block text-xs font-bold text-[var(--t-muted)]">旅程名稱</label>
          <input name="title" type="text" value="${esc(activeTrip.tripTitle)}" required class="w-full px-3.5 py-2.5 ios-input font-semibold" />
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <div class="space-y-1">
            <label class="block text-xs font-bold text-[var(--t-muted)]">出發日期</label>
            <input name="startDate" type="date" value="${activeTrip.startDate}" required class="w-full px-2.5 py-2 ios-input font-mono text-sm" />
          </div>
          <div class="space-y-1">
            <label class="block text-xs font-bold text-[var(--t-muted)]">回程日期</label>
            <input name="endDate" type="date" value="${activeTrip.endDate}" required class="w-full px-2.5 py-2 ios-input font-mono text-sm" />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <div class="space-y-1">
            <label class="block text-xs font-bold text-[var(--t-muted)]">貨幣代碼</label>
            <input name="currencyCode" type="text" value="${esc(cur.code)}" required class="w-full px-3 py-2 ios-input font-mono font-bold uppercase" />
          </div>
          <div class="space-y-1">
            <label class="block text-xs font-bold text-[var(--t-muted)]">總預算（${esc(cur.symbol)}）</label>
            <input name="budgetJpy" type="number" value="${activeTrip.budgetJpy}" required class="w-full px-3 py-2 ios-input font-mono font-bold" />
          </div>
        </div>
        <button type="submit" class="w-full py-3 rounded-2xl kyoto-btn-primary text-sm font-extrabold">儲存設定</button>
      </form>
    ` : ''}

    ${ui.tripFormMode === 'create' ? `
      <form id="createTripForm" class="ios-card p-4 space-y-3">
        <div class="text-base font-extrabold text-[var(--t-ink)]">建立新旅程（支援多國）</div>
        <div>
          <label class="block text-xs font-bold text-[var(--t-muted)] mb-1">目的地國家</label>
          <select id="newTripCountrySelect" name="countryCode" class="w-full px-3 py-2.5 ios-input font-bold">
            ${Object.values(COUNTRY_PROFILES).map((p) => `<option value="${p.code}">${p.flag} ${esc(p.name)}（${p.currencyCode} ${p.currencySymbol}）</option>`).join('')}
          </select>
        </div>
        <input name="title" type="text" placeholder="旅程名稱（例：2027 首爾賞櫻 5 天）" required class="w-full px-3.5 py-2.5 ios-input" />
        <div class="grid grid-cols-2 gap-2.5">
          <div>
            <label class="block text-xs font-bold text-[var(--t-muted)] mb-1">出發日</label>
            <input name="startDate" type="date" value="2027-04-01" required class="w-full px-2.5 py-2 ios-input font-mono text-sm" />
          </div>
          <div>
            <label class="block text-xs font-bold text-[var(--t-muted)] mb-1">回程日</label>
            <input name="endDate" type="date" value="2027-04-06" required class="w-full px-2.5 py-2 ios-input font-mono text-sm" />
          </div>
        </div>
        <div>
          <label class="block text-xs font-bold text-[var(--t-muted)] mb-1">主要城市</label>
          <select id="newTripCitySelect" name="defaultCity" class="w-full px-3 py-2.5 ios-input font-bold">
            ${buildCountryCityOptionsHtml('JP')}
          </select>
        </div>
        <button type="submit" class="w-full py-3 rounded-2xl kyoto-btn-deep text-sm font-extrabold">建立並切換</button>
      </form>
    ` : ''}

    <!-- Export & App Update Strip -->
    <section class="ios-card p-4 space-y-2.5">
      <div class="grid grid-cols-2 gap-2">
        <button type="button" data-action="copy-text-itinerary" class="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[var(--t-bg)] text-[var(--t-ink)] text-xs font-extrabold">${icon('copy', 15)}<span>複製文字行程</span></button>
        <button type="button" data-action="export-expenses-csv" class="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[var(--t-bg)] text-[var(--t-ink)] text-xs font-extrabold">${icon('download', 15)}<span>匯出記帳 CSV</span></button>
      </div>
      <div class="grid grid-cols-3 gap-1.5">
        <button type="button" data-action="export-itinerary-csv" class="inline-flex items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-[var(--t-bg)] text-[var(--t-ink)] text-xs font-extrabold">${icon('download', 14)}<span>匯出行程</span></button>
        <label class="inline-flex items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-[var(--t-tint)] text-[var(--t-tint-text)] text-xs font-extrabold cursor-pointer">
          ${icon('plus', 14)}<span>匯入 CSV</span>
          <input id="importItineraryCsvInput" type="file" accept=".csv,text/csv" class="hidden" />
        </label>
        <button type="button" data-action="download-itinerary-csv-template" class="inline-flex items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-[var(--t-bg)] text-[var(--t-muted)] text-xs font-bold">${icon('checklist', 14)}<span>CSV 範本</span></button>
      </div>
      <button id="preloadTripWeatherBtn" type="button" class="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[var(--t-bg)] text-[var(--t-primary)] text-xs font-extrabold">
        ${icon('sun', 15)}<span>預載整趟 ${activeTrip.days.length} 天天氣（離線可用）</span>
      </button>
      <div class="flex items-center justify-between pt-2.5 border-t border-[var(--t-sep)]">
        <span class="text-xs font-semibold text-[var(--t-muted)]">版本 ${APP_VERSION} · 自動同步 GitHub</span>
        <div class="flex items-center gap-3">
          <button type="button" data-action="open-release-notes" class="text-xs font-bold text-[var(--t-muted)] underline underline-offset-2">更新日誌</button>
          <button id="checkAppUpdateBtn" type="button" class="inline-flex items-center gap-1 text-xs font-extrabold text-[var(--t-primary)]">${icon('refresh', 14)}<span>檢查更新</span></button>
        </div>
      </div>
      ${(() => {
        const st = getLocalStorageUsageInfo();
        const lastExp = Number(localStorage.getItem(LAST_EXPORT_KEY) || 0);
        const needBackupTip = !lastExp || (Date.now() - lastExp > 3 * 24 * 60 * 60 * 1000);
        return `
          <div class="flex items-center justify-between pt-2 border-t border-[var(--t-sep)] text-xs text-[var(--t-muted)]">
            <span>本機空間：${st.mb} MB / 5 MB（${st.pct}%）</span>
            <button id="clearTempCacheBtn" type="button" class="font-bold text-[var(--t-primary)]">清除暫存 (${st.cacheKb} KB)</button>
          </div>
          ${needBackupTip ? `
            <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--t-accent-bg)] text-[var(--t-accent-text)] text-xs font-bold">
              <span>建議定期匯出備份檔存到 iCloud</span>
              <button id="quickExportJsonBtn" type="button" class="shrink-0 px-2.5 py-1 rounded-lg bg-[var(--t-primary)] text-white text-xs font-extrabold">立即備份</button>
            </div>
          ` : ''}`;
      })()}
    </section>
  `;
}

// =========================================================================
// TAB 2: DECLUTTERED ITINERARY VIEW
// =========================================================================
function renderItinerary() {
  const trip = getActiveTrip();
  const profile = getActiveProfile();
  const day = trip.days[ui.selectedDayIdx];
  const fallbackCity = Object.keys(profile.cities)[0] || 'tokyo';
  const dayCityKeys = day.cities && day.cities.length > 0 ? day.cities : [fallbackCity];
  const activeWeatherKey = dayCityKeys.includes(ui.selectedWeatherCityKey) ? ui.selectedWeatherCityKey : dayCityKeys[0];
  const primaryCity = getCityInfo(activeWeatherKey);
  const w = ui.weatherByCity[`${profile.code}_${activeWeatherKey}_${day.isoDate || 'today'}`];
  const routeUrl = buildDayGoogleMapsRouteUrl(day);
  const googleMapsSearchInCity = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${primaryCity.name} 景點 餐廳`)}`;
  const doneCount = day.items.filter((i) => i.done).length;
  const todayDayIdx = getTodayDayIndex(trip);

  return `
    <!-- Compact Day Picker -->
    <div id="dayPickerStrip" class="flex gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
      ${trip.days.map((d, idx) => `
        <button data-action="select-day" data-idx="${idx}" class="shrink-0 px-3 py-2 rounded-2xl text-xs font-bold transition ${
          idx === ui.selectedDayIdx
            ? 'bg-[var(--t-primary)] text-white shadow-sm'
            : 'bg-[var(--t-card)] text-[var(--t-ink)] border border-[var(--t-sep)]'
        }">
          <div class="font-extrabold flex items-center justify-center gap-1">
            <span>Day ${d.dayNumber}</span>
            ${idx === todayDayIdx ? `<span class="text-xs px-1.5 py-0.2 rounded-full ${idx === ui.selectedDayIdx ? 'bg-white/25 text-white' : 'bg-[var(--t-tint)] text-[var(--t-tint-text)]'}">今天</span>` : ''}
          </div>
          <div class="mt-0.5 ${idx === ui.selectedDayIdx ? 'text-white/85' : 'text-[var(--t-muted)]'}">${d.date}(${d.weekday})</div>
        </button>
      `).join('')}
    </div>

    <!-- 1-Tap High-Frequency Travel Shortcuts -->
    <div class="flex gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
      <button type="button" data-action="quick-emergency" class="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-xs font-extrabold text-[var(--t-danger)] shadow-sm active:scale-95 transition">
        ${icon('car', 14)}<span>司機卡</span>
      </button>
      <button type="button" data-action="quick-tickets" class="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-xs font-extrabold text-[var(--t-tint-text)] shadow-sm active:scale-95 transition">
        ${icon('ticket', 14)}<span>票券夾</span>
      </button>
      <button type="button" data-action="quick-phrase" class="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-xs font-extrabold text-[var(--t-accent-text)] shadow-sm active:scale-95 transition">
        ${icon('message', 14)}<span>溝通卡</span>
      </button>
      <button type="button" data-action="quick-ai-route" class="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-full bg-[var(--t-tint)] border border-[var(--t-primary)]/30 text-xs font-extrabold text-[var(--t-tint-text)] shadow-sm active:scale-95 transition">
        ${icon('sparkles', 14)}<span>AI 順路</span>
      </button>
    </div>

    <!-- Ambient Today Overview Card (Cities + Landmark Watermark + Weather + Route) -->
    <section class="ambient-hero-card p-3.5 space-y-2.5">
      <div class="ambient-hero-wm">${getLandmarkWatermarkSvg(profile.code)}</div>
      <div class="relative z-10 flex items-center justify-between gap-2">
        <div class="flex items-center gap-1.5 flex-wrap min-w-0">
          ${dayCityKeys.map((ck) => {
            const info = getCityInfo(ck);
            const isSel = ck === activeWeatherKey;
            return `
              <button type="button" data-action="select-weather-city" data-city="${esc(ck)}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold transition ${
                isSel ? 'bg-[var(--t-tint)] text-[var(--t-tint-text)] border border-[var(--t-primary)]/40' : 'bg-[var(--t-bg)] text-[var(--t-muted)]'
              }">${icon('mapPin', 13)}<span>${esc(info.name)}</span></button>`;
          }).join('')}
          <button type="button" data-action="open-city-picker" class="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-full bg-[var(--t-bg)] text-[var(--t-primary)] text-xs font-bold">${icon('plus', 13)}<span>城市</span></button>
        </div>
        <button type="button" data-action="open-route-options" class="shrink-0 inline-flex items-center gap-1 text-xs font-extrabold text-[var(--t-primary)]">
          <span>整日路線</span>${icon('external', 13)}
        </button>
      </div>

      ${w ? `
        <div class="relative z-10 pt-2 border-t border-[var(--t-sep)] space-y-1.5">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2">
              <span class="text-2xl leading-none weather-icon-float">${w.icon}</span>
              <span class="text-sm font-extrabold text-[var(--t-ink)]">${esc(primaryCity.name)} <span class="font-mono">${esc(w.temp)}</span></span>
            </div>
            <div class="flex items-center gap-1.5">
              <span class="text-xs font-bold px-2 py-0.5 rounded-full bg-[var(--t-bg)] text-[var(--t-muted)]">${esc(day.date)} ${esc(w.sourceLabel || '預報')}</span>
              <span class="text-xs font-extrabold px-2.5 py-0.5 rounded-full ${
                w.rainProb >= 40 ? 'bg-[var(--t-danger-bg)] text-[var(--t-danger)]' : 'bg-[var(--t-tint)] text-[var(--t-tint-text)]'
              }">${w.rainProb >= 40 ? `降雨 ${w.rainProb}% 帶傘` : `降雨 ${w.rainProb}%`}</span>
            </div>
          </div>
          <div class="text-xs text-[var(--t-accent-text)] bg-[var(--t-accent-bg)] px-3 py-2 rounded-xl leading-relaxed">
            ${esc(w.advice)}
          </div>
        </div>
      ` : `
        <div class="relative z-10 pt-2 border-t border-[var(--t-sep)] space-y-2 animate-pulse" aria-label="天氣資料載入中">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <div class="w-7 h-7 rounded-full bg-[var(--t-bg)]"></div>
              <div class="h-4 w-28 rounded-lg bg-[var(--t-bg)]"></div>
            </div>
            <div class="h-5 w-20 rounded-full bg-[var(--t-bg)]"></div>
          </div>
          <div class="h-8 w-full rounded-xl bg-[var(--t-bg)]"></div>
        </div>`}
    </section>

    <!-- Timeline Action Bar -->
    <div class="flex items-center justify-between gap-2 px-0.5 pt-0.5 flex-wrap">
      <h2 class="text-sm font-extrabold text-[var(--t-ink)]">${day.date} 行程（${doneCount}/${day.items.length}）</h2>
      <div class="flex items-center gap-1.5 flex-wrap">
        ${todayDayIdx >= 0 && ui.selectedDayIdx !== todayDayIdx ? `<button type="button" data-action="jump-today" class="inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-1.5 rounded-full bg-[var(--t-tint)] text-[var(--t-tint-text)]">今天</button>` : ''}
        ${doneCount > 0 ? `<button type="button" data-action="toggle-hide-done" class="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-full border transition ${ui.hideDoneSpots ? 'bg-[var(--t-primary)] text-white border-[var(--t-primary)]' : 'bg-[var(--t-card)] border-[var(--t-sep)] text-[var(--t-muted)]'}">${ui.hideDoneSpots ? `已隱藏 ${doneCount}` : '隱藏已完成'}</button>` : ''}
        ${day.items.length > 1 ? `<button type="button" data-action="sort-day-time" class="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-muted)]">${icon('sort', 13)}<span>排序</span></button>` : ''}
        <button type="button" data-action="toggle-add-form" class="inline-flex items-center gap-1 text-xs font-extrabold px-3.5 py-1.5 rounded-full kyoto-btn-primary shadow-sm">
          ${icon('plus', 14)}<span>${ui.showAddForm ? '收起' : '新增行程'}</span>
        </button>
      </div>
    </div>

    <!-- Unified Add Form with iOS Segmented Control (Spot | Transit | Flight) -->
    ${ui.showAddForm ? `
      <section class="ios-card p-4 space-y-3 border-2 border-[var(--t-primary)]">
        <div class="grid grid-cols-3 p-1 rounded-2xl bg-[var(--t-bg)]">
          <button type="button" data-action="set-add-mode" data-mode="spot" class="inline-flex items-center justify-center gap-1 py-2 rounded-xl text-xs font-extrabold transition ${
            ui.addFormMode === 'spot' ? 'bg-[var(--t-card)] text-[var(--t-ink)] shadow-sm' : 'text-[var(--t-muted)]'
          }">${icon('mapPin', 14)}<span>景點餐廳</span></button>
          <button type="button" data-action="set-add-mode" data-mode="transit" class="inline-flex items-center justify-center gap-1 py-2 rounded-xl text-xs font-extrabold transition ${
            ui.addFormMode === 'transit' ? 'bg-[var(--t-card)] text-[var(--t-ink)] shadow-sm' : 'text-[var(--t-muted)]'
          }">${icon('train', 14)}<span>交通列車</span></button>
          <button type="button" data-action="set-add-mode" data-mode="flight" class="inline-flex items-center justify-center gap-1 py-2 rounded-xl text-xs font-extrabold transition ${
            ui.addFormMode === 'flight' ? 'bg-[var(--t-card)] text-[var(--t-ink)] shadow-sm' : 'text-[var(--t-muted)]'
          }">${icon('plane', 14)}<span>機場航班</span></button>
        </div>

        ${ui.addFormMode === 'spot' ? `
          <form id="addSpotForm" class="space-y-2.5">
            <a href="${googleMapsSearchInCity}" target="_blank" rel="noopener" class="flex items-center justify-center gap-1.5 w-full py-2.5 px-3 rounded-xl bg-[var(--t-tint)] text-[var(--t-tint-text)] text-xs font-extrabold">
              ${icon('search', 14)}<span>先開 Google 地圖找「${esc(primaryCity.name)}」複製連結</span>${icon('external', 13)}
            </a>
            <input id="spotMapsUrlInput" name="mapsUrl" type="text" placeholder="貼上 Google 地圖分享文字或短網址（自動帶名稱）" class="w-full px-3.5 py-2.5 ios-input text-sm" />
            <input id="spotTitleInput" name="title" type="text" placeholder="地點名稱（必填）" required class="w-full px-3.5 py-2.5 ios-input font-semibold" />
            <div class="grid grid-cols-2 gap-2">
              <input name="time" type="time" value="15:00" required class="px-3 py-2.5 ios-input font-mono font-bold text-sm" />
              <select name="category" class="px-3 py-2.5 ios-input font-bold text-sm">
                <option>景點</option><option>活動</option><option>美食</option><option>購物</option><option>交通</option><option>住宿</option>
              </select>
            </div>
            <input name="transport" type="text" value="大眾運輸或步行" placeholder="交通方式" class="w-full px-3.5 py-2 ios-input text-sm" />
            <input name="note" type="text" placeholder="備註（選填）" class="w-full px-3.5 py-2 ios-input text-sm" />
            <label class="flex items-center justify-center gap-1.5 w-full py-2.5 px-3 rounded-xl bg-[var(--t-bg)] border border-dashed border-[var(--t-sep)] text-xs font-bold text-[var(--t-muted)] cursor-pointer">
              ${icon('camera', 15)}<span>附加照片（已選 ${ui.pendingSpotPhotos.length} 張）</span>
              <input id="newSpotPhotoInput" type="file" accept="image/*" multiple class="hidden" />
            </label>
            <button type="submit" class="w-full py-3 rounded-2xl kyoto-btn-primary text-sm font-extrabold">加入行程</button>
          </form>
        ` : ui.addFormMode === 'transit' ? `
          <form id="addTransitForm" class="space-y-2.5">
            <div class="grid grid-cols-3 gap-2">
              <select name="transitType" class="px-2.5 py-2.5 ios-input font-bold text-xs">
                <option>新幹線</option><option>特急電車</option><option>地鐵／JR</option><option>高速巴士</option><option>渡輪</option><option>包車接送</option>
              </select>
              <input name="lineName" type="text" placeholder="車次或路線（例：のぞみ 12號）" required class="col-span-2 px-3 py-2.5 ios-input text-sm font-semibold" />
            </div>
            <div class="grid grid-cols-3 gap-1.5">
              <input name="depStation" type="text" placeholder="出發站（例：東京）" required class="px-2.5 py-2 ios-input text-xs font-bold" />
              <input name="depPlatform" type="text" placeholder="月台／乘車處" class="px-2.5 py-2 ios-input text-xs" />
              <input name="depTime" type="time" value="09:30" required class="px-2.5 py-2 ios-input font-mono text-xs font-bold" />
            </div>
            <div class="grid grid-cols-3 gap-1.5">
              <input name="arrStation" type="text" placeholder="抵達站（例：京都）" required class="px-2.5 py-2 ios-input text-xs font-bold" />
              <input name="arrPlatform" type="text" placeholder="出口／月台" class="px-2.5 py-2 ios-input text-xs" />
              <input name="arrTime" type="time" value="11:45" required class="px-2.5 py-2 ios-input font-mono text-xs font-bold" />
            </div>
            <div class="grid grid-cols-2 gap-2">
              <input name="seatInfo" type="text" placeholder="車廂座位（如 7號車 12A）" class="px-3 py-2 ios-input text-sm" />
              <input name="duration" type="text" placeholder="車程（如 約 2 小時 15 分）" class="px-3 py-2 ios-input text-sm" />
            </div>
            <input name="note" type="text" placeholder="備註（如 提前買便當、JR Pass 可搭）" class="w-full px-3 py-2 ios-input text-sm" />
            <button type="submit" class="w-full py-3 rounded-2xl kyoto-btn-primary text-sm font-extrabold">加入交通</button>
          </form>
        ` : `
          <form id="addFlightForm" class="space-y-2.5">
            <div class="grid grid-cols-2 gap-2">
              <input name="flightNo" type="text" placeholder="班機號（如 BR198）" required class="px-3 py-2.5 ios-input font-mono font-bold uppercase text-sm" />
              <input name="airline" type="text" placeholder="航空公司" class="px-3 py-2.5 ios-input text-sm" />
            </div>
            <div class="grid grid-cols-3 gap-1.5">
              <input name="depAirport" type="text" value="TPE 桃園" required class="px-2.5 py-2 ios-input text-xs font-bold" />
              <input name="depTerminal" type="text" value="第 2 航廈" class="px-2.5 py-2 ios-input text-xs" />
              <input name="depTime" type="time" value="08:50" required class="px-2.5 py-2 ios-input font-mono text-xs font-bold" />
            </div>
            <div class="grid grid-cols-3 gap-1.5">
              <input name="arrAirport" type="text" value="${esc(profile.defaultArrAirport)}" required class="px-2.5 py-2 ios-input text-xs font-bold" />
              <input name="arrTerminal" type="text" value="第 1 航廈" class="px-2.5 py-2 ios-input text-xs" />
              <input name="arrTime" type="time" value="13:15" required class="px-2.5 py-2 ios-input font-mono text-xs font-bold" />
            </div>
            <div class="grid grid-cols-2 gap-2">
              <input name="bookingRef" type="text" placeholder="訂位代號（選填）" class="px-3 py-2 ios-input font-mono uppercase text-sm" />
              <input name="note" type="text" placeholder="備註（如報到時間）" class="px-3 py-2 ios-input text-sm" />
            </div>
            <button type="submit" class="w-full py-3 rounded-2xl kyoto-btn-deep text-sm font-extrabold">加入航班</button>
          </form>
        `}
      </section>
    ` : ''}

    <!-- Clean, Airy Itinerary Cards (1 Primary Action + 1 Edit/More Button) -->
    <div class="space-y-2.5">
      ${(() => {
        const visibleEntries = day.items
          .map((item, idx) => ({ item, idx }))
          .filter(({ item }) => !ui.hideDoneSpots || !item.done);
        if (day.items.length === 0) {
          return `<div class="ios-card p-6 text-center text-sm font-semibold text-[var(--t-muted)]">今天還沒有行程，點右上「新增行程」開始規劃。</div>`;
        }
        if (visibleEntries.length === 0) {
          return `
            <div class="ios-card p-6 text-center space-y-2.5">
              <div class="text-sm font-extrabold text-[var(--t-tint-text)]">今天 ${doneCount} 項行程已全部完成！</div>
              <button type="button" data-action="toggle-hide-done" class="px-4 py-2 rounded-full bg-[var(--t-bg)] text-xs font-bold text-[var(--t-ink)]">顯示已完成項目</button>
            </div>`;
        }
        const nextUpId = visibleEntries.find(({ item }) => !item.done)?.item.id || null;
        return visibleEntries.map(({ item, idx }) => {
        const isNextUp = item.id === nextUpId;
        const nextRing = isNextUp ? 'ring-2 ring-[var(--t-primary)]/40 shadow-md' : '';
        if (item.category === '航班' || item.flight) {
          const fl = item.flight || {};
          const statusUrl = `https://www.google.com/search?q=${encodeURIComponent((fl.flightNo || item.title) + ' 航班動態')}`;
          const airportNavUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${fl.depAirport || ''} ${fl.depTerminal || ''}`)}&travelmode=transit`;
          return `
            <article class="ios-card overflow-hidden ${item.done ? 'opacity-60' : nextRing}">
              <div class="bg-[var(--t-deep)] text-white px-4 py-2 flex items-center justify-between gap-2">
                <div class="inline-flex items-center gap-2 font-extrabold text-sm">
                  ${icon('plane', 16)}
                  <span class="font-mono">${esc(fl.flightNo || '航班')}</span>
                  <span class="font-semibold opacity-90">${esc(fl.airline || '')}</span>
                  ${isNextUp ? `<span class="text-xs px-1.5 py-0.5 rounded-full bg-white/25 text-white font-extrabold">下一站</span>` : ''}
                </div>
                <div class="flex items-center gap-2">
                  ${fl.bookingRef ? `<span class="text-xs font-mono px-2 py-0.5 rounded-full bg-white/20">${esc(fl.bookingRef)}</span>` : ''}
                  <button type="button" data-action="toggle-spot-done" data-id="${item.id}" class="w-7 h-7 rounded-full flex items-center justify-center transition ${
                    item.done ? 'bg-white text-black' : 'border border-white/60 text-white'
                  }" title="標記完成">${item.done ? icon('check', 15) : ''}</button>
                </div>
              </div>
              <div class="p-3.5 space-y-2.5">
                <div class="grid grid-cols-3 items-center text-center bg-[var(--t-bg)] py-2.5 px-2 rounded-2xl gap-1">
                  <div class="min-w-0">
                    <div class="text-lg font-extrabold font-mono text-[var(--t-ink)]">${esc(fl.depTime || item.time)}</div>
                    <div class="text-xs font-bold text-[var(--t-ink)] leading-tight break-words">${esc(fl.depAirport || '')}</div>
                    ${fl.depTerminal ? `<div class="text-xs font-semibold text-[var(--t-tint-text)]">${esc(fl.depTerminal)}</div>` : ''}
                  </div>
                  <div class="text-[var(--t-muted)] flex flex-col items-center">${icon('plane', 18)}<span class="text-xs mt-0.5">${esc(item.transport || '直飛')}</span></div>
                  <div class="min-w-0">
                    <div class="text-lg font-extrabold font-mono text-[var(--t-ink)]">${esc(fl.arrTime || '--:--')}</div>
                    <div class="text-xs font-bold text-[var(--t-ink)] leading-tight break-words">${esc(fl.arrAirport || '')}</div>
                    ${fl.arrTerminal ? `<div class="text-xs font-semibold text-[var(--t-tint-text)]">${esc(fl.arrTerminal)}</div>` : ''}
                  </div>
                </div>
                ${item.note ? `<div class="text-xs text-[var(--t-accent-text)] bg-[var(--t-accent-bg)] px-3 py-1.5 rounded-xl">${esc(item.note)}</div>` : ''}
                ${Array.isArray(item.photos) && item.photos.length > 0 ? `
                  <div class="flex gap-2 overflow-x-auto hide-scrollbar">
                    ${item.photos.map((src, pIdx) => `
                      <button type="button" data-action="view-spot-photo" data-id="${item.id}" data-pidx="${pIdx}" class="shrink-0 rounded-xl overflow-hidden border border-[var(--t-sep)]">
                        <img src="${src}" alt="電子機票" class="w-16 h-16 object-cover" />
                      </button>
                    `).join('')}
                  </div>
                ` : ''}
                <div class="flex gap-2 pt-0.5">
                  <a href="${airportNavUrl}" target="_blank" rel="noopener" class="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl kyoto-btn-primary text-sm font-extrabold">${icon('navigation', 15)}<span>導航機場</span></a>
                  <a href="${statusUrl}" target="_blank" rel="noopener" class="inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-xl bg-[var(--t-tint)] text-[var(--t-tint-text)] text-xs font-extrabold">動態</a>
                  <button type="button" data-action="manage-spot" data-type="flight" data-id="${item.id}" data-idx="${idx}" class="inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-xl bg-[var(--t-bg)] text-[var(--t-ink)] text-xs font-bold">${icon('more', 16)}<span>管理</span></button>
                </div>
              </div>
            </article>`;
        }

        if (item.transit) {
          const tr = item.transit;
          const lookupUrl = `https://www.google.com/search?q=${encodeURIComponent(`${tr.depStation || ''} ${tr.arrStation || ''} ${tr.lineName || ''} 時刻表`)}`;
          const stationNavUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${tr.depStation || item.title} ${primaryCity.name}`)}&travelmode=transit`;
          return `
            <article class="ios-card overflow-hidden ${item.done ? 'opacity-60' : nextRing}">
              <div class="bg-[var(--t-primary)] text-white px-4 py-2 flex items-center justify-between gap-2">
                <div class="inline-flex items-center gap-2 font-extrabold text-sm min-w-0">
                  ${icon('train', 16)}
                  <span class="shrink-0 text-xs px-2 py-0.5 rounded-full bg-white/20">${esc(tr.transitType || '交通')}</span>
                  <span class="truncate">${esc(tr.lineName || item.title)}</span>
                  ${isNextUp ? `<span class="shrink-0 text-xs px-1.5 py-0.5 rounded-full bg-white/25 text-white font-extrabold">下一站</span>` : ''}
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  ${tr.seatInfo ? `<span class="text-xs font-mono px-2 py-0.5 rounded-full bg-white/20">${esc(tr.seatInfo)}</span>` : ''}
                  <button type="button" data-action="toggle-spot-done" data-id="${item.id}" class="w-7 h-7 rounded-full flex items-center justify-center transition ${
                    item.done ? 'bg-white text-black' : 'border border-white/60 text-white'
                  }" title="標記完成">${item.done ? icon('check', 15) : ''}</button>
                </div>
              </div>
              <div class="p-3.5 space-y-2.5">
                <div class="grid grid-cols-3 items-center text-center bg-[var(--t-bg)] py-2.5 px-2 rounded-2xl gap-1">
                  <div class="min-w-0">
                    <div class="text-lg font-extrabold font-mono text-[var(--t-ink)]">${esc(tr.depTime || item.time)}</div>
                    <div class="text-xs font-bold text-[var(--t-ink)] leading-tight break-words">${esc(tr.depStation || '')}</div>
                    ${tr.depPlatform ? `<div class="text-xs font-semibold text-[var(--t-tint-text)]">${esc(tr.depPlatform)}</div>` : ''}
                  </div>
                  <div class="text-[var(--t-muted)] flex flex-col items-center">${icon('train', 18)}<span class="text-xs mt-0.5">${esc(item.transport || '乘車')}</span></div>
                  <div class="min-w-0">
                    <div class="text-lg font-extrabold font-mono text-[var(--t-ink)]">${esc(tr.arrTime || '--:--')}</div>
                    <div class="text-xs font-bold text-[var(--t-ink)] leading-tight break-words">${esc(tr.arrStation || '')}</div>
                    ${tr.arrPlatform ? `<div class="text-xs font-semibold text-[var(--t-tint-text)]">${esc(tr.arrPlatform)}</div>` : ''}
                  </div>
                </div>
                ${item.note ? `<div class="text-xs text-[var(--t-accent-text)] bg-[var(--t-accent-bg)] px-3 py-1.5 rounded-xl">${esc(item.note)}</div>` : ''}
                ${Array.isArray(item.photos) && item.photos.length > 0 ? `
                  <div class="flex gap-2 overflow-x-auto hide-scrollbar">
                    ${item.photos.map((src, pIdx) => `
                      <button type="button" data-action="view-spot-photo" data-id="${item.id}" data-pidx="${pIdx}" class="shrink-0 rounded-xl overflow-hidden border border-[var(--t-sep)]">
                        <img src="${src}" alt="車票截圖" class="w-16 h-16 object-cover" />
                      </button>
                    `).join('')}
                  </div>
                ` : ''}
                <div class="flex gap-2 pt-0.5">
                  <a href="${stationNavUrl}" target="_blank" rel="noopener" class="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl kyoto-btn-primary text-sm font-extrabold">${icon('navigation', 15)}<span>導航出發站</span></a>
                  <a href="${lookupUrl}" target="_blank" rel="noopener" class="inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-xl bg-[var(--t-tint)] text-[var(--t-tint-text)] text-xs font-extrabold">時刻</a>
                  <button type="button" data-action="manage-spot" data-type="transit" data-id="${item.id}" data-idx="${idx}" class="inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-xl bg-[var(--t-bg)] text-[var(--t-ink)] text-xs font-bold">${icon('more', 16)}<span>管理</span></button>
                </div>
              </div>
            </article>`;
        }

        const navUrl = buildSpotNavUrl(item, primaryCity.name);
        const subLine = [item.transport, item.note].filter(Boolean).join(' · ');

        return `
          <article class="ios-card p-3.5 space-y-2.5 ${item.done ? 'opacity-60' : nextRing}">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5 text-xs flex-wrap">
                  <span class="font-mono font-extrabold text-[var(--t-tint-text)] bg-[var(--t-tint)] px-2 py-0.5 rounded-full">${esc(item.time)}</span>
                  <span class="font-semibold text-[var(--t-muted)]">${esc(item.category)}</span>
                  ${isNextUp ? `<span class="text-xs font-extrabold px-2 py-0.5 rounded-full bg-[var(--t-primary)] text-white">下一站</span>` : ''}
                </div>
                <h3 class="text-base font-extrabold text-[var(--t-ink)] leading-snug mt-1 ${item.done ? 'line-through' : ''}">${esc(item.title)}</h3>
                ${subLine ? `<p class="text-xs font-medium text-[var(--t-muted)] mt-0.5 line-clamp-2">${esc(subLine)}</p>` : ''}
              </div>
              <button type="button" data-action="toggle-spot-done" data-id="${item.id}" class="shrink-0 w-8 h-8 rounded-full flex items-center justify-center border-2 transition ${
                item.done ? 'bg-[var(--t-primary)] border-[var(--t-primary)] text-white' : 'border-[var(--t-sep)] bg-[var(--t-bg)] text-transparent'
              }" title="標記已完成">${icon('check', 16)}</button>
            </div>

            ${Array.isArray(item.photos) && item.photos.length > 0 ? `
              <div class="flex gap-2 overflow-x-auto hide-scrollbar">
                ${item.photos.map((src, pIdx) => `
                  <button type="button" data-action="view-spot-photo" data-id="${item.id}" data-pidx="${pIdx}" class="shrink-0 rounded-xl overflow-hidden border border-[var(--t-sep)]">
                    <img src="${src}" alt="${esc(item.title)}" class="w-16 h-16 object-cover" />
                  </button>
                `).join('')}
              </div>
            ` : ''}

            <div class="flex items-center gap-2 pt-0.5">
              <a href="${navUrl}" target="_blank" rel="noopener" class="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl kyoto-btn-primary text-sm font-extrabold">
                ${icon('navigation', 15)}<span>Google 地圖導航</span>
              </a>
              ${profile.extraNavEngine ? `
                <a href="${profile.extraNavEngine.buildUrl(`${item.title} ${primaryCity.name}`)}" target="_blank" rel="noopener" class="py-2.5 px-2.5 rounded-xl bg-[var(--t-tint)] text-[var(--t-tint-text)] text-xs font-extrabold shrink-0">Naver</a>
              ` : ''}
              <button type="button" data-action="manage-spot" data-type="spot" data-id="${item.id}" data-idx="${idx}" class="inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-xl bg-[var(--t-bg)] text-[var(--t-ink)] text-xs font-bold shrink-0">
                ${icon('more', 16)}<span>管理</span>
              </button>
            </div>
          </article>`;
        }).join('');
      })()}
    </div>
  `;
}

// =========================================================================
// TAB 3: DECLUTTERED SHOPPING & PRICE COMPARE
// =========================================================================
function renderShopping() {
  const trip = getActiveTrip();
  const profile = getActiveProfile();
  const cur = getCurrency();
  privateShopCache = null;
  const shopList = getShopList();
  const priv = isPrivateShop();
  const sharedCount = trip.shoppingList.length;
  const privateCount = getPrivateShopList().length;
  const resolved = resolveLocalKeyword(ui.priceKeyword);
  const taxFreeThreshold = profile.taxFreeThreshold || 0;
  const taxFreePending = shopList.filter((i) => i.taxFree && !i.bought).reduce((s, i) => s + (Number(i.targetPriceJpy) || 0), 0);
  const taxFreePct = taxFreeThreshold > 0 ? Math.min(100, Math.round((taxFreePending / taxFreeThreshold) * 100)) : 0;

  return `
    <!-- Compact Search & Price Redirect -->
    <section class="ios-card p-3.5 space-y-2.5">
      <div class="flex gap-2">
        <div class="relative flex-1">
          <input id="priceKeywordInput" type="text" value="${esc(ui.priceKeyword)}" placeholder="搜尋${esc(profile.name)}商品比價..." class="w-full pl-3.5 pr-3 py-2.5 ios-input text-sm font-semibold" />
        </div>
        ${ui.priceKeyword ? `<button data-action="clear-keyword" class="px-3 rounded-xl bg-[var(--t-bg)] text-[var(--t-muted)] text-xs font-bold">清除</button>` : ''}
        <button type="button" data-action="quick-ai-translate" class="shrink-0 inline-flex items-center gap-1 px-3 py-2.5 rounded-xl bg-[var(--t-tint)] border border-[var(--t-primary)]/30 text-[var(--t-tint-text)] text-xs font-extrabold active:scale-95 transition">
          ${icon('sparkles', 14)}<span>翻標籤</span>
        </button>
      </div>
      <div class="flex gap-1.5 overflow-x-auto hide-scrollbar">
        ${(profile.quickKeywords || []).slice(0, 6).map((k) => `
          <button data-action="pick-keyword" data-kw="${esc(k.zh)}" class="shrink-0 text-xs px-3 py-1.5 rounded-full font-bold transition ${
            ui.priceKeyword.trim() === k.zh ? 'bg-[var(--t-accent-bg)] text-[var(--t-accent-text)] border border-[var(--t-accent-border)]' : 'bg-[var(--t-bg)] text-[var(--t-ink)]'
          }">${esc(k.zh)}</button>
        `).join('')}
      </div>
      ${resolved.display ? `
        <div class="p-3 rounded-2xl bg-[var(--t-bg)] space-y-2">
          <div class="flex items-center justify-between gap-2 text-xs">
            <span class="font-bold text-[var(--t-tint-text)] truncate">${esc(resolved.local)}</span>
            <button data-action="quick-add-from-search" class="shrink-0 px-3 py-1 rounded-full kyoto-btn-primary font-extrabold">加入清單</button>
          </div>
          <div class="grid grid-cols-2 gap-1.5">
            ${profile.pricePlatforms.map((p) => `
              <a href="${p.buildUrl(resolved.local)}" target="_blank" rel="noopener" class="flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--t-card)] border border-[var(--t-sep)] text-xs font-extrabold text-[var(--t-ink)]">
                <span class="truncate">${esc(p.name)}</span>${icon('external', 12)}
              </a>
            `).join('')}
          </div>
        </div>
      ` : ''}
    </section>

    ${taxFreeThreshold > 0 ? `
      <section class="ios-card px-4 py-3 space-y-1.5">
        <div class="flex justify-between items-center text-xs font-bold">
          <span class="text-[var(--t-ink)]">退稅試算（滿 ${cur.symbol}${fmt(taxFreeThreshold)}）</span>
          <span class="font-mono ${taxFreePending >= taxFreeThreshold ? 'text-[var(--t-tint-text)]' : 'text-[var(--t-muted)]'}">
            ${taxFreePending >= taxFreeThreshold ? `已達標 ${cur.symbol}${fmt(taxFreePending)}` : `差 ${cur.symbol}${fmt(taxFreeThreshold - taxFreePending)}`}
          </span>
        </div>
        <div class="h-2 rounded-full bg-[var(--t-bg)] overflow-hidden">
          <div class="h-full rounded-full ${taxFreePending >= taxFreeThreshold ? 'bg-[var(--t-primary)]' : 'bg-[var(--t-accent-text)]'}" style="width:${taxFreePct}%"></div>
        </div>
      </section>
    ` : ''}

    <div class="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[var(--t-card)] border border-[var(--t-sep)]">
      <button data-action="shop-scope" data-scope="shared" class="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-sm font-extrabold ${!priv ? 'bg-[var(--t-primary)] text-white' : 'text-[var(--t-ink)]'}">${icon('users', 15)}<span>共享清單（${sharedCount}）</span></button>
      <button data-action="shop-scope" data-scope="private" class="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-sm font-extrabold ${priv ? 'bg-[var(--t-primary)] text-white' : 'text-[var(--t-ink)]'}">${icon('lock', 15)}<span>私人清單（${privateCount}）</span></button>
    </div>
    ${priv ? `<div class="flex items-start gap-1.5 px-3 py-2 rounded-xl bg-[var(--t-accent-bg)] text-[var(--t-accent-text)] text-xs font-bold leading-relaxed">${icon('lock', 14)}<span>只存在這支手機，不會同步、分享或出現在旅伴的清單中（換手機或清除瀏覽器資料會消失）。</span></div>` : ''}

    <div class="flex items-center justify-between px-0.5">
      <h2 class="text-sm font-extrabold text-[var(--t-ink)]">${priv ? '私人購買清單' : '共享購買清單'}（${shopList.length}）</h2>
      <button data-action="toggle-add-shopping" class="inline-flex items-center gap-1 text-xs font-extrabold px-3.5 py-1.5 rounded-full kyoto-btn-primary">
        ${icon('plus', 14)}<span>${ui.showAddShopping ? '收起' : '新增商品'}</span>
      </button>
    </div>

    ${ui.showAddShopping ? `
      <form id="addShoppingForm" class="ios-card p-4 space-y-2.5">
        <input name="name" type="text" placeholder="商品名稱（可註明幫誰買）" required class="w-full px-3.5 py-2.5 ios-input text-sm" />
        <div class="grid grid-cols-2 gap-2">
          <input name="price" type="number" step="any" placeholder="預估${esc(cur.name)} (${esc(cur.symbol)})" required class="px-3 py-2.5 ios-input font-mono text-sm" />
          <input name="store" type="text" placeholder="預計店家" class="px-3 py-2.5 ios-input text-sm" />
        </div>
        <button type="submit" class="w-full py-3 rounded-2xl kyoto-btn-primary text-sm font-extrabold">加入清單</button>
      </form>
    ` : ''}

    <div class="space-y-2.5">
      ${shopList.length === 0 ? `<div class="ios-card p-6 text-center text-sm text-[var(--t-muted)]">${priv ? '尚無私人待買商品，例如送給旅伴的驚喜禮物。' : '尚無待買商品。'}</div>` : ''}
      ${shopList.map((item) => {
        const kw = item.jpKeyword || resolveLocalKeyword(item.name).local;
        const p0 = profile.pricePlatforms[0];
        return `
          <div class="ios-card p-3.5 space-y-2.5">
            <div class="flex items-start justify-between gap-2">
              <label class="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
                <input type="checkbox" data-action="toggle-bought" data-id="${item.id}" ${item.bought ? 'checked' : ''} class="mt-0.5 w-6 h-6 accent-[var(--t-primary)] shrink-0" />
                <div class="${item.bought ? 'line-through opacity-55' : ''} min-w-0">
                  <div class="text-base font-extrabold text-[var(--t-ink)]">${esc(item.name)}</div>
                  <div class="text-xs font-semibold text-[var(--t-muted)] font-mono mt-0.5">
                    ${esc(cur.symbol)}${fmt(item.targetPriceJpy)}（台幣 $${fmt(toTwd(item.targetPriceJpy))}）· ${esc(item.store || '當地通路')}
                  </div>
                </div>
              </label>
              <button data-action="edit-item" data-type="shopping" data-id="${item.id}" class="shrink-0 p-2 rounded-xl bg-[var(--t-bg)] text-[var(--t-muted)]">${icon('edit', 15)}</button>
            </div>
            <div class="flex items-center justify-between gap-2 pt-2 border-t border-[var(--t-sep)]">
              <a href="${p0.buildUrl(kw)}" target="_blank" rel="noopener" class="inline-flex items-center gap-1 text-xs font-bold text-[var(--t-primary)]">${icon('search', 13)}<span>${esc(p0.name)} 查價</span></a>
              <div class="flex items-center gap-1.5">
                ${priv ? '' : item.bought && !item.transferred ? `<button data-action="transfer-expense" data-id="${item.id}" class="px-3 py-1.5 rounded-xl kyoto-btn-primary text-xs font-extrabold">轉入記帳</button>` : item.transferred ? `<span class="text-xs font-bold text-[var(--t-tint-text)]">已記帳</span>` : ''}
                <button aria-label="刪除商品" data-action="delete-shopping" data-id="${item.id}" class="p-1.5 rounded-xl bg-[var(--t-danger-bg)] text-[var(--t-danger)]">${icon('trash', 14)}</button>
              </div>
            </div>
          </div>`;
      }).join('')}
    </div>
  `;
}

// =========================================================================
// TAB 4: DECLUTTERED EXPENSES & CURRENCY
// =========================================================================
function renderExpenses() {
  const trip = getActiveTrip();
  const profile = getActiveProfile();
  const cur = getCurrency();
  const totalAmt = trip.expenses.reduce((s, e) => s + getExpenseLocalAmt(e), 0);
  const totalTwd = trip.expenses.reduce((s, e) => s + getExpenseTwd(e), 0);
  const budgetPct = Math.min(100, Math.round((totalAmt / (trip.budgetJpy || 1)) * 100));
  const { transfers } = calculateSplitSettlements(trip.expenses, trip.members, trip.exchangeRate);
  const defAmt = profile.defaultConvAmount || 100;
  const tfRate = profile.taxFreeRate || 0;
  const tfCalc = tfRate > 0 ? Math.round(defAmt / (1 + tfRate / 100)) : 0;

  return `
    <!-- Clean Total Spend + Category Bars + Split Settlement -->
    <section class="ios-card p-4 space-y-3">
      <div class="flex items-start justify-between gap-2">
        <div>
          <div class="text-xs font-bold text-[var(--t-muted)]">累計花費（預算 ${esc(cur.symbol)}${fmt(trip.budgetJpy)}）</div>
          <div class="text-xl font-extrabold font-mono text-[var(--t-ink)] mt-0.5">
            ${esc(cur.symbol)}${fmt(totalAmt)} <span class="text-sm text-[var(--t-primary)]">台幣 $${fmt(totalTwd)}</span>
          </div>
        </div>
        <button data-action="refresh-rate" class="shrink-0 inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-full bg-[var(--t-bg)] text-[var(--t-muted)]">
          ${icon('refresh', 12)}<span>1 ${cur.code}=${trip.exchangeRate}</span>
        </button>
      </div>

      <div class="h-2.5 rounded-full bg-[var(--t-bg)] overflow-hidden">
        <div class="h-full rounded-full ${totalAmt > (trip.budgetJpy || 0) ? 'bg-[var(--t-danger)]' : 'bg-[var(--t-primary)]'}" style="width:${budgetPct}%"></div>
      </div>

      ${(() => {
        if (totalAmt <= 0) return '';
        const byCat = {};
        trip.expenses.forEach((e) => { byCat[e.category || '其他'] = (byCat[e.category || '其他'] || 0) + getExpenseLocalAmt(e); });
        return `
          <div class="pt-2.5 border-t border-[var(--t-sep)] space-y-1.5">
            ${Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([cat, amt]) => {
              const pct = Math.round((amt / totalAmt) * 100);
              return `
                <div class="flex items-center gap-2 text-xs">
                  <span class="w-10 font-bold text-[var(--t-ink)] shrink-0">${esc(cat)}</span>
                  <div class="flex-1 h-2 rounded-full bg-[var(--t-bg)] overflow-hidden"><div class="h-full rounded-full bg-[var(--t-primary)]" style="width:${pct}%"></div></div>
                  <span class="font-mono text-[var(--t-muted)] shrink-0">${pct}%</span>
                </div>`;
            }).join('')}
          </div>`;
      })()}

      ${(() => {
        if (trip.expenses.length === 0) return '';
        const paidMap = {};
        trip.expenses.forEach((e) => {
          const who = e.paidBy || trip.members[0] || '我';
          paidMap[who] = (paidMap[who] || 0) + getExpenseTwd(e);
        });
        const entries = Object.entries(paidMap).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
        if (entries.length === 0) return '';
        return `
          <div class="pt-2.5 border-t border-[var(--t-sep)] flex flex-wrap items-center gap-1.5">
            <span class="text-xs font-extrabold text-[var(--t-muted)] mr-0.5">每人已付</span>
            ${entries.map(([who, twd]) => `
              <span class="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-[var(--t-bg)] text-[var(--t-ink)]">
                <span>${esc(who)}</span>
                <span class="font-mono text-[var(--t-primary)]">$${fmt(twd)}</span>
              </span>
            `).join('')}
          </div>`;
      })()}

      ${transfers.length > 0 ? `
        <div class="pt-2.5 border-t border-[var(--t-sep)] space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-extrabold text-[var(--t-muted)]">旅伴分帳結算（點右側可標記已結清）</span>
            <button type="button" data-action="copy-settlements" class="inline-flex items-center gap-1 text-xs font-extrabold text-[var(--t-primary)]">${icon('copy', 12)}<span>複製結算</span></button>
          </div>
          ${transfers.map((t) => {
            const skey = `${t.from}->${t.to}`;
            const isSettled = Boolean(trip.settledTransfers?.[skey]);
            return `
              <div class="flex justify-between items-center gap-2 text-xs font-bold px-3 py-2 rounded-xl transition ${
                isSettled ? 'bg-[var(--t-bg)] text-[var(--t-muted)] opacity-75' : 'bg-[var(--t-accent-bg)] text-[var(--t-accent-text)]'
              }">
                <span class="${isSettled ? 'line-through' : ''}">${esc(t.from)} ➜ ${esc(t.to)}</span>
                <div class="flex items-center gap-2 shrink-0">
                  <span class="font-mono ${isSettled ? 'line-through' : 'text-[var(--t-tint-text)]'}">${esc(cur.symbol)}${fmt(t.amountJpy)}（$${fmt(toTwd(t.amountJpy))}）</span>
                  <button type="button" data-action="toggle-settled" data-key="${esc(skey)}" class="px-2 py-0.5 rounded-full text-xs font-extrabold ${
                    isSettled ? 'bg-[var(--t-primary)] text-white' : 'bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-ink)]'
                  }">${isSettled ? '已結清 ✓' : '標記'}</button>
                </div>
              </div>`;
          }).join('')}
        </div>
      ` : ''}
    </section>

    <!-- Three Clean Action Buttons (Keep Forms Collapsed Until Needed) -->
    <div class="grid grid-cols-3 gap-2">
      <button type="button" data-action="toggle-add-expense" class="inline-flex items-center justify-center gap-1 py-3 rounded-2xl text-xs font-extrabold shadow-sm transition ${
        ui.showAddExpense ? 'bg-[var(--t-tint)] text-[var(--t-tint-text)] border border-[var(--t-primary)]' : 'kyoto-btn-primary'
      }">${icon('plus', 15)}<span>${ui.showAddExpense ? '收起' : '記一筆'}</span></button>
      <button type="button" data-action="quick-ai-receipt" class="inline-flex items-center justify-center gap-1 py-3 rounded-2xl text-xs font-extrabold bg-[var(--t-tint)] text-[var(--t-tint-text)] border border-[var(--t-primary)]/30 shadow-sm active:scale-95 transition">
        ${icon('camera', 15)}<span>拍收據</span>
      </button>
      <button type="button" data-action="toggle-converter" class="inline-flex items-center justify-center gap-1 py-3 rounded-2xl text-xs font-extrabold border border-[var(--t-sep)] transition ${
        ui.showConverter ? 'bg-[var(--t-tint)] text-[var(--t-tint-text)] border-[var(--t-primary)]' : 'bg-[var(--t-card)] text-[var(--t-ink)]'
      }">${icon('exchange', 15)}<span>匯率</span></button>
    </div>

    ${ui.showConverter ? `
      <section class="ios-card p-4 space-y-3">
        <div class="flex items-center justify-between text-xs">
          <span class="font-extrabold text-[var(--t-ink)]">1 ${esc(cur.code)} = 台幣</span>
          <input id="rateInput" type="number" step="0.0001" value="${trip.exchangeRate}" class="w-24 px-2.5 py-1 rounded-xl ios-input font-mono font-extrabold text-right" />
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <div>
            <label class="block text-xs font-bold text-[var(--t-muted)] mb-1">${esc(cur.name)} (${esc(cur.symbol)})</label>
            <input id="convLocal" type="number" step="any" value="${defAmt}" class="w-full px-3 py-2.5 ios-input font-mono text-base font-extrabold" />
          </div>
          <div>
            <label class="block text-xs font-bold text-[var(--t-tint-text)] mb-1">台幣 ($)</label>
            <input id="convTwd" type="number" step="any" value="${toTwd(defAmt)}" class="w-full px-3 py-2.5 rounded-[14px] border border-[var(--t-primary)] bg-[var(--t-tint)] text-[var(--t-tint-text)] font-mono text-base font-extrabold" />
          </div>
        </div>
        <div id="taxFreeCalcText" class="text-xs font-bold text-[var(--t-accent-text)] bg-[var(--t-accent-bg)] px-3 py-2 rounded-xl font-mono">
          ${tfRate > 0 ? `退稅約 ${tfRate}%：${esc(cur.symbol)}${fmt(tfCalc)} ≈ 台幣 $${fmt(toTwd(tfCalc))}` : esc(profile.travelTips.tipping)}
        </div>
      </section>
    ` : ''}

    ${ui.showAddExpense ? `
      <form id="addExpenseForm" class="ios-card p-4 space-y-2.5">
        <input name="title" type="text" placeholder="花費項目（例：午餐、交通票、網卡）" required class="w-full px-3.5 py-2.5 ios-input text-sm" />
        <div class="grid grid-cols-3 gap-2">
          <select id="addExpCurrency" name="inputCurrency" class="px-2.5 py-2.5 ios-input font-bold text-xs">
            <option value="LOCAL">${esc(cur.code)} (${esc(cur.symbol)})</option>
            <option value="TWD">台幣 (TWD)</option>
          </select>
          <input id="addExpAmount" name="amount" type="number" step="any" placeholder="輸入金額" required class="col-span-2 px-3 py-2.5 ios-input font-mono font-bold text-sm" />
        </div>
        <div id="addExpPreview" class="text-xs font-mono font-bold text-[var(--t-muted)] px-1 hidden"></div>
        <div class="grid grid-cols-2 gap-2">
          <select name="category" class="px-3 py-2.5 ios-input font-bold text-sm">
            <option>美食</option><option>交通</option><option>購物</option><option>住宿</option><option>門票</option><option>伴手禮</option>
          </select>
          <select name="payment" class="px-3 py-2.5 ios-input font-bold text-sm">
            ${(profile.paymentOptions || ['現金', '信用卡']).map((pm) => `<option>${esc(pm)}</option>`).join('')}
          </select>
        </div>
        <select name="paidBy" class="w-full px-3 py-2.5 ios-input font-bold text-sm">
          ${trip.members.map((m) => `<option value="${esc(m)}" ${m === trip.currentUser ? 'selected' : ''}>${esc(m)}先付</option>`).join('')}
        </select>
        <div class="flex flex-wrap items-center gap-2 text-xs font-bold text-[var(--t-ink)]">
          <span>分攤：</span>
          ${trip.members.map((m) => `
            <label class="flex items-center gap-1 cursor-pointer bg-[var(--t-bg)] px-2.5 py-1 rounded-full">
              <input type="checkbox" name="splitBetween" value="${esc(m)}" checked class="w-4 h-4 accent-[var(--t-primary)]" />
              <span>${esc(m)}</span>
            </label>
          `).join('')}
        </div>
        <button type="submit" class="w-full py-3 rounded-2xl kyoto-btn-primary text-sm font-extrabold">儲存花費</button>
      </form>
    ` : ''}

    <!-- Expense History -->
    <div class="space-y-2">
      ${(() => {
        const filteredExpenses = trip.expenses.slice().reverse().filter((e) => {
          const memberOk = ui.expenseFilterMember === '全部' || e.paidBy === ui.expenseFilterMember || (Array.isArray(e.splitBetween) && e.splitBetween.includes(ui.expenseFilterMember));
          const catOk = ui.expenseFilterCat === '全部' || e.category === ui.expenseFilterCat;
          return memberOk && catOk;
        });
        const expCats = ['全部', '美食', '交通', '購物', '住宿', '門票', '伴手禮'];
        return `
          <div class="flex items-center justify-between px-0.5">
            <span class="text-sm font-extrabold text-[var(--t-ink)]">消費明細（${filteredExpenses.length}/${trip.expenses.length}）</span>
            ${trip.expenses.length > 0 ? `<button type="button" data-action="export-expenses-csv" class="inline-flex items-center gap-1 text-xs font-extrabold text-[var(--t-primary)]">${icon('download', 13)}<span>匯出 Excel</span></button>` : ''}
          </div>
          ${trip.expenses.length > 0 ? `
            <div class="grid grid-cols-2 gap-2">
              <select id="expFilterMemberSel" class="px-2.5 py-2 ios-input text-xs font-bold">
                <option value="全部" ${ui.expenseFilterMember === '全部' ? 'selected' : ''}>全部成員</option>
                ${trip.members.map((m) => `<option value="${esc(m)}" ${ui.expenseFilterMember === m ? 'selected' : ''}>相關：${esc(m)}</option>`).join('')}
              </select>
              <select id="expFilterCatSel" class="px-2.5 py-2 ios-input text-xs font-bold">
                ${expCats.map((c) => `<option value="${c}" ${ui.expenseFilterCat === c ? 'selected' : ''}>${c === '全部' ? '全部分類' : c}</option>`).join('')}
              </select>
            </div>
          ` : ''}
          ${filteredExpenses.length === 0 ? `<div class="ios-card p-6 text-center text-sm text-[var(--t-muted)]">${trip.expenses.length === 0 ? '尚無花費紀錄。' : '此篩選條件下無花費紀錄。'}</div>` : ''}
          ${filteredExpenses.map((e) => {
            const splitList = Array.isArray(e.splitBetween) && e.splitBetween.length > 0 ? e.splitBetween : [e.paidBy || '我'];
            const splitDesc = splitList.length === 1 && splitList[0] === (e.paidBy || '我')
              ? '獨付'
              : splitList.length === trip.members.length && trip.members.length > 1
                ? `全體 ${splitList.length} 人平分`
                : `${splitList.length} 人平分（${splitList.join('、')}）`;
            return `
              <div class="ios-card p-3.5 flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="text-sm font-extrabold text-[var(--t-ink)] truncate">${esc(e.title)}</div>
                  <div class="text-xs text-[var(--t-muted)] mt-0.5">${esc(e.date)} · ${esc(e.category)} · ${esc(e.paidBy || '我')}先付</div>
                  <div class="text-xs font-semibold text-[var(--t-tint-text)] mt-0.5 truncate">${esc(splitDesc)}</div>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <div class="text-right font-mono">
                    ${e.inputCurrency === 'TWD' ? `
                      <div class="text-sm font-extrabold text-[var(--t-primary)]">台幣 $${fmt(getExpenseTwd(e))}</div>
                      <div class="text-xs text-[var(--t-muted)]">≈ ${esc(cur.symbol)}${fmt(e.amountJpy)}</div>
                    ` : `
                      <div class="text-sm font-extrabold text-[var(--t-ink)]">${esc(cur.symbol)}${fmt(e.amountJpy)}</div>
                      <div class="text-xs text-[var(--t-muted)]">$${fmt(getExpenseTwd(e))}</div>
                    `}
                  </div>
                  <button data-action="edit-item" data-type="expense" data-id="${e.id}" class="p-2 rounded-xl bg-[var(--t-bg)] text-[var(--t-muted)]">${icon('edit', 14)}</button>
                  <button aria-label="刪除花費" data-action="delete-expense" data-id="${e.id}" class="p-2 rounded-xl bg-[var(--t-danger-bg)] text-[var(--t-danger)]">${icon('trash', 14)}</button>
                </div>
              </div>`;
          }).join('')}`;
      })()}
    </div>
  `;
}

// =========================================================================
// TAB 5: DECLUTTERED NEARBY EXPLORER
// =========================================================================
function renderNearby() {
  const trip = getActiveTrip();
  const profile = getActiveProfile();
  const day = trip.days[ui.selectedDayIdx];
  const fallbackCity = Object.keys(profile.cities)[0] || 'tokyo';
  const dayCities = day.cities && day.cities.length > 0 ? day.cities : [fallbackCity];
  const activeCityKey = dayCities.includes(ui.selectedNearbyCityKey) ? ui.selectedNearbyCityKey : dayCities[0];
  const cityInfo = getCityInfo(activeCityKey);

  const usingGps = Boolean(ui.nearbyUseGps && ui.nearbyGps);
  const useGoogle = Boolean(ui.googlePlacesKey);
  const baseKey = usingGps
    ? `gps_${ui.nearbyGps.lat.toFixed(2)}_${ui.nearbyGps.lng.toFixed(2)}`
    : `city_${profile.code}_${activeCityKey}`;
  const cacheKey = useGoogle ? `gp_${baseKey}_${ui.nearbyFilter}` : baseKey;
  const liveList = ui.nearbyPlacesByKey[cacheKey];
  const presetList = !usingGps && !useGoogle && profile.nearbyPresets?.[activeCityKey] ? profile.nearbyPresets[activeCityKey] : [];
  const cityList = Array.isArray(liveList) && liveList.length > 0 ? liveList : presetList;
  const filtered = cityList.filter((p) => {
    const catOk = useGoogle || ui.nearbyFilter === '全部' || p.type === ui.nearbyFilter;
    const openOk = !ui.nearbyOpenOnly || p.openNow !== false;
    return catOk && openOk;
  });

  const quickMaps = (profile.nearbyQuickSearches || []).map((m) => ({
    label: m.label.replace(/^[^\u4e00-\u9fffA-Za-z0-9]+/, '').trim(),
    url: usingGps
      ? `https://www.google.com/maps/search/${encodeURIComponent(m.q)}/@${ui.nearbyGps.lat},${ui.nearbyGps.lng},15z`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${m.q} ${cityInfo.name} ${profile.mapQuery}`.trim())}`
  }));

  return `
    <!-- Location Source Bar: GPS vs Day Cities + Google API Setting -->
    <div class="flex items-center justify-between gap-1.5">
      <div class="flex gap-1.5 overflow-x-auto hide-scrollbar min-w-0">
        <button type="button" data-action="use-gps-nearby" class="shrink-0 inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-extrabold transition ${
          usingGps ? 'bg-[var(--t-primary)] text-white shadow-sm' : 'bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]'
        }">${icon('navigation', 13)}<span>${usingGps ? '目前位置 ✓' : '目前位置 (GPS)'}</span></button>
        ${dayCities.map((ck) => `
          <button data-action="select-nearby-city" data-city="${esc(ck)}" class="shrink-0 inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-extrabold transition ${
            !usingGps && ck === activeCityKey ? 'bg-[var(--t-primary)] text-white shadow-sm' : 'bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-ink)]'
          }">${icon('mapPin', 13)}<span>${esc(getCityInfo(ck).name)}</span></button>
        `).join('')}
      </div>
      <button type="button" data-action="toggle-google-key" aria-label="設定 Google 店家 API 金鑰" class="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-extrabold bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-ink)]">
        <span class="w-2 h-2 rounded-full ${useGoogle ? 'bg-[var(--t-primary)]' : 'bg-[var(--t-sep)]'}"></span>
        <span>Google</span>
      </button>
    </div>

    ${ui.showGoogleKeyForm ? `
      <form id="googlePlacesKeyForm" class="ios-card p-3.5 space-y-2 border border-[var(--t-primary)]">
        <div class="text-xs font-extrabold text-[var(--t-ink)]">Google Places API (New) 金鑰設定</div>
        <p class="text-xs text-[var(--t-muted)] leading-relaxed">
          填入後可即時顯示 Google 地圖星等評分與營業狀態；建議在 Google Cloud 後台限制僅允許本網域與 Places API (New)。
        </p>
        <div class="flex gap-2">
          <input name="apiKey" type="text" value="${esc(ui.googlePlacesKey)}" placeholder="貼上 Google Maps API Key (AIza...)" class="flex-1 px-3 py-2 ios-input text-xs font-mono" />
          <button type="submit" class="px-3.5 py-2 rounded-xl kyoto-btn-primary text-xs font-extrabold shrink-0">儲存</button>
          ${ui.googlePlacesKey ? `<button id="clearGoogleKeyBtn" type="button" class="px-2.5 py-2 rounded-xl bg-[var(--t-danger-bg)] text-[var(--t-danger)] text-xs font-bold shrink-0">清除</button>` : ''}
        </div>
      </form>
    ` : ''}

    ${ui.nearbyError ? `
      <div class="px-3.5 py-2.5 rounded-2xl bg-[var(--t-danger-bg)] text-[var(--t-danger)] text-xs font-bold">
        Google Places 錯誤：${esc(ui.nearbyError)}
      </div>
    ` : ''}

    <section class="ios-card p-3.5 space-y-2.5">
      <div class="text-sm font-extrabold text-[var(--t-ink)]">
        在 Google 地圖搜尋「${usingGps ? '目前定位' : esc(cityInfo.name)}」附近
      </div>
      <div class="grid grid-cols-2 gap-2">
        ${quickMaps.map((m) => `
          <a href="${m.url}" target="_blank" rel="noopener" class="inline-flex items-center justify-between py-2.5 px-3 rounded-xl bg-[var(--t-tint)] text-[var(--t-tint-text)] text-xs font-extrabold">
            <span class="truncate">${esc(m.label)}</span>${icon('external', 13)}
          </a>
        `).join('')}
      </div>
    </section>

    <div class="flex items-center justify-between gap-2">
      <div class="flex gap-1.5 overflow-x-auto hide-scrollbar">
        ${['全部', '餐廳', '咖啡', '藥妝', '景點'].map((cat) => `
          <button data-action="nearby-filter" data-cat="${cat}" class="shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition ${
            ui.nearbyFilter === cat ? 'bg-[var(--t-primary)] text-white' : 'bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-ink)]'
          }">${cat}</button>
        `).join('')}
      </div>
      <div class="flex items-center gap-2 shrink-0">
        ${useGoogle ? `
          <label class="flex items-center gap-1 text-xs font-bold text-[var(--t-ink)] cursor-pointer">
            <input id="openOnlyCheckbox" type="checkbox" ${ui.nearbyOpenOnly ? 'checked' : ''} class="w-4 h-4 accent-[var(--t-primary)]" />營業中
          </label>
        ` : ''}
        <button type="button" data-action="refresh-nearby" class="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-muted)]">
          ${icon('refresh', 12)}<span>重整</span>
        </button>
      </div>
    </div>

    ${ui.nearbyLoading ? `
      <div class="space-y-2.5 animate-pulse" aria-label="搜尋附近店家中">
        ${[1, 2, 3].map(() => `
          <div class="ios-card p-3.5 space-y-2.5">
            <div class="flex items-start justify-between gap-2">
              <div class="space-y-1.5 flex-1">
                <div class="h-4 w-2/3 rounded-lg bg-[var(--t-bg)]"></div>
                <div class="h-3 w-1/2 rounded-lg bg-[var(--t-bg)]"></div>
              </div>
              <div class="h-5 w-14 rounded-full bg-[var(--t-bg)]"></div>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div class="h-9 rounded-xl bg-[var(--t-bg)]"></div>
              <div class="h-9 rounded-xl bg-[var(--t-bg)]"></div>
            </div>
          </div>`).join('')}
      </div>
    ` : filtered.length === 0 ? `
      <div class="ios-card p-6 text-center text-sm text-[var(--t-muted)]">
        「${usingGps ? '目前定位' : esc(cityInfo.name)}」目前查無此分類資料，可使用上方 Google 地圖搜尋。
      </div>
    ` : `
      <div class="space-y-2.5">
        ${filtered.map((p) => {
          const dest = p.lat && p.lng ? `${p.lat},${p.lng}` : `${p.name} ${cityInfo.name} ${profile.mapQuery}`.trim();
          const navUrl = p.mapsUrl || `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}&travelmode=walking`;
          return `
            <div class="ios-card p-3.5 space-y-2.5">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <div class="text-base font-extrabold text-[var(--t-ink)]">${esc(p.name)}</div>
                  <div class="text-xs font-semibold text-[var(--t-muted)] mt-0.5">
                    ${p.rating ? `${esc(p.rating)} · ` : ''}步行約 ${p.walkMin} 分${p.distM ? ` (${p.distM}m)` : ''}${p.price && p.price !== p.type ? ` · ${esc(p.price)}` : ''}
                  </div>
                </div>
                ${p.openNow === true
                  ? `<span class="shrink-0 text-xs font-extrabold px-2 py-0.5 rounded-full bg-[var(--t-tint)] text-[var(--t-tint-text)]">營業中</span>`
                  : p.openNow === false
                    ? `<span class="shrink-0 text-xs font-extrabold px-2 py-0.5 rounded-full bg-[var(--t-danger-bg)] text-[var(--t-danger)]">已打烊</span>`
                    : `<span class="shrink-0 text-xs font-extrabold px-2 py-0.5 rounded-full bg-[var(--t-tint)] text-[var(--t-tint-text)]">${esc(p.type)}</span>`
                }
              </div>
              <div class="grid grid-cols-2 gap-2">
                <a href="${navUrl}" target="_blank" rel="noopener" class="inline-flex items-center justify-center gap-1 py-2.5 rounded-xl kyoto-btn-primary text-xs font-extrabold">${icon('navigation', 14)}<span>馬上導航</span></a>
                <button data-action="add-nearby-spot" data-id="${esc(p.id)}" data-cache="${esc(cacheKey)}" data-city="${esc(activeCityKey)}" class="inline-flex items-center justify-center gap-1 py-2.5 rounded-xl bg-[var(--t-bg)] text-[var(--t-ink)] text-xs font-extrabold">${icon('plus', 14)}<span>加入 Day ${day.dayNumber}</span></button>
              </div>
            </div>`;
        }).join('')}
      </div>
    `}
  `;
}

// =========================================================================
// TRAVEL TOOLBOX MODAL (Replaces cluttered header buttons with clean 2x3 flat-icon grid)
// =========================================================================
function openToolboxModal() {
  const modal = document.getElementById('modalOverlay');
  const box = document.getElementById('modalContent');
  const profile = getActiveProfile();
  const trip = getActiveTrip();
  const packedCount = (trip.packingList || []).filter((i) => i.packed).length;
  const totalPack = (trip.packingList || []).length;

  box.innerHTML = `
    <div class="ios-sheet-handle"></div>
    <div class="flex items-center justify-between">
      <h2 class="text-lg font-extrabold text-[var(--t-ink)]">旅途工具箱</h2>
      <button id="closeModalBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">關閉</button>
    </div>

    <button type="button" id="tbAiAssistant" class="w-full ios-card p-4 flex items-center justify-between text-left active:scale-[0.99] transition border-2 border-[var(--t-primary)]/40 bg-[var(--t-tint)]/45">
      <div class="flex items-center gap-3">
        <div class="w-11 h-11 rounded-2xl bg-[var(--t-primary)] text-white flex items-center justify-center shrink-0 shadow-sm">${icon('sparkles', 22)}</div>
        <div>
          <div class="text-base font-extrabold text-[var(--t-ink)]">AI 旅遊助手（Gemini）</div>
          <div class="text-xs text-[var(--t-muted)]">拍菜單／藥妝翻譯・收據自動記帳・訂房信匯入</div>
        </div>
      </div>
      <span class="text-xs font-extrabold text-[var(--t-primary)] shrink-0">開啟 ›</span>
    </button>

    <div class="space-y-1.5">
      <div class="text-xs font-extrabold text-[var(--t-muted)] px-1">旅途急用與常用</div>
      <div class="grid grid-cols-3 gap-2">
        <button type="button" id="tbPhrase" class="ios-card p-3 text-center space-y-1.5 active:scale-[0.98] transition">
          <div class="w-10 h-10 mx-auto rounded-2xl bg-[var(--t-accent-bg)] text-[var(--t-accent-text)] flex items-center justify-center">${icon('message', 20)}</div>
          <div class="text-xs font-extrabold text-[var(--t-ink)]">${esc(profile.phraseLabel)}</div>
        </button>

        <button type="button" id="tbEmergency" class="ios-card p-3 text-center space-y-1.5 active:scale-[0.98] transition">
          <div class="w-10 h-10 mx-auto rounded-2xl bg-[var(--t-danger-bg)] text-[var(--t-danger)] flex items-center justify-center">${icon('car', 20)}</div>
          <div class="text-xs font-extrabold text-[var(--t-ink)]">司機卡／緊急</div>
        </button>

        <button type="button" id="tbTickets" class="ios-card p-3 text-center space-y-1.5 active:scale-[0.98] transition">
          <div class="w-10 h-10 mx-auto rounded-2xl bg-[var(--t-tint)] text-[var(--t-tint-text)] flex items-center justify-center">${icon('ticket', 20)}</div>
          <div class="text-xs font-extrabold text-[var(--t-ink)]">常用票券夾</div>
        </button>
      </div>
    </div>

    <div class="space-y-1.5">
      <div class="text-xs font-extrabold text-[var(--t-muted)] px-1">行前準備與分享</div>
      <div class="grid grid-cols-2 gap-2">
        <button type="button" id="tbPacking" class="ios-card p-3.5 text-left flex items-center gap-2.5 active:scale-[0.98] transition">
          <div class="w-9 h-9 rounded-xl bg-[var(--t-bg)] text-[var(--t-tint-text)] flex items-center justify-center shrink-0">${icon('checklist', 18)}</div>
          <div class="min-w-0">
            <div class="text-xs font-extrabold text-[var(--t-ink)]">出發行李單</div>
            <div class="text-xs text-[var(--t-muted)]">已備妥 ${packedCount}/${totalPack}</div>
          </div>
        </button>

        <button type="button" id="tbCollab" class="ios-card p-3.5 text-left flex items-center gap-2.5 active:scale-[0.98] transition">
          <div class="w-9 h-9 rounded-xl bg-[var(--t-tint)] text-[var(--t-primary)] flex items-center justify-center shrink-0">${icon('users', 18)}</div>
          <div class="min-w-0">
            <div class="text-xs font-extrabold text-[var(--t-ink)]">共同編輯</div>
            <div class="text-xs text-[var(--t-muted)]">同步與備份</div>
          </div>
        </button>

        <button type="button" id="tbCopyLine" class="ios-card p-3.5 text-left flex items-center gap-2.5 active:scale-[0.98] transition">
          <div class="w-9 h-9 rounded-xl bg-[var(--t-bg)] text-[var(--t-ink)] flex items-center justify-center shrink-0">${icon('copy', 18)}</div>
          <div class="min-w-0">
            <div class="text-xs font-extrabold text-[var(--t-ink)]">複製貼 LINE</div>
            <div class="text-xs text-[var(--t-muted)]">純文字行程</div>
          </div>
        </button>

        <button type="button" id="tbPrintPdf" class="ios-card p-3.5 text-left flex items-center gap-2.5 active:scale-[0.98] transition">
          <div class="w-9 h-9 rounded-xl bg-[var(--t-bg)] text-[var(--t-tint-text)] flex items-center justify-center shrink-0">${icon('download', 18)}</div>
          <div class="min-w-0">
            <div class="text-xs font-extrabold text-[var(--t-ink)]">列印／存 PDF</div>
            <div class="text-xs text-[var(--t-muted)]">長輩友善排版</div>
          </div>
        </button>
      </div>
    </div>

    <!-- Country Travel Tips neatly inside Toolbox -->
    <section class="ios-card p-4 space-y-1.5 text-xs text-[var(--t-ink)] leading-relaxed">
      <div class="font-extrabold text-sm text-[var(--t-tint-text)] flex items-center gap-1.5 pb-1">
        ${icon('info', 16)}<span>${profile.flag} ${esc(profile.name)}實用須知</span>
      </div>
      <div><strong>插座電壓：</strong>${esc(profile.travelTips.voltage)}</div>
      <div><strong>小費文化：</strong>${esc(profile.travelTips.tipping)}</div>
      <div><strong>在地提醒：</strong>${esc(profile.travelTips.localTip)}</div>
    </section>

    <button type="button" id="tbReleaseNotes" class="w-full ios-card px-4 py-3 flex items-center justify-between text-xs font-bold text-[var(--t-ink)] active:scale-[0.99] transition">
      <span class="inline-flex items-center gap-1.5">${icon('sparkles', 15)}<span>版本更新日誌 (Release Notes)</span></span>
      <span class="font-mono font-extrabold text-[var(--t-primary)]">${APP_VERSION} ›</span>
    </button>
  `;

  modal.classList.remove('hidden');
  document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
  modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
  document.getElementById('tbPhrase').onclick = () => openPhraseModal(null);
  document.getElementById('tbEmergency').onclick = () => openEmergencyModal(null);
  document.getElementById('tbTickets').onclick = openTicketsModal;
  document.getElementById('tbPacking').onclick = openPackingModal;
  document.getElementById('tbCollab').onclick = openCollabModal;
  document.getElementById('tbCopyLine').onclick = () => { modal.classList.add('hidden'); copyPlainTextItinerary(); };
  document.getElementById('tbPrintPdf').onclick = () => { modal.classList.add('hidden'); openPrintableItinerary(); };
  document.getElementById('tbAiAssistant').onclick = () => openAiAssistantModal('');
  document.getElementById('tbReleaseNotes').onclick = openReleaseNotesModal;
}

function openAiAssistantModal(focusSection = '') {
  const modal = document.getElementById('modalOverlay');
  const box = document.getElementById('modalContent');
  const trip = getActiveTrip();
  const day = trip.days[ui.selectedDayIdx] || trip.days[0];
  const dayCities = (day?.cities || []).map((ck) => getCityInfo(ck).name);

  box.innerHTML = `
    <div class="ios-sheet-handle"></div>
    <div class="flex items-center justify-between">
      <h2 class="text-lg font-extrabold text-[var(--t-ink)] inline-flex items-center gap-1.5">${icon('sparkles', 18)}<span>AI 旅遊助手</span></h2>
      <button id="closeModalBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">關閉</button>
    </div>

    ${!fsCloud.isSignedIn() ? `
      <div class="ios-card p-4 space-y-3 text-center">
        <p class="text-sm font-bold text-[var(--t-ink)]">請先登入帳號後使用 AI 旅遊助手</p>
        <p class="text-xs text-[var(--t-muted)]">為了保護 Gemini API 金鑰，AI 請求會透過 Firebase Cloud Functions 驗證登入狀態。</p>
        <button id="aiGoLoginBtn" type="button" class="w-full py-2.5 rounded-xl kyoto-btn-deep text-sm font-extrabold">前往登入</button>
      </div>
    ` : `
      <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[var(--t-tint)]/70 text-xs font-bold text-[var(--t-tint-text)]">
        <span>僅限旅遊群組成員使用</span>
        <span id="aiQuotaBadge" class="font-mono">每日上限 20 次</span>
      </div>

      <section id="aiSecTranslate" class="ios-card p-4 space-y-2.5 ${focusSection === 'translate' ? 'border-2 border-[var(--t-primary)]' : ''}">
        <div class="text-sm font-extrabold text-[var(--t-ink)]">1. 拍照翻菜單／藥妝標籤</div>
        <div class="grid grid-cols-2 gap-1.5">
          <label class="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[var(--t-bg)] border border-[var(--t-sep)] text-xs font-extrabold text-[var(--t-ink)] cursor-pointer">
            <span>翻譯菜單</span>
            <input id="aiMenuFileInput" type="file" accept="image/*" class="hidden" />
          </label>
          <label class="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[var(--t-bg)] border border-[var(--t-sep)] text-xs font-extrabold text-[var(--t-ink)] cursor-pointer">
            <span>翻譯藥妝包裝</span>
            <input id="aiMedicineFileInput" type="file" accept="image/*" class="hidden" />
          </label>
        </div>
        <div id="aiTranslateResult" class="hidden text-xs leading-relaxed text-[var(--t-ink)] bg-[var(--t-bg)] p-3 rounded-xl whitespace-pre-wrap"></div>
      </section>

      <section id="aiSecReceipt" class="ios-card p-4 space-y-2.5 ${focusSection === 'receipt' ? 'border-2 border-[var(--t-primary)]' : ''}">
        <div class="text-sm font-extrabold text-[var(--t-ink)]">2. 收據拍照自動記帳</div>
        <label class="block w-full text-center py-2.5 rounded-xl kyoto-btn-primary text-xs font-extrabold cursor-pointer">
          選擇／拍攝收據照片
          <input id="aiReceiptFileInput" type="file" accept="image/*" class="hidden" />
        </label>
        <div id="aiReceiptResult" class="hidden space-y-2 pt-2 border-t border-[var(--t-sep)]"></div>
      </section>

      <section id="aiSecEmail" class="ios-card p-4 space-y-2.5 ${focusSection === 'email' ? 'border-2 border-[var(--t-primary)]' : ''}">
        <div class="text-sm font-extrabold text-[var(--t-ink)]">3. 貼上訂房信／機票確認信自動匯入</div>
        <textarea id="aiEmailInput" rows="4" placeholder="貼上訂房確認信、機票行程單或餐廳預約文字..." class="w-full px-3 py-2.5 ios-input text-xs leading-relaxed"></textarea>
        <button id="aiParseBtn" type="button" class="w-full py-2.5 rounded-xl bg-[var(--t-bg)] border border-[var(--t-sep)] text-[var(--t-ink)] text-sm font-extrabold">AI 解析並預覽</button>
        <div id="aiParseResult" class="hidden space-y-2 pt-2 border-t border-[var(--t-sep)]"></div>
      </section>

      <section id="aiSecRoute" class="ios-card p-4 space-y-2.5 ${focusSection === 'route' ? 'border-2 border-[var(--t-primary)]' : ''}">
        <div class="text-sm font-extrabold text-[var(--t-ink)]">4. 檢查 Day ${day?.dayNumber || 1} 路線順路度</div>
        <p class="text-xs text-[var(--t-muted)]">目前日期：${esc(day?.date || '')}（${esc(dayCities.join('、') || '未指定城市')}）· 共 ${(day?.items || []).length} 個項目</p>
        <button id="aiCheckRouteBtn" type="button" class="w-full py-2.5 rounded-xl bg-[var(--t-tint)] text-[var(--t-tint-text)] border border-[var(--t-primary)]/30 text-sm font-extrabold">檢查今天順路度</button>
        <div id="aiRouteResult" class="hidden text-xs leading-relaxed text-[var(--t-ink)] bg-[var(--t-bg)] p-3 rounded-xl whitespace-pre-wrap"></div>
      </section>
    `}
  `;

  modal.classList.remove('hidden');
  document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
  modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
  if (focusSection) {
    const idMap = { translate: 'aiSecTranslate', receipt: 'aiSecReceipt', email: 'aiSecEmail', route: 'aiSecRoute' };
    const target = document.getElementById(idMap[focusSection] || '');
    if (target) setTimeout(() => { try { target.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_) {} }, 80);
  }

  const goLogin = document.getElementById('aiGoLoginBtn');
  if (goLogin) goLogin.onclick = openCollabModal;

  const updateQuotaBadge = (remaining) => {
    const badge = document.getElementById('aiQuotaBadge');
    if (badge && typeof remaining === 'number') {
      badge.textContent = `今日剩餘 ${remaining} 次`;
    }
  };

  const handleTranslateFile = async (file, mode) => {
    if (!file) return;
    const out = document.getElementById('aiTranslateResult');
    if (out) {
      out.classList.remove('hidden');
      out.textContent = mode === 'medicine' ? 'AI 正在辨識藥妝包裝...' : 'AI 正在翻譯菜單...';
    }
    try {
      const dataUrl = await compressImageFile(file, 1280, 0.8);
      const res = await fsCloud.callTranslatePhoto(dataUrl, mode);
      updateQuotaBadge(res.remainingQuota);
      if (out) out.textContent = res.result || '無法辨識圖片文字';
    } catch (err) {
      console.warn('translatePhoto failed:', err);
      const msg = err?.message || '翻譯失敗，請稍後再試';
      if (out) out.textContent = msg;
      showToast(msg);
    }
  };

  const menuInput = document.getElementById('aiMenuFileInput');
  if (menuInput) menuInput.onchange = (e) => handleTranslateFile(e.target.files?.[0], 'menu');
  const medInput = document.getElementById('aiMedicineFileInput');
  if (medInput) medInput.onchange = (e) => handleTranslateFile(e.target.files?.[0], 'medicine');

  const receiptInput = document.getElementById('aiReceiptFileInput');
  if (receiptInput) {
    receiptInput.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const out = document.getElementById('aiReceiptResult');
      if (out) {
        out.classList.remove('hidden');
        out.innerHTML = `<div class="text-xs text-[var(--t-muted)]">AI 正在辨識收據金額與品項...</div>`;
      }
      try {
        const cur = getCurrency();
        const dataUrl = await compressImageFile(file, 1280, 0.82);
        const data = await fsCloud.callParseReceipt(dataUrl, cur.code);
        updateQuotaBadge(data.remainingQuota);
        const amt = Number(data.amount) || 0;
        const currency = String(data.currency || cur.code).toUpperCase();
        const cat = String(data.category || '其他');
        if (out) {
          out.innerHTML = `
            <div class="text-xs bg-[var(--t-bg)] p-3 rounded-xl space-y-1">
              <div><strong>店名／摘要：</strong>${esc(data.title || '消費')}</div>
              <div><strong>金額：</strong><span class="font-mono font-extrabold">${esc(currency)} ${fmt(amt)}</span>${data.taxFree ? '（免稅）' : ''}</div>
              <div><strong>分類：</strong>${esc(cat)}</div>
              ${data.date ? `<div><strong>日期：</strong>${esc(data.date)}</div>` : ''}
              ${data.note ? `<div><strong>備註：</strong>${esc(data.note)}</div>` : ''}
            </div>
            <button id="aiApplyReceiptBtn" type="button" class="w-full py-2.5 rounded-xl kyoto-btn-deep text-xs font-extrabold">一鍵加入記帳</button>
          `;
          document.getElementById('aiApplyReceiptBtn').onclick = () => {
            const isTwd = currency === 'TWD';
            const rate = Number(trip.exchangeRate) || 1;
            const amountJpy = isTwd ? Math.round(amt / rate) : amt;
            const expDate = data.date ? `${Number(data.date.slice(5, 7))}/${Number(data.date.slice(8, 10))}` : (day?.date || '');
            const me = fsCloud.isSignedIn() ? fsCloud.getDisplayName() : (trip.currentUser || trip.members[0] || '我');
            trip.expenses.push({
              id: `ex-ai-${Date.now()}`,
              date: expDate,
              title: data.title || '收據消費',
              category: cat,
              amountJpy,
              inputCurrency: isTwd ? 'TWD' : currency,
              inputAmount: amt,
              payment: '現金',
              paidBy: me,
              splitBetween: [me],
              updatedAt: Date.now()
            });
            modal.classList.add('hidden');
            persist();
            showToast(`已新增記帳「${data.title || '收據消費'}」`);
          };
        }
      } catch (err) {
        console.warn('parseReceipt failed:', err);
        const msg = err?.message || '收據辨識失敗，請稍後再試';
        if (out) out.innerHTML = `<div class="text-xs font-bold text-[var(--t-danger)]">${esc(msg)}</div>`;
        showToast(msg);
      }
    };
  }

  const parseBtn = document.getElementById('aiParseBtn');
  if (parseBtn) {
    parseBtn.onclick = async () => {
      const text = (document.getElementById('aiEmailInput')?.value || '').trim();
      const out = document.getElementById('aiParseResult');
      if (!text) { showToast('請先貼上確認信文字'); return; }
      parseBtn.disabled = true;
      parseBtn.textContent = 'AI 解析中...';
      try {
        const data = await fsCloud.callParseBookingEmail(text);
        updateQuotaBadge(data.remainingQuota);
        if (out) {
          out.classList.remove('hidden');
          const typeLabel = data.type === 'flight' ? '航班' : data.type === 'hotel' ? '住宿' : '景點／預約';
          out.innerHTML = `
            <div class="text-xs bg-[var(--t-bg)] p-3 rounded-xl space-y-1">
              <div><strong>類型：</strong>${esc(typeLabel)}</div>
              <div><strong>標題：</strong>${esc(data.title || '')}</div>
              ${data.date ? `<div><strong>日期：</strong>${esc(data.date)}${data.endDate ? ` ～ ${esc(data.endDate)}` : ''}</div>` : ''}
              ${data.time ? `<div><strong>時間：</strong>${esc(data.time)}${data.arrTime ? ` → ${esc(data.arrTime)}` : ''}</div>` : ''}
              ${data.address ? `<div><strong>地址：</strong>${esc(data.address)}</div>` : ''}
              ${data.phone ? `<div><strong>電話：</strong>${esc(data.phone)}</div>` : ''}
              ${data.bookingRef ? `<div><strong>訂位代號：</strong>${esc(data.bookingRef)}</div>` : ''}
              ${data.note ? `<div><strong>備註：</strong>${esc(data.note)}</div>` : ''}
            </div>
            <button id="aiApplyParsedBtn" type="button" class="w-full py-2.5 rounded-xl kyoto-btn-deep text-xs font-extrabold">一鍵加入${esc(typeLabel)}</button>
          `;
          document.getElementById('aiApplyParsedBtn').onclick = () => {
            if (data.type === 'hotel') {
              if (!Array.isArray(trip.hotels)) trip.hotels = [];
              trip.hotels.push({
                id: `ht-${Date.now()}`,
                name: data.title || '新住宿',
                jpName: data.localName || '',
                address: data.address || '',
                phone: data.phone || '',
                dates: data.date && data.endDate ? `${data.date.slice(5)}–${data.endDate.slice(5)}` : (data.date || '')
              });
              modal.classList.add('hidden');
              persist();
              showToast(`已新增住宿「${data.title}」`);
              return;
            }
            let targetIdx = ui.selectedDayIdx;
            if (data.date) {
              const found = trip.days.findIndex((d) => d.isoDate === data.date);
              if (found >= 0) targetIdx = found;
            }
            const targetDay = trip.days[targetIdx] || day;
            const newItem = {
              id: `it-ai-${Date.now()}`,
              time: data.time || '10:00',
              title: data.title || '新項目',
              category: data.type === 'flight' ? '航班' : '景點',
              transport: '',
              note: [data.bookingRef ? `訂位代號：${data.bookingRef}` : '', data.note || ''].filter(Boolean).join('｜'),
              mapsUrl: data.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(data.address)}` : '',
              photos: [],
              addedBy: fsCloud.getDisplayName(),
              updatedAt: Date.now()
            };
            if (data.type === 'flight') {
              newItem.flight = {
                flightNo: data.flightNo || '',
                airline: data.airline || '',
                depAirport: data.depAirport || '',
                depTerminal: '',
                depTime: data.time || '',
                arrAirport: data.arrAirport || '',
                arrTerminal: '',
                arrTime: data.arrTime || '',
                bookingRef: data.bookingRef || ''
              };
            }
            targetDay.items.push(newItem);
            targetDay.items.sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
            ui.selectedDayIdx = targetIdx;
            modal.classList.add('hidden');
            persist();
            showToast(`已匯入「${newItem.title}」至 Day ${targetDay.dayNumber}`);
          };
        }
      } catch (err) {
        console.warn('parseBookingEmail failed:', err);
        showToast(err?.message || 'AI 解析失敗，請稍後再試');
      } finally {
        parseBtn.disabled = false;
        parseBtn.textContent = 'AI 解析並預覽';
      }
    };
  }

  const routeBtn = document.getElementById('aiCheckRouteBtn');
  if (routeBtn) {
    routeBtn.onclick = async () => {
      const items = day?.items || [];
      if (items.length < 2) { showToast('當天至少需要 2 個景點才能檢查順路度'); return; }
      const out = document.getElementById('aiRouteResult');
      routeBtn.disabled = true;
      routeBtn.textContent = 'AI 分析路線中...';
      try {
        const res = await fsCloud.callCheckRouteOrder({
          dayLabel: `Day ${day.dayNumber} · ${day.date}`,
          cities: dayCities,
          items: items.map((it) => ({ time: it.time, title: it.title, category: it.category, transport: it.transport }))
        });
        updateQuotaBadge(res.remainingQuota);
        if (out) {
          out.classList.remove('hidden');
          out.textContent = res.advice || '暫無建議';
        }
      } catch (err) {
        console.warn('checkRouteOrder failed:', err);
        showToast(err?.message || 'AI 檢查失敗，請稍後再試');
      } finally {
        routeBtn.disabled = false;
        routeBtn.textContent = '檢查今天順路度';
      }
    };
  }
}

function openPrintableItinerary() {
  const ok = openPrintableItineraryWindow(getActiveTrip(), getActiveProfile(), (ck) => getCityInfo(ck).name);
  if (!ok) showToast('請允許彈出視窗以開啟列印預覽');
}

function openReleaseNotesModal() {
  const modal = document.getElementById('modalOverlay');
  const box = document.getElementById('modalContent');
  box.innerHTML = `
    <div class="ios-sheet-handle"></div>
    <div class="flex items-center justify-between">
      <h2 class="text-lg font-extrabold text-[var(--t-ink)] inline-flex items-center gap-1.5">${icon('sparkles', 18)}<span>版本更新日誌</span></h2>
      <button id="closeModalBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">關閉</button>
    </div>
    <div class="space-y-2.5">
      ${RELEASE_NOTES.map((rel, idx) => `
        <section class="ios-card p-4 space-y-2 ${idx === 0 ? 'border border-[var(--t-primary)]/40' : ''}">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="text-xs font-mono font-extrabold px-2.5 py-0.5 rounded-full ${
                idx === 0 ? 'bg-[var(--t-primary)] text-white' : 'bg-[var(--t-tint)] text-[var(--t-tint-text)]'
              }">${esc(rel.version)}</span>
              <span class="text-sm font-extrabold text-[var(--t-ink)]">${esc(rel.title)}</span>
            </div>
            <span class="text-xs font-mono text-[var(--t-muted)] shrink-0">${esc(rel.date)}</span>
          </div>
          <ul class="space-y-1 text-xs text-[var(--t-ink)] leading-relaxed pl-4 list-disc">
            ${rel.items.map((line) => `<li>${esc(line)}</li>`).join('')}
          </ul>
        </section>
      `).join('')}
    </div>
  `;
  modal.classList.remove('hidden');
  document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
  modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
}

// =========================================================================
// UNIFIED SPOT / FLIGHT MANAGEMENT & EDIT SHEET (Keeps card front clutter-free!)
// =========================================================================
function openManageSpotModal(type, id, idx) {
  const modal = document.getElementById('modalOverlay');
  const box = document.getElementById('modalContent');
  const trip = getActiveTrip();
  const day = trip.days[ui.selectedDayIdx];
  const item = day.items.find((i) => i.id === id);
  if (!item) return;
  const primaryCity = getCityInfo(day.cities?.[0] || Object.keys(getActiveProfile().cities)[0]);
  const viewUrl = buildSpotViewUrl(item, primaryCity.name);

  box.innerHTML = `
    <div class="ios-sheet-handle"></div>
    <div class="flex items-center justify-between gap-2">
      <h2 class="text-base font-extrabold text-[var(--t-ink)] truncate">管理：${esc(item.title)}</h2>
      <button id="closeModalBtn" type="button" class="shrink-0 text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">完成</button>
    </div>

    <!-- Quick Order / Map / Delete Actions -->
    <div class="grid grid-cols-4 gap-2">
      <button id="mgMoveUp" type="button" class="ios-card py-2.5 flex flex-col items-center gap-1 text-xs font-bold text-[var(--t-ink)]">${icon('arrowUp', 16)}<span>上移</span></button>
      <button id="mgMoveDown" type="button" class="ios-card py-2.5 flex flex-col items-center gap-1 text-xs font-bold text-[var(--t-ink)]">${icon('arrowDown', 16)}<span>下移</span></button>
      <a href="${viewUrl}" target="_blank" rel="noopener" class="ios-card py-2.5 flex flex-col items-center gap-1 text-xs font-bold text-[var(--t-primary)]">${icon('mapPin', 16)}<span>看位置</span></a>
      <button id="mgDelete" type="button" class="rounded-[20px] py-2.5 flex flex-col items-center gap-1 text-xs font-bold bg-[var(--t-danger-bg)] text-[var(--t-danger)]">${icon('trash', 16)}<span>刪除</span></button>
    </div>

    <!-- Move or Copy to Another Day -->
    <section class="ios-card p-3.5 space-y-2">
      <div class="text-xs font-extrabold text-[var(--t-ink)]">調整日期（移動或複製到別天）</div>
      <div class="flex gap-2">
        <select id="mgTargetDaySelect" class="flex-1 min-w-0 px-3 py-2 ios-input text-xs font-bold">
          ${trip.days.map((d, dIdx) => `<option value="${dIdx}" ${dIdx === ui.selectedDayIdx ? 'selected' : ''}>Day ${d.dayNumber}｜${d.date}(${d.weekday})</option>`).join('')}
        </select>
        <button id="mgMoveToDayBtn" type="button" class="px-3 py-2 rounded-xl kyoto-btn-primary text-xs font-extrabold shrink-0">移動</button>
        <button id="mgCopyToDayBtn" type="button" class="px-3 py-2 rounded-xl bg-[var(--t-tint)] text-[var(--t-tint-text)] text-xs font-extrabold shrink-0">複製</button>
      </div>
    </section>

    <!-- Photos Management -->
    <section class="ios-card p-3.5 space-y-2.5">
      <div class="flex items-center justify-between">
        <span class="text-xs font-extrabold text-[var(--t-ink)]">照片與票券截圖（${(item.photos || []).length}）</span>
        <label class="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--t-tint)] text-[var(--t-tint-text)] text-xs font-extrabold cursor-pointer">
          ${icon('camera', 14)}<span>新增照片</span>
          <input id="mgPhotoInput" type="file" accept="image/*" multiple class="hidden" />
        </label>
      </div>
      ${Array.isArray(item.photos) && item.photos.length > 0 ? `
        <div class="flex gap-2 overflow-x-auto hide-scrollbar pt-1">
          ${item.photos.map((src, pIdx) => `
            <div class="relative shrink-0">
              <button type="button" data-action="mg-view-photo" data-pidx="${pIdx}" class="block rounded-xl overflow-hidden border border-[var(--t-sep)]">
                <img src="${src}" class="w-20 h-20 object-cover" />
              </button>
              <button type="button" aria-label="移除照片" data-action="mg-del-photo" data-pidx="${pIdx}" class="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-black/80 text-white text-xs font-bold">✕</button>
            </div>
          `).join('')}
        </div>
      ` : `<div class="text-xs text-[var(--t-muted)]">尚未附加照片（可放門票 QR Code 或飯店外觀）。</div>`}
    </section>

    <button id="mgOpenEditBtn" type="button" class="w-full inline-flex items-center justify-center gap-1.5 py-3.5 rounded-2xl kyoto-btn-primary text-sm font-extrabold">
      ${icon('edit', 16)}<span>編輯詳細文字與時間</span>
    </button>
  `;

  modal.classList.remove('hidden');
  document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
  modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };

  document.getElementById('mgMoveUp').onclick = () => {
    if (idx <= 0) return;
    [day.items[idx], day.items[idx - 1]] = [day.items[idx - 1], day.items[idx]];
    persist();
    openManageSpotModal(type, id, idx - 1);
  };
  document.getElementById('mgMoveDown').onclick = () => {
    if (idx >= day.items.length - 1) return;
    [day.items[idx], day.items[idx + 1]] = [day.items[idx + 1], day.items[idx]];
    persist();
    openManageSpotModal(type, id, idx + 1);
  };
  document.getElementById('mgMoveToDayBtn').onclick = () => {
    const targetIdx = Number(document.getElementById('mgTargetDaySelect')?.value);
    if (isNaN(targetIdx) || !trip.days[targetIdx]) return;
    if (targetIdx === ui.selectedDayIdx) { showToast('目前已在這一天'); return; }
    const origIdx = ui.selectedDayIdx;
    const moved = day.items[idx];
    if (!moved) return;
    day.items.splice(idx, 1);
    trip.days[targetIdx].items.push(moved);
    ui.selectedDayIdx = targetIdx;
    modal.classList.add('hidden');
    persist();
    ensureWeatherForSelectedDay();
    const targetDay = trip.days[targetIdx];
    showToast(`已移至 Day ${targetDay.dayNumber} (${targetDay.date})`, () => {
      trip.days[targetIdx].items = trip.days[targetIdx].items.filter((i) => i.id !== moved.id);
      trip.days[origIdx].items.splice(Math.min(idx, trip.days[origIdx].items.length), 0, moved);
      ui.selectedDayIdx = origIdx;
      persist();
      ensureWeatherForSelectedDay();
      showToast(`已復原回 Day ${trip.days[origIdx].dayNumber}`);
    });
  };
  document.getElementById('mgCopyToDayBtn').onclick = () => {
    const targetIdx = Number(document.getElementById('mgTargetDaySelect')?.value);
    if (isNaN(targetIdx) || !trip.days[targetIdx]) return;
    const cloned = JSON.parse(JSON.stringify(item));
    cloned.id = `it-cp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    cloned.done = false;
    trip.days[targetIdx].items.push(cloned);
    modal.classList.add('hidden');
    persist();
    const targetDay = trip.days[targetIdx];
    showToast(`已複製到 Day ${targetDay.dayNumber} (${targetDay.date})`, () => {
      trip.days[targetIdx].items = trip.days[targetIdx].items.filter((i) => i.id !== cloned.id);
      persist();
      showToast('已復原複製');
    });
  };
  document.getElementById('mgDelete').onclick = () => {
    const removed = day.items[idx];
    if (!removed) return;
    collab.markDeleted(workspace, removed.id);
    day.items.splice(idx, 1);
    modal.classList.add('hidden');
    persist();
    showToast(`已刪除「${removed.title}」`, () => {
      collab.unmarkDeleted(workspace, removed.id);
      day.items.splice(Math.min(idx, day.items.length), 0, removed);
      persist();
      showToast(`已復原「${removed.title}」`);
    });
  };
  document.getElementById('mgOpenEditBtn').onclick = () => openEditItemModal(type, id);

  document.getElementById('mgPhotoInput').onchange = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    if (!Array.isArray(item.photos)) item.photos = [];
    showToast('正在壓縮照片...');
    for (const f of files.slice(0, 6)) {
      try { item.photos.push(await compressAndUploadImage(f, 'photos')); } catch (_) {}
    }
    persist();
    openManageSpotModal(type, id, idx);
    showToast('已加入照片');
  };

  box.querySelectorAll('[data-action="mg-view-photo"]').forEach((btn) => {
    btn.onclick = () => openPhotoLightbox(item.photos[Number(btn.dataset.pidx)], item.title);
  });
  box.querySelectorAll('[data-action="mg-del-photo"]').forEach((btn) => {
    btn.onclick = () => {
      item.photos.splice(Number(btn.dataset.pidx), 1);
      persist();
      openManageSpotModal(type, id, idx);
    };
  });
}

// =========================================================================
// REMAINING MODALS (City Picker, Collab, Phrases, Tickets, Emergency, Packing, Edit)
// =========================================================================
function openCityPickerModal() {
  const modal = document.getElementById('modalOverlay');
  const box = document.getElementById('modalContent');
  const trip = getActiveTrip();
  const profile = getActiveProfile();
  const day = trip.days[ui.selectedDayIdx];
  const allCities = getAllCities();

  box.innerHTML = `
    <div class="ios-sheet-handle"></div>
    <div class="flex items-center justify-between">
      <h2 class="text-lg font-extrabold text-[var(--t-ink)]">第 ${day.dayNumber} 天城市（可多選）</h2>
      <button id="closeModalBtn" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">完成</button>
    </div>

    <section class="ios-card p-4 space-y-3">
      <div class="flex flex-wrap gap-2">
        ${Object.entries(allCities).map(([key, info]) => {
          const selected = day.cities.includes(key);
          return `
            <button data-action="toggle-day-city" data-city="${esc(key)}" class="px-3.5 py-2 rounded-full text-sm font-bold border transition ${
              selected ? 'bg-[var(--t-primary)] text-white border-[var(--t-primary)]' : 'bg-[var(--t-bg)] text-[var(--t-ink)] border-transparent'
            }">${selected ? '✓ ' : ''}${esc(info.name)}</button>`;
        }).join('')}
      </div>
    </section>

    <form id="addCustomCityForm" class="ios-card p-4 space-y-2">
      <div class="text-sm font-extrabold text-[var(--t-ink)]">自行新增全球城市</div>
      <div class="flex gap-2">
        <input name="cityName" type="text" placeholder="輸入城市名稱（自動定位天氣）" required class="flex-1 px-3 py-2 ios-input text-sm font-semibold" />
        <button type="submit" class="px-4 py-2 rounded-xl kyoto-btn-primary text-sm font-extrabold shrink-0">新增</button>
      </div>
    </form>
  `;

  modal.classList.remove('hidden');
  document.getElementById('closeModalBtn').onclick = () => { modal.classList.add('hidden'); ensureWeatherForSelectedDay(); };
  modal.onclick = (e) => { if (e.target === modal) { modal.classList.add('hidden'); ensureWeatherForSelectedDay(); } };

  box.querySelectorAll('[data-action="toggle-day-city"]').forEach((btn) => {
    btn.onclick = () => {
      const ck = btn.dataset.city;
      if (day.cities.includes(ck)) {
        if (day.cities.length === 1) { showToast('每天至少需保留 1 個城市'); return; }
        day.cities = day.cities.filter((c) => c !== ck);
      } else {
        day.cities.push(ck);
      }
      persist();
      openCityPickerModal();
      ensureWeatherForSelectedDay();
    };
  });

  document.getElementById('addCustomCityForm').onsubmit = async (e) => {
    e.preventDefault();
    const name = e.target.cityName.value.trim();
    if (!name) return;
    const submitBtn = e.target.querySelector('button[type="submit"]');
    submitBtn.textContent = '定位中...';
    submitBtn.disabled = true;
    const geo = await geocodeCity(name, profile.code);
    const key = `custom_${Date.now()}`;
    workspace.customCities[key] = { name, lat: geo.lat, lng: geo.lng, query: geo.query, timezone: geo.timezone };
    if (!day.cities.includes(key)) day.cities.push(key);
    persist();
    openCityPickerModal();
    ensureWeatherForSelectedDay();
    showToast(`已新增「${name}」`);
  };
}

function openRouteOptionsModal() {
  const modal = document.getElementById('modalOverlay');
  const box = document.getElementById('modalContent');
  const trip = getActiveTrip();
  const day = trip.days[ui.selectedDayIdx];
  const hotel = trip.hotels?.[0];
  const currentUrl = buildDayGoogleMapsRouteUrl(day, 'current');
  const hotelUrl = hotel ? buildDayGoogleMapsRouteUrl(day, 'hotel') : null;
  const spotsUrl = buildDayGoogleMapsRouteUrl(day, 'spots');

  box.innerHTML = `
    <div class="ios-sheet-handle"></div>
    <div class="flex items-center justify-between">
      <h2 class="text-lg font-extrabold text-[var(--t-ink)]">選擇整日路線起點</h2>
      <button id="closeModalBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">關閉</button>
    </div>
    <div class="space-y-2.5">
      <a href="${currentUrl}" target="_blank" rel="noopener" class="ios-card p-4 flex items-center justify-between gap-3 active:scale-[0.99] transition">
        <div class="min-w-0">
          <div class="text-base font-extrabold text-[var(--t-ink)]">從目前位置出發（推薦）</div>
          <div class="text-xs text-[var(--t-muted)] mt-0.5">由手機所在位置導航前往本日各景點</div>
        </div>
        <span class="shrink-0 px-3 py-1.5 rounded-xl kyoto-btn-primary text-xs font-extrabold">開啟</span>
      </a>
      ${hotelUrl ? `
        <a href="${hotelUrl}" target="_blank" rel="noopener" class="ios-card p-4 flex items-center justify-between gap-3 active:scale-[0.99] transition">
          <div class="min-w-0">
            <div class="text-base font-extrabold text-[var(--t-ink)]">從住宿飯店出發</div>
            <div class="text-xs text-[var(--t-muted)] mt-0.5 truncate">${esc(hotel.name)}</div>
          </div>
          <span class="shrink-0 px-3 py-1.5 rounded-xl bg-[var(--t-tint)] text-[var(--t-tint-text)] text-xs font-extrabold">開啟</span>
        </a>
      ` : ''}
      <a href="${spotsUrl}" target="_blank" rel="noopener" class="ios-card p-4 flex items-center justify-between gap-3 active:scale-[0.99] transition">
        <div class="min-w-0">
          <div class="text-base font-extrabold text-[var(--t-ink)]">僅串聯當日景點</div>
          <div class="text-xs text-[var(--t-muted)] mt-0.5">從第 1 個景點串聯到最後 1 個景點</div>
        </div>
        <span class="shrink-0 px-3 py-1.5 rounded-xl bg-[var(--t-bg)] text-[var(--t-ink)] text-xs font-extrabold">開啟</span>
      </a>
    </div>
  `;
  modal.classList.remove('hidden');
  document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
  modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
}

function openCollabModal() {
  const modal = document.getElementById('modalOverlay');
  const box = document.getElementById('modalContent');
  const trip = getActiveTrip();
  const cfg = collab.cloudCfg;

  box.innerHTML = `
    <div class="ios-sheet-handle"></div>
    <div class="flex items-center justify-between">
      <h2 class="text-lg font-extrabold text-[var(--t-ink)]">共同編輯與同步</h2>
      <button id="closeModalBtn" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">完成</button>
    </div>

    <div class="ios-card p-4 space-y-3 border border-[var(--t-primary)]/30">
      <div class="flex items-center justify-between gap-2">
        <span class="text-sm font-extrabold text-[var(--t-ink)]">1. Google 登入 × Firestore 即時同步</span>
        <span class="text-xs font-extrabold px-2.5 py-0.5 rounded-full ${
          fsCloud.isActive()
            ? (fsCloud.connected ? 'bg-[var(--t-tint)] text-[var(--t-tint-text)]' : 'bg-[var(--t-bg)] text-[var(--t-primary)]')
            : 'bg-[var(--t-bg)] text-[var(--t-muted)]'
        }">${
          fsCloud.isActive()
            ? (fsCloud.connected ? '即時同步中' : '連線中')
            : (fsCloud.isSignedIn() ? '已登入' : '推薦')
        }</span>
      </div>

      ${!fsCloud.isSignedIn() ? `
        ${pendingFsInvite ? `<div class="p-2.5 rounded-xl bg-[var(--t-tint)] text-xs font-bold text-[var(--t-tint-text)]">偵測到群組邀請連結！登入後即可自動加入。</div>` : ''}
        <p class="text-xs text-[var(--t-muted)] leading-relaxed">
          支援 <strong>Google</strong> 或 <strong>Email</strong> 登入以使用 Cloud Firestore 即時同步（未登入仍可純本機離線使用）。
        </p>
        <button id="fsGoogleSignInBtn" type="button" class="w-full py-2.5 rounded-xl kyoto-btn-deep text-sm font-extrabold">使用 Google 帳號登入</button>
        <div class="flex items-center gap-2 text-xs text-[var(--t-muted)] py-0.5">
          <div class="flex-1 h-px bg-[var(--t-sep)]"></div>
          <span>或使用 Email</span>
          <div class="flex-1 h-px bg-[var(--t-sep)]"></div>
        </div>
        <form id="fsEmailAuthForm" class="space-y-2">
          <input name="email" type="email" autocomplete="email" placeholder="Email 信箱（iCloud / Yahoo / Outlook 皆可）" required class="w-full px-3 py-2 ios-input text-xs font-semibold" />
          <input name="password" type="password" autocomplete="current-password" minlength="6" placeholder="密碼（至少 6 碼）" required class="w-full px-3 py-2 ios-input text-xs font-semibold" />
          <input name="nickname" type="text" maxlength="40" placeholder="顯示暱稱（新註冊時選填，例：小明）" class="w-full px-3 py-2 ios-input text-xs" />
          <div class="grid grid-cols-2 gap-2">
            <button id="fsEmailSignInBtn" type="submit" class="py-2 rounded-xl kyoto-btn-primary text-xs font-extrabold">Email 登入</button>
            <button id="fsEmailRegisterBtn" type="button" class="py-2 rounded-xl bg-[var(--t-bg)] border border-[var(--t-sep)] text-xs font-extrabold text-[var(--t-ink)]">註冊新帳號</button>
          </div>
          <div class="text-right">
            <button id="fsResetPasswordBtn" type="button" class="text-xs font-bold text-[var(--t-muted)] underline">忘記密碼？寄送重設信</button>
          </div>
        </form>
      ` : `
        <div class="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-[var(--t-bg)]">
          <div class="flex items-center gap-2.5 min-w-0">
            ${fsCloud.user.photoURL
              ? `<img src="${esc(fsCloud.user.photoURL)}" alt="" class="w-9 h-9 rounded-full object-cover shrink-0 border border-[var(--t-sep)]" referrerpolicy="no-referrer" />`
              : `<div class="w-9 h-9 rounded-full bg-[var(--t-primary)] text-white flex items-center justify-center text-sm font-extrabold shrink-0">${esc(fsCloud.getDisplayName().slice(0, 1))}</div>`}
            <div class="min-w-0">
              <div class="text-sm font-extrabold text-[var(--t-ink)] truncate">${esc(fsCloud.getDisplayName())}</div>
              <div class="text-xs text-[var(--t-muted)] truncate">${esc(fsCloud.user.email || '')}</div>
            </div>
          </div>
          <button id="fsSignOutBtn" type="button" class="shrink-0 text-xs font-bold px-3 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-danger)]">登出</button>
        </div>

        <form id="fsNicknameForm" class="flex gap-1.5 items-center">
          <input name="nickname" type="text" maxlength="40" value="${esc(fsCloud.getDisplayName())}" placeholder="設定我的暱稱（例：媽媽、小明）" required class="flex-1 min-w-0 px-3 py-2 ios-input text-xs font-bold" />
          <button type="submit" class="px-3 py-2 rounded-xl bg-[var(--t-card)] border border-[var(--t-sep)] text-xs font-extrabold text-[var(--t-primary)] shrink-0">儲存暱稱</button>
        </form>

        ${(() => {
          const rooms = fsCloud.rooms || [];
          if (rooms.length === 0) return `<p class="text-xs text-[var(--t-muted)]">尚未加入任何 Firestore 群組，請建立新群組（會自動匯入目前行程）或貼上邀請連結。</p>`;
          return `
            <div class="space-y-1.5">
              <div class="text-xs font-bold text-[var(--t-muted)]">我的旅遊群組（點選切換）</div>
              <div class="space-y-1.5">
                ${rooms.map((rm) => {
                  const isActive = rm.id === fsCloud.activeRoomId;
                  const memberCount = Array.isArray(rm.memberUids) ? rm.memberUids.length : 1;
                  const isOwner = rm.ownerUid === fsCloud.user.uid;
                  return `
                    <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl ${isActive ? 'bg-[var(--t-tint)] border border-[var(--t-primary)]/40' : 'bg-[var(--t-bg)]'}">
                      <button type="button" data-action="fs-switch-room" data-room-id="${esc(rm.id)}" class="flex-1 text-left min-w-0">
                        <div class="text-xs font-extrabold text-[var(--t-ink)] truncate">${esc(rm.name)}${isActive ? ' · 使用中 ✓' : ''}</div>
                        <div class="text-xs text-[var(--t-muted)]">${memberCount} 位成員 · ${isOwner ? '建立者' : '成員'}</div>
                      </button>
                      <div class="flex items-center gap-1 shrink-0">
                        ${isActive ? `<button type="button" data-action="fs-copy-invite" data-room-id="${esc(rm.id)}" class="text-xs font-extrabold px-2.5 py-1.5 rounded-lg kyoto-btn-primary">邀請</button>` : ''}
                        <button type="button" data-action="fs-leave-room" data-room-id="${esc(rm.id)}" class="text-xs font-bold px-2 py-1.5 rounded-lg bg-[var(--t-danger-bg)] text-[var(--t-danger)]">${isOwner ? '刪除' : '退出'}</button>
                      </div>
                    </div>`;
                }).join('')}
              </div>
            </div>`;
        })()}

        <form id="fsCreateRoomForm" class="flex gap-1.5">
          <input name="roomName" type="text" placeholder="新群組名稱（匯入目前行程）" required class="flex-1 min-w-0 px-3 py-2 ios-input text-xs font-semibold" />
          <button type="submit" class="px-3 py-2 rounded-xl kyoto-btn-primary text-xs font-extrabold shrink-0">建立群組</button>
        </form>

        <div class="flex gap-1.5">
          <input id="fsPasteInviteInput" type="text" placeholder="貼上邀請連結（含 #fsroom=...）" class="flex-1 min-w-0 px-3 py-2 ios-input text-xs" />
          <button id="fsJoinInviteBtn" type="button" class="px-3 py-2 rounded-xl bg-[var(--t-bg)] border border-[var(--t-sep)] text-xs font-extrabold text-[var(--t-ink)] shrink-0">加入</button>
        </div>

        ${fsCloud.isActive() ? (() => {
          const activeRoom = fsCloud.getActiveRoom();
          const uids = Array.isArray(activeRoom?.memberUids) ? activeRoom.memberUids : [];
          const namesMap = activeRoom?.memberNames || {};
          const amOwner = activeRoom?.ownerUid === fsCloud.user?.uid;
          return `
            <div class="pt-2 border-t border-[var(--t-sep)] space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-extrabold text-[var(--t-ink)]">群組成員（${uids.length} 位）</span>
                ${amOwner ? `<button id="fsRegenInviteBtn" type="button" class="text-xs font-extrabold text-[var(--t-primary)] px-2.5 py-1 rounded-full bg-[var(--t-bg)] border border-[var(--t-sep)]">重設邀請碼</button>` : ''}
              </div>
              <div class="flex flex-wrap gap-1.5">
                ${uids.map((uid) => {
                  const display = namesMap[uid] || (uid === fsCloud.user?.uid ? fsCloud.getDisplayName() : '成員');
                  const isRoomOwner = uid === activeRoom?.ownerUid;
                  const canKick = amOwner && !isRoomOwner && uid !== fsCloud.user?.uid;
                  return `
                    <div class="inline-flex items-center rounded-full bg-[var(--t-bg)] border border-[var(--t-sep)] overflow-hidden">
                      <span class="text-xs font-bold text-[var(--t-ink)] pl-2.5 ${canKick ? 'pr-1.5' : 'pr-2.5'} py-1">${esc(display)}${isRoomOwner ? '（建立者）' : ''}</span>
                      ${canKick ? `<button type="button" data-action="fs-remove-member" data-uid="${esc(uid)}" data-name="${esc(display)}" class="pr-2 pl-1 py-1 text-xs font-extrabold text-[var(--t-danger)]" title="移除成員">✕</button>` : ''}
                    </div>`;
                }).join('')}
              </div>
            </div>
            <div class="pt-2 border-t border-[var(--t-sep)] space-y-1.5">
              <div class="text-xs font-extrabold text-[var(--t-ink)]">編輯紀錄（最近 30 筆 · 無法竄改）</div>
              <div id="fsHistoryList" class="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">${renderFsHistoryItems(fsCloud.history)}</div>
            </div>
          `;
        })() : ''}
        ${fsCloud.lastError ? `<div class="text-xs font-bold text-[var(--t-danger)]">${esc(fsCloud.lastError)}</div>` : ''}
      `}
    </div>

    <div class="ios-card p-4 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <span class="text-sm font-extrabold text-[var(--t-ink)]">2. 分帳旅伴名單</span>
        ${fsCloud.isSignedIn()
          ? `<span class="text-xs font-bold px-2 py-0.5 rounded-full bg-[var(--t-tint)] text-[var(--t-tint-text)] truncate max-w-[60%]">已鎖定：${esc(fsCloud.getDisplayName())}</span>`
          : ''}
      </div>
      ${fsCloud.isSignedIn()
        ? `<p class="text-xs text-[var(--t-muted)]">編輯者身份已自動綁定你的 Google 帳號暱稱「${esc(fsCloud.getDisplayName())}」，避免誤用到他人身份。下方僅用於管理記帳分帳成員。</p>`
        : `<p class="text-xs text-[var(--t-muted)]">未登入 Google 時可先在本機切換身份或管理記帳分帳成員。</p>`}
      <div class="flex flex-wrap gap-2">
        ${trip.members.map((m) => {
          const isCur = fsCloud.isSignedIn() ? m === fsCloud.getDisplayName() : trip.currentUser === m;
          const canRemove = trip.members.length > 1 && !(fsCloud.isSignedIn() && m === fsCloud.getDisplayName());
          return `
            <div class="inline-flex items-center rounded-full overflow-hidden transition ${
              isCur ? 'bg-[var(--t-primary)] text-white' : 'bg-[var(--t-bg)] text-[var(--t-ink)]'
            }">
              ${fsCloud.isSignedIn()
                ? `<span class="text-sm pl-3.5 ${canRemove ? 'pr-2' : 'pr-3.5'} py-1.5 font-bold">${esc(m)}${isCur ? '（我）' : ''}</span>`
                : `<button type="button" data-action="switch-user" data-member="${esc(m)}" class="text-sm pl-3.5 ${canRemove ? 'pr-2' : 'pr-3.5'} py-1.5 font-bold">${esc(m)}${isCur ? ' ✓' : ''}</button>`}
              ${canRemove ? `<button type="button" aria-label="移除旅伴" data-action="remove-member" data-member="${esc(m)}" class="pr-2.5 pl-1 py-1.5 text-xs font-extrabold opacity-75 hover:opacity-100" title="移除旅伴">✕</button>` : ''}
            </div>`;
        }).join('')}
      </div>
      <form id="addMemberForm" class="flex gap-2">
        <input name="memberName" type="text" placeholder="新增旅伴姓名" required class="flex-1 px-3 py-2 ios-input text-sm" />
        <button type="submit" class="px-4 py-2 rounded-xl kyoto-btn-primary text-sm font-bold">新增</button>
      </form>
    </div>

    <div class="ios-card p-4 space-y-2.5">
      <div class="text-sm font-extrabold text-[var(--t-ink)]">3. 匯入舊資料與本機備份（JSON）</div>
      <p class="text-xs text-[var(--t-muted)]">輸入舊版 GitHub Pages 的 RTDB 房號即可一鍵合併匯入，或匯出／匯入完整 JSON 備份檔。</p>
      <div class="flex gap-1.5">
        <input id="rtdbImportRoomInput" type="text" placeholder="舊版 RTDB 房號（例：Hokkaido-Jerry-2627）" class="flex-1 min-w-0 px-3 py-2 ios-input text-xs font-mono" />
        <button id="rtdbImportBtn" type="button" class="px-3 py-2 rounded-xl kyoto-btn-primary text-xs font-extrabold shrink-0">一鍵匯入</button>
      </div>
      <div class="grid grid-cols-2 gap-2">
        <button id="exportJsonBtn" class="py-2.5 rounded-xl bg-[var(--t-bg)] text-[var(--t-ink)] text-sm font-bold">匯出備份檔</button>
        <label class="flex items-center justify-center py-2.5 rounded-xl bg-[var(--t-bg)] border border-dashed border-[var(--t-sep)] text-xs font-bold text-[var(--t-muted)] cursor-pointer">
          匯入備份檔
          <input id="importJsonInput" type="file" accept="application/json" class="hidden" />
        </label>
      </div>
    </div>

    <section class="ios-card p-4 space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <span class="text-sm font-extrabold text-[var(--t-ink)]">4. 自動備份紀錄（時光機還原）</span>
        <button id="manualSnapshotBtn" type="button" class="text-xs font-extrabold text-[var(--t-primary)]">＋ 立即存快照</button>
      </div>
      <p class="text-xs text-[var(--t-muted)]">系統會在每日編輯、切換雲端或覆蓋匯入前自動備份（保留最近 6 筆，不含照片以節省空間）。</p>
      ${(() => {
        const snaps = collab.getAutoSnapshots();
        if (snaps.length === 0) return `<div class="text-xs text-[var(--t-muted)] py-2">尚無自動備份紀錄。</div>`;
        return `
          <div class="space-y-1.5">
            ${snaps.map((sn) => {
              const t = new Date(sn.createdAt).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
              return `
                <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--t-bg)]">
                  <div class="min-w-0">
                    <div class="text-xs font-extrabold text-[var(--t-ink)] truncate">${esc(sn.reason)} · ${esc(sn.activeTitle)}</div>
                    <div class="text-xs text-[var(--t-muted)]">${esc(t)} · ${esc(sn.cloudName)}（${sn.tripCount} 趟）</div>
                  </div>
                  <button type="button" data-action="restore-snapshot" data-id="${esc(sn.id)}" class="shrink-0 px-3 py-1.5 rounded-xl kyoto-btn-primary text-xs font-extrabold">還原</button>
                </div>`;
            }).join('')}
          </div>`;
      })()}
    </section>
  `;

  modal.classList.remove('hidden');
  document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
  modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };

  const fsSignInBtn = document.getElementById('fsGoogleSignInBtn');
  if (fsSignInBtn) {
    fsSignInBtn.onclick = async () => {
      fsSignInBtn.disabled = true;
      fsSignInBtn.textContent = '登入中...';
      try {
        await fsCloud.signInWithGoogle();
        showToast(`歡迎回來，${fsCloud.getDisplayName()}！`);
      } catch (err) {
        console.warn('Google sign-in failed:', err);
        showToast(err?.code === 'auth/popup-blocked'
          ? '登入視窗被瀏覽器封鎖，請允許彈出視窗後再試'
          : 'Google 登入失敗或已取消');
        fsSignInBtn.disabled = false;
        fsSignInBtn.textContent = '使用 Google 帳號登入';
      }
    };
  }

  const emailAuthErrText = (err) => {
    switch (err?.code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Email 或密碼不正確';
      case 'auth/email-already-in-use':
        return '此 Email 已經註冊過，請直接點「Email 登入」';
      case 'auth/weak-password':
        return '密碼至少需要 6 個字元';
      case 'auth/invalid-email':
        return 'Email 格式不正確';
      case 'auth/operation-not-allowed':
        return '請先到 Firebase Console 啟用 Email/Password 登入';
      default:
        return err?.message || '操作失敗，請稍後再試';
    }
  };

  const fsEmailForm = document.getElementById('fsEmailAuthForm');
  if (fsEmailForm) {
    fsEmailForm.onsubmit = async (e) => {
      e.preventDefault();
      const email = e.target.email.value.trim();
      const password = e.target.password.value;
      const btn = document.getElementById('fsEmailSignInBtn');
      if (btn) { btn.disabled = true; btn.textContent = '登入中...'; }
      try {
        await fsCloud.signInWithEmail(email, password);
        showToast('Email 登入成功！');
      } catch (err) {
        console.warn('Email sign-in failed:', err);
        showToast(emailAuthErrText(err));
        if (btn) { btn.disabled = false; btn.textContent = 'Email 登入'; }
      }
    };

    const fsRegBtn = document.getElementById('fsEmailRegisterBtn');
    if (fsRegBtn) {
      fsRegBtn.onclick = async () => {
        const email = fsEmailForm.email.value.trim();
        const password = fsEmailForm.password.value;
        const nickname = fsEmailForm.nickname.value.trim();
        if (!email || !password || password.length < 6) {
          showToast('請輸入有效的 Email 與至少 6 碼密碼');
          return;
        }
        fsRegBtn.disabled = true;
        fsRegBtn.textContent = '註冊中...';
        try {
          await fsCloud.registerWithEmail(email, password, nickname);
          showToast('註冊並登入成功！');
        } catch (err) {
          console.warn('Email register failed:', err);
          showToast(emailAuthErrText(err));
          fsRegBtn.disabled = false;
          fsRegBtn.textContent = '註冊新帳號';
        }
      };
    }

    const fsResetBtn = document.getElementById('fsResetPasswordBtn');
    if (fsResetBtn) {
      fsResetBtn.onclick = async () => {
        const email = fsEmailForm.email.value.trim();
        if (!email) {
          showToast('請先輸入你的 Email 信箱');
          fsEmailForm.email.focus();
          return;
        }
        fsResetBtn.disabled = true;
        try {
          await fsCloud.resetPassword(email);
          showToast('已寄出重設密碼信，請至信箱查收');
        } catch (err) {
          showToast(emailAuthErrText(err));
        } finally {
          fsResetBtn.disabled = false;
        }
      };
    }
  }

  const fsSignOutBtn = document.getElementById('fsSignOutBtn');
  if (fsSignOutBtn) {
    fsSignOutBtn.onclick = async () => {
      try {
        await fsCloud.signOutUser();
        render();
        openCollabModal();
        showToast('已登出 Google 帳號（已切回本機離線模式）');
      } catch (_) {
        showToast('登出失敗，請稍後再試');
      }
    };
  }

  const fsNickForm = document.getElementById('fsNicknameForm');
  if (fsNickForm) {
    fsNickForm.onsubmit = async (e) => {
      e.preventDefault();
      const raw = e.target.nickname.value.trim();
      if (!raw) return;
      const btn = e.target.querySelector('button[type="submit"]');
      if (btn) { btn.disabled = true; btn.textContent = '儲存中...'; }
      const oldNick = fsCloud.getDisplayName();
      try {
        const nextNick = await fsCloud.setNickname(raw);
        const curTrip = getActiveTrip();
        if (curTrip) {
          if (!Array.isArray(curTrip.members)) curTrip.members = [];
          const oldIdx = curTrip.members.indexOf(oldNick);
          if (oldIdx >= 0 && !curTrip.members.includes(nextNick)) {
            curTrip.members[oldIdx] = nextNick;
          } else if (!curTrip.members.includes(nextNick)) {
            curTrip.members.push(nextNick);
          }
          curTrip.currentUser = nextNick;
          persist();
        }
        if (fsCloud.isActive() && oldNick !== nextNick) {
          fsCloud.appendHistory(`將暱稱改為「${nextNick}」`).catch(() => {});
        }
        openCollabModal();
        showToast(`已更新暱稱為「${nextNick}」`);
      } catch (err) {
        console.warn('Save nickname failed:', err);
        showToast(err?.message || '儲存暱稱失敗');
        if (btn) { btn.disabled = false; btn.textContent = '儲存暱稱'; }
      }
    };
  }

  const fsCreateForm = document.getElementById('fsCreateRoomForm');
  if (fsCreateForm) {
    fsCreateForm.onsubmit = async (e) => {
      e.preventDefault();
      const nameVal = e.target.roomName.value.trim();
      if (!nameVal) return;
      const btn = e.target.querySelector('button[type="submit"]');
      if (btn) { btn.disabled = true; btn.textContent = '建立中...'; }
      try {
        collab.createAutoSnapshot('建立 Firestore 群組前備份', workspace);
        const room = await fsCloud.createRoom({ name: nameVal, workspace });
        startFirestoreSubscription(room.id);
        render();
        openCollabModal();
        showToast(`已建立群組「${room.name}」並啟用即時同步`);
      } catch (err) {
        console.warn('Create room failed:', err);
        showToast('建立群組失敗，請確認 Firestore Rules 已發布');
        if (btn) { btn.disabled = false; btn.textContent = '建立群組'; }
      }
    };
  }

  const fsJoinBtn = document.getElementById('fsJoinInviteBtn');
  const fsPasteInput = document.getElementById('fsPasteInviteInput');
  if (fsJoinBtn && fsPasteInput) {
    fsJoinBtn.onclick = async () => {
      const invite = fsCloud.parseInviteHash(fsPasteInput.value.trim());
      if (!invite) {
        showToast('請貼上包含 #fsroom=...&code=... 的完整邀請連結');
        return;
      }
      fsJoinBtn.disabled = true;
      fsJoinBtn.textContent = '加入中...';
      try {
        collab.createAutoSnapshot('加入 Firestore 群組前備份', workspace);
        await fsCloud.joinRoomWithInvite(invite.roomId, invite.inviteCode);
        startFirestoreSubscription(invite.roomId);
        render();
        openCollabModal();
        showToast('已成功加入群組並開始即時同步！');
      } catch (err) {
        console.warn('Join room failed:', err);
        showToast('加入失敗，請確認邀請連結是否正確');
        fsJoinBtn.disabled = false;
        fsJoinBtn.textContent = '加入';
      }
    };
  }

  box.querySelectorAll('[data-action="fs-switch-room"]').forEach((btn) => {
    btn.onclick = () => {
      const roomId = btn.dataset.roomId;
      if (!roomId || roomId === fsCloud.activeRoomId) return;
      collab.createAutoSnapshot('切換 Firestore 群組前備份', workspace);
      startFirestoreSubscription(roomId);
      render();
      openCollabModal();
      showToast('已切換旅遊群組並載入最新資料');
    };
  });

  box.querySelectorAll('[data-action="fs-copy-invite"]').forEach((btn) => {
    btn.onclick = async () => {
      const room = fsCloud.rooms.find((r) => r.id === btn.dataset.roomId) || fsCloud.getActiveRoom();
      const url = fsCloud.buildInviteUrl(room);
      if (!url) { showToast('找不到邀請連結'); return; }
      try {
        await navigator.clipboard.writeText(url);
        showToast('已複製群組邀請連結！傳到 LINE 讓旅伴登入加入');
      } catch (_) {
        showCopySheet('複製群組邀請連結', url);
      }
    };
  });

  box.querySelectorAll('[data-action="fs-leave-room"]').forEach((btn) => {
    btn.onclick = async () => {
      const roomId = btn.dataset.roomId;
      const room = fsCloud.rooms.find((r) => r.id === roomId);
      const isOwner = room?.ownerUid === fsCloud.user?.uid;
      const ok = await showConfirmSheet({
        title: isOwner ? `刪除群組「${room?.name || ''}」？` : `退出群組「${room?.name || ''}」？`,
        message: isOwner ? '刪除後成員將無法再同步這個群組（本機資料仍會保留）。' : '退出後可再透過邀請連結重新加入。',
        confirmText: isOwner ? '確定刪除' : '確定退出',
        danger: true
      });
      if (!ok) return;
      try {
        await fsCloud.leaveOrDeleteRoom(roomId);
        render();
        openCollabModal();
        showToast(isOwner ? '已刪除群組' : '已退出群組');
      } catch (_) {
        showToast('操作失敗，請稍後再試');
      }
    };
  });

  const fsRegenBtn = document.getElementById('fsRegenInviteBtn');
  if (fsRegenBtn) {
    fsRegenBtn.onclick = async () => {
      const ok = await showConfirmSheet({
        title: '重設群組邀請碼？',
        message: '重設後原本分享出去的舊邀請連結將立即失效（已加入的成員不受影響）。',
        confirmText: '確定重設'
      });
      if (!ok) return;
      fsRegenBtn.disabled = true;
      try {
        await fsCloud.regenerateInviteCode();
        openCollabModal();
        showToast('已重設邀請碼，請重新點「邀請」複製新連結');
      } catch (err) {
        showToast(err?.message || '重設邀請碼失敗');
        fsRegenBtn.disabled = false;
      }
    };
  }

  box.querySelectorAll('[data-action="fs-remove-member"]').forEach((btn) => {
    btn.onclick = async () => {
      const targetUid = btn.dataset.uid;
      const targetName = btn.dataset.name || '成員';
      const ok = await showConfirmSheet({
        title: `移除成員「${targetName}」？`,
        message: '移除後對方將無法再存取或編輯這個群組（不影響既有記帳資料）。',
        confirmText: '確定移除',
        danger: true
      });
      if (!ok) return;
      try {
        await fsCloud.removeMember(fsCloud.activeRoomId, targetUid);
        openCollabModal();
        showToast(`已移除成員「${targetName}」`);
      } catch (err) {
        showToast(err?.message || '移除成員失敗');
      }
    };
  });

  box.querySelectorAll('[data-action="switch-user"]').forEach((btn) => {
    btn.onclick = () => {
      trip.currentUser = btn.dataset.member;
      collab.updateActiveProfileCompanions(trip.members, trip.currentUser);
      persist(); openCollabModal(); showToast(`已切換為「${trip.currentUser}」`);
    };
  });
  box.querySelectorAll('[data-action="remove-member"]').forEach((btn) => {
    btn.onclick = async () => {
      if (trip.members.length <= 1) { showToast('至少需保留 1 位旅伴'); return; }
      const name = btn.dataset.member;
      const idx = trip.members.indexOf(name);
      if (idx < 0) return;
      const usedInExp = trip.expenses.some((e) => e.paidBy === name || (Array.isArray(e.splitBetween) && e.splitBetween.includes(name)));
      if (usedInExp) {
        const ok = await showConfirmSheet({
          title: `移除旅伴「${name}」`,
          message: `「${name}」在記帳中有分帳紀錄，移除後歷史紀錄仍會保留，但不會出現在新記帳選項中。確定移除嗎？`,
          confirmText: '確定移除',
          danger: true
        });
        if (!ok) return;
      }
      const prevUser = trip.currentUser;
      collab.markDeleted(workspace, `member:${name}`);
      trip.members.splice(idx, 1);
      if (trip.currentUser === name) trip.currentUser = trip.members[0];
      collab.updateActiveProfileCompanions(trip.members, trip.currentUser);
      persist(); openCollabModal();
      showToast(`已移除旅伴「${name}」`, () => {
        collab.unmarkDeleted(workspace, `member:${name}`);
        if (!trip.members.includes(name)) trip.members.splice(Math.min(idx, trip.members.length), 0, name);
        if (prevUser === name) trip.currentUser = name;
        collab.updateActiveProfileCompanions(trip.members, trip.currentUser);
        persist(); openCollabModal(); showToast(`已復原旅伴「${name}」`);
      });
    };
  });
  document.getElementById('addMemberForm').onsubmit = (e) => {
    e.preventDefault();
    const name = e.target.memberName.value.trim();
    if (name && !trip.members.includes(name)) {
      collab.unmarkDeleted(workspace, `member:${name}`);
      trip.members.push(name); trip.currentUser = name;
      collab.updateActiveProfileCompanions(trip.members, trip.currentUser);
      persist(); openCollabModal();
    }
  };
  document.getElementById('exportJsonBtn').onclick = () => {
    const blob = new Blob([collab.exportJsonString(workspace)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'tabinote-trips-backup.json'; a.click();
    try { localStorage.setItem(LAST_EXPORT_KEY, String(Date.now())); } catch (_) {}
    render();
    showToast('已下載備份檔');
  };
  document.getElementById('importJsonInput').onchange = (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        collab.createAutoSnapshot('匯入備份檔前自動備份', workspace);
        workspace = collab.importJsonString(reader.result);
        clampSelectedDay(); modal.classList.add('hidden'); render(); ensureWeatherForSelectedDay(); showToast('已成功匯入行程');
      } catch (err) { showToast(err.message || '匯入失敗'); }
    };
    reader.readAsText(file);
  };
  const rtdbImportBtn = document.getElementById('rtdbImportBtn');
  const rtdbImportInput = document.getElementById('rtdbImportRoomInput');
  if (rtdbImportBtn && rtdbImportInput) {
    rtdbImportBtn.onclick = async () => {
      const roomId = rtdbImportInput.value.trim();
      if (!roomId) { showToast('請輸入舊版 RTDB 房號'); rtdbImportInput.focus(); return; }
      rtdbImportBtn.disabled = true;
      rtdbImportBtn.textContent = '匯入中...';
      try {
        const res = await fetch(`https://tabinote-78b64-default-rtdb.asia-southeast1.firebasedatabase.app/tabinote_rooms/${encodeURIComponent(roomId)}.json`, { cache: 'no-store' });
        if (!res.ok) throw new Error('讀取失敗，請確認房號與 RTDB 權限');
        const raw = await res.json();
        if (!raw) throw new Error('找不到這個房號的資料');
        let payload = null;
        if (typeof raw.payloadJson === 'string') payload = JSON.parse(raw.payloadJson);
        else if (raw.payload && typeof raw.payload === 'object') payload = raw.payload;
        else if (raw.version === 2 && Array.isArray(raw.trips)) payload = raw;
        if (!payload || !Array.isArray(payload.trips) || payload.trips.length === 0) {
          throw new Error('該房號內沒有可用的旅程資料');
        }
        collab.createAutoSnapshot(`匯入舊房號 ${roomId} 前備份`, workspace);
        const merged = mergeWorkspaces(workspace, payload);
        // Switch active view directly to the first imported trip
        const firstImportedId = payload.activeTripId || payload.trips[0]?.id;
        if (firstImportedId && merged.trips.some((t) => t.id === firstImportedId)) {
          merged.activeTripId = firstImportedId;
        }
        workspace = merged;
        bindCurrentUserToNickname(getActiveTrip());
        ui.selectedDayIdx = 0;
        modal.classList.add('hidden');
        persist();
        ensureWeatherForSelectedDay();
        const importedTitle = payload.trips[0]?.tripTitle || roomId;
        showToast(`已成功匯入「${importedTitle}」並開始同步！`);
      } catch (err) {
        console.warn('RTDB import failed:', err);
        showToast(err?.message || '匯入失敗，請稍後再試');
        rtdbImportBtn.disabled = false;
        rtdbImportBtn.textContent = '一鍵匯入';
      }
    };
  }
  const manualSnapshotBtn = document.getElementById('manualSnapshotBtn');
  if (manualSnapshotBtn) {
    manualSnapshotBtn.onclick = () => {
      collab.createAutoSnapshot('手動備份快照', workspace);
      openCollabModal();
      showToast('已建立時光機快照');
    };
  }
  box.querySelectorAll('[data-action="restore-snapshot"]').forEach((btn) => {
    btn.onclick = async () => {
      const snap = collab.getAutoSnapshots().find((s) => s.id === btn.dataset.id);
      if (!snap?.state) return;
      const ok = await showConfirmSheet({
        title: '還原自動備份',
        message: `確定要還原到「${snap.reason}（${snap.activeTitle}）」嗎？\n目前這支手機上的行程會先自動存快照再替換。`,
        confirmText: '確定還原'
      });
      if (!ok) return;
      collab.createAutoSnapshot('還原快照前備份', workspace);
      workspace = JSON.parse(JSON.stringify(snap.state));
      collab.broadcastAndPersist(workspace);
      clampSelectedDay();
      modal.classList.add('hidden');
      render();
      ensureWeatherForSelectedDay();
      showToast('已還原自動備份');
    };
  });
}

let selectedPhraseCategory = '全部';
function speakInLanguage(text, langCode) {
  if (!('speechSynthesis' in window)) { showToast('此瀏覽器不支援語音，可直接出示畫面'); return; }
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = langCode || getActiveProfile().speechLang || 'ja-JP';
    utter.rate = 0.85;
    window.speechSynthesis.speak(utter);
  } catch (_) { showToast('無法播放語音，請直接出示畫面'); }
}

function openPhraseModal(activePhraseId = null) {
  const modal = document.getElementById('modalOverlay');
  const box = document.getElementById('modalContent');
  const profile = getActiveProfile();
  const phrases = profile.phrases || [];

  if (activePhraseId) {
    const ph = phrases.find((p) => p.id === activePhraseId);
    if (!ph) return;
    box.innerHTML = `
      <div class="ios-sheet-handle"></div>
      <div class="flex items-center justify-between">
        <button id="backToPhrasesBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">← 返回</button>
        <button id="closeModalBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-ink)]">關閉</button>
      </div>
      <div class="ios-card p-6 text-center space-y-4">
        <span class="inline-block text-xs font-extrabold px-3 py-1 rounded-full bg-[var(--t-accent-bg)] text-[var(--t-accent-text)]">${profile.flag} 直接出示給店員看</span>
        <div class="text-3xl font-extrabold text-[var(--t-ink)] leading-snug py-2">${esc(ph.local)}</div>
        <div class="text-sm font-semibold text-[var(--t-muted)]">${esc(ph.reading || '')}</div>
        <div class="pt-3 border-t border-[var(--t-sep)] text-lg font-extrabold text-[var(--t-primary)]">${esc(ph.zh)}</div>
        <button id="speakPhraseBtn" type="button" class="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-2xl kyoto-btn-primary text-base font-extrabold">${icon('volume', 20)}<span>唸出當地語音</span></button>
      </div>
    `;
    modal.classList.remove('hidden');
    document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
    document.getElementById('backToPhrasesBtn').onclick = () => openPhraseModal(null);
    document.getElementById('speakPhraseBtn').onclick = () => speakInLanguage(ph.local, profile.speechLang);
    modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
    return;
  }

  const categories = ['全部', '購物結帳', '餐廳點餐', '交通問路', '緊急求助'];
  const list = selectedPhraseCategory === '全部' ? phrases : phrases.filter((p) => p.category === selectedPhraseCategory);

  box.innerHTML = `
    <div class="ios-sheet-handle"></div>
    <div class="flex items-center justify-between">
      <h2 class="text-lg font-extrabold text-[var(--t-ink)]">${profile.flag} ${esc(profile.phraseTitle)}</h2>
      <button id="closeModalBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">完成</button>
    </div>
    <div class="flex gap-1.5 overflow-x-auto hide-scrollbar">
      ${categories.map((cat) => `
        <button type="button" data-action="phrase-cat" data-cat="${cat}" class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-extrabold ${
          selectedPhraseCategory === cat ? 'bg-[var(--t-primary)] text-white' : 'bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-ink)]'
        }">${cat}</button>
      `).join('')}
    </div>
    <div class="space-y-2">
      ${list.map((ph) => `
        <button type="button" data-action="open-phrase-card" data-id="${ph.id}" class="w-full text-left ios-card p-3.5 space-y-0.5 active:scale-[0.99] transition">
          <div class="text-base font-extrabold text-[var(--t-ink)]">${esc(ph.zh)}</div>
          <div class="text-sm font-bold text-[var(--t-tint-text)]">${esc(ph.local)}</div>
        </button>
      `).join('')}
    </div>
  `;
  modal.classList.remove('hidden');
  document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
  modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
  box.querySelectorAll('[data-action="phrase-cat"]').forEach((btn) => { btn.onclick = () => { selectedPhraseCategory = btn.dataset.cat; openPhraseModal(null); }; });
  box.querySelectorAll('[data-action="open-phrase-card"]').forEach((btn) => { btn.onclick = () => openPhraseModal(btn.dataset.id); });
}

let pendingTicketImage = '';
function openTicketsModal() {
  const modal = document.getElementById('modalOverlay');
  const box = document.getElementById('modalContent');
  const trip = getActiveTrip();
  if (!Array.isArray(trip.tickets)) trip.tickets = [];

  box.innerHTML = `
    <div class="ios-sheet-handle"></div>
    <div class="flex items-center justify-between">
      <h2 class="text-lg font-extrabold text-[var(--t-ink)]">常用票券與入境文件夾</h2>
      <button id="closeModalBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">完成</button>
    </div>
    <div class="space-y-2.5">
      ${trip.tickets.map((tk) => `
        <div class="ios-card p-3.5 space-y-2">
          <div class="flex items-start justify-between gap-2">
            <div>
              <span class="text-xs font-bold px-2 py-0.5 rounded-full bg-[var(--t-accent-bg)] text-[var(--t-accent-text)]">${esc(tk.category || '票券')}</span>
              <div class="text-base font-extrabold text-[var(--t-ink)] mt-1">${esc(tk.title)}</div>
              ${tk.note ? `<div class="text-xs text-[var(--t-muted)] mt-0.5">${esc(tk.note)}</div>` : ''}
            </div>
            <button type="button" aria-label="刪除票券" data-action="delete-ticket" data-id="${tk.id}" class="p-2 rounded-xl bg-[var(--t-danger-bg)] text-[var(--t-danger)]">${icon('trash', 14)}</button>
          </div>
          ${tk.image ? `
            <button type="button" data-action="view-ticket-img" data-id="${tk.id}" class="w-full rounded-xl overflow-hidden border border-[var(--t-sep)] block">
              <img src="${tk.image}" alt="${esc(tk.title)}" class="w-full max-h-40 object-contain bg-[var(--t-card)]" />
              <div class="py-1.5 text-xs font-extrabold text-white bg-[var(--t-primary)] text-center">全螢幕放大出示</div>
            </button>
          ` : ''}
          <label class="flex items-center justify-center gap-1.5 w-full py-2 rounded-xl bg-[var(--t-bg)] text-[var(--t-ink)] text-xs font-bold cursor-pointer">
            ${icon('camera', 15)}<span>${tk.image ? '更換截圖' : '上傳 QR Code／截圖'}</span>
            <input type="file" accept="image/*" data-action="upload-ticket-img" data-id="${tk.id}" class="hidden" />
          </label>
        </div>
      `).join('')}
    </div>
    <form id="addTicketForm" class="ios-card p-3.5 space-y-2">
      <div class="text-sm font-extrabold text-[var(--t-ink)]">新增票券</div>
      <div class="grid grid-cols-3 gap-2">
        <input name="title" type="text" placeholder="票券名稱" required class="col-span-2 px-3 py-2 ios-input text-sm" />
        <select name="category" class="px-2 py-2 ios-input text-xs font-bold"><option>入境通關</option><option>交通票券</option><option>住宿確認</option><option>門票憑證</option><option>網路通訊</option></select>
      </div>
      <input name="note" type="text" placeholder="備註（選填）" class="w-full px-3 py-2 ios-input text-sm" />
      <label class="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[var(--t-bg)] text-[var(--t-primary)] text-xs font-bold cursor-pointer">
        ${icon('camera', 14)}<span>${pendingTicketImage ? '已選取截圖' : '選擇截圖（選填）'}</span>
        <input id="newTicketImgInput" type="file" accept="image/*" class="hidden" />
      </label>
      <button type="submit" class="w-full py-2.5 rounded-xl kyoto-btn-primary text-sm font-extrabold">加入票券夾</button>
    </form>
  `;
  modal.classList.remove('hidden');
  document.getElementById('closeModalBtn').onclick = () => { pendingTicketImage = ''; modal.classList.add('hidden'); };
  modal.onclick = (e) => { if (e.target === modal) { pendingTicketImage = ''; modal.classList.add('hidden'); } };
  box.querySelectorAll('[data-action="view-ticket-img"]').forEach((btn) => { btn.onclick = () => { const tk = trip.tickets.find((t) => t.id === btn.dataset.id); if (tk?.image) openPhotoLightbox(tk.image, tk.title); }; });
  box.querySelectorAll('[data-action="upload-ticket-img"]').forEach((input) => {
    input.onchange = async (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      const tk = trip.tickets.find((t) => t.id === input.dataset.id); if (!tk) return;
      try { tk.image = await compressAndUploadImage(f, 'tickets', 1200, 0.82); tk.updatedAt = Date.now(); persist(); openTicketsModal(); showToast('已更新票券截圖'); } catch (_) {}
    };
  });
  box.querySelectorAll('[data-action="delete-ticket"]').forEach((btn) => {
    btn.onclick = () => {
      const i = trip.tickets.findIndex((t) => t.id === btn.dataset.id);
      if (i < 0) return;
      const removed = trip.tickets[i];
      collab.markDeleted(workspace, removed.id);
      trip.tickets.splice(i, 1); persist(); openTicketsModal();
      showToast(`已刪除「${removed.title}」`, () => { collab.unmarkDeleted(workspace, removed.id); trip.tickets.splice(Math.min(i, trip.tickets.length), 0, removed); persist(); openTicketsModal(); showToast('已復原票券'); });
    };
  });
  const newTicketImgInput = document.getElementById('newTicketImgInput');
  if (newTicketImgInput) newTicketImgInput.onchange = async (e) => { const f = e.target.files?.[0]; if (!f) return; try { pendingTicketImage = await compressAndUploadImage(f, 'tickets', 1200, 0.82); openTicketsModal(); } catch (_) {} };
  document.getElementById('addTicketForm').onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    trip.tickets.unshift({ id: 'tk-' + Date.now(), title: (fd.get('title') || '').trim(), category: fd.get('category') || '票券', note: (fd.get('note') || '').trim(), image: pendingTicketImage, updatedAt: Date.now() });
    pendingTicketImage = ''; persist(); openTicketsModal(); showToast('已加入票券夾');
  };
}

function openEmergencyModal(taxiHotelId = null) {
  const modal = document.getElementById('modalOverlay');
  const box = document.getElementById('modalContent');
  const trip = getActiveTrip();
  const profile = getActiveProfile();
  if (!Array.isArray(trip.hotels)) trip.hotels = [];
  if (!trip.emergencyInfo) trip.emergencyInfo = { familyContact: '', insuranceNote: '' };

  if (taxiHotelId) {
    const ht = trip.hotels.find((h) => h.id === taxiHotelId);
    if (!ht) return;
    const navUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${ht.jpName || ht.name} ${ht.address}`)}&travelmode=transit`;
    const spokenText = profile.taxiSpoken(ht.jpName || ht.name, ht.address);
    box.innerHTML = `
      <div class="ios-sheet-handle"></div>
      <div class="flex items-center justify-between">
        <button id="backToEmergencyBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">← 返回</button>
        <button id="closeModalBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-ink)]">關閉</button>
      </div>
      <div class="ios-card p-5 space-y-4 border-2 border-[var(--t-danger)]">
        <div class="text-center space-y-1.5 pb-3 border-b border-[var(--t-sep)]">
          <span class="inline-block text-xs font-extrabold px-3 py-1 rounded-full bg-[var(--t-danger-bg)] text-[var(--t-danger)]">請直接拿給計程車司機看</span>
          <div class="text-2xl font-extrabold text-[var(--t-ink)] leading-snug pt-1 whitespace-pre-line">${esc(profile.taxiHeaderLocal)}</div>
          <div class="text-xs font-semibold text-[var(--t-muted)]">（${esc(profile.taxiHeaderZh)}）</div>
        </div>
        <div class="bg-[var(--t-accent-bg)] p-4 rounded-2xl space-y-1.5 text-center">
          <div class="text-2xl font-extrabold text-[var(--t-ink)]">${esc(ht.jpName || ht.name)}</div>
          <div class="text-base font-extrabold text-[var(--t-tint-text)]">${esc(ht.address)}</div>
          ${ht.phone ? `<a href="tel:${esc(ht.phone)}" class="inline-flex items-center gap-1 mt-1 px-3.5 py-1 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-sm font-mono font-extrabold text-[var(--t-ink)]">${icon('phone', 14)}<span>${esc(ht.phone)}</span></a>` : ''}
        </div>
        <div class="space-y-2">
          <button id="speakTaxiBtn" type="button" class="w-full inline-flex items-center justify-center gap-2 py-3 rounded-2xl kyoto-btn-deep text-sm font-extrabold">${icon('volume', 18)}<span>唸出當地語音給司機聽</span></button>
          <a href="${navUrl}" target="_blank" rel="noopener" class="w-full inline-flex items-center justify-center gap-2 py-3 rounded-2xl kyoto-btn-primary text-sm font-extrabold">${icon('navigation', 16)}<span>Google 地圖導航回飯店</span></a>
        </div>
      </div>
    `;
    modal.classList.remove('hidden');
    document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
    document.getElementById('backToEmergencyBtn').onclick = () => openEmergencyModal(null);
    document.getElementById('speakTaxiBtn').onclick = () => speakInLanguage(spokenText, profile.speechLang);
    modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
    return;
  }

  box.innerHTML = `
    <div class="ios-sheet-handle"></div>
    <div class="flex items-center justify-between">
      <h2 class="text-lg font-extrabold text-[var(--t-ink)]">${profile.flag} 回飯店與緊急聯絡</h2>
      <button id="closeModalBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">完成</button>
    </div>

    <div class="space-y-2.5">
      ${trip.hotels.map((ht) => {
        const navUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${ht.jpName || ht.name} ${ht.address}`)}&travelmode=transit`;
        return `
          <div class="ios-card p-3.5 space-y-2.5">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                ${ht.dates ? `<span class="text-xs font-bold px-2 py-0.5 rounded-full bg-[var(--t-accent-bg)] text-[var(--t-accent-text)]">${esc(ht.dates)}</span>` : ''}
                <div class="text-base font-extrabold text-[var(--t-ink)] mt-0.5">${esc(ht.name)}</div>
                <div class="text-xs font-semibold text-[var(--t-muted)] mt-0.5">${esc(ht.address)}</div>
              </div>
              <div class="flex gap-1 shrink-0">
                <button type="button" aria-label="編輯飯店" data-action="edit-hotel" data-id="${ht.id}" class="p-2 rounded-xl bg-[var(--t-bg)] text-[var(--t-muted)]">${icon('edit', 14)}</button>
                <button type="button" aria-label="刪除飯店" data-action="delete-hotel" data-id="${ht.id}" class="p-2 rounded-xl bg-[var(--t-danger-bg)] text-[var(--t-danger)]">${icon('trash', 14)}</button>
              </div>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <button type="button" data-action="show-taxi-card" data-id="${ht.id}" class="py-2.5 rounded-xl bg-[var(--t-danger)] text-white text-xs font-extrabold">放大給司機看</button>
              <a href="${navUrl}" target="_blank" rel="noopener" class="py-2.5 rounded-xl kyoto-btn-primary text-xs font-extrabold text-center">導航回飯店</a>
            </div>
          </div>`;
      }).join('')}
    </div>

    <form id="addHotelForm" class="ios-card p-3.5 space-y-2">
      <div class="text-sm font-extrabold text-[var(--t-ink)]">新增住宿飯店</div>
      <div class="grid grid-cols-2 gap-2">
        <input name="name" type="text" placeholder="飯店名稱" required class="px-3 py-2 ios-input text-sm" />
        <input name="dates" type="text" placeholder="入住日期" class="px-3 py-2 ios-input text-sm" />
      </div>
      <input name="jpName" type="text" placeholder="當地語言飯店名（選填）" class="w-full px-3 py-2 ios-input text-sm" />
      <input name="address" type="text" placeholder="當地完整地址（必填）" required class="w-full px-3 py-2 ios-input text-sm" />
      <input name="phone" type="tel" placeholder="飯店電話（選填）" class="w-full px-3 py-2 ios-input text-sm font-mono" />
      <button type="submit" class="w-full py-2.5 rounded-xl kyoto-btn-primary text-sm font-extrabold">加入飯店</button>
    </form>

    <section class="ios-card p-3.5 space-y-2">
      <div class="text-sm font-extrabold text-[var(--t-danger)]">${esc(profile.name)}緊急電話（點擊撥打）</div>
      ${(profile.emergencyNumbers || []).map((em) => `
        <a href="tel:${em.num}" class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--t-bg)]">
          <div class="min-w-0">
            <div class="text-xs font-extrabold text-[var(--t-ink)]">${esc(em.label)}</div>
            <div class="text-xs text-[var(--t-muted)]">${esc(em.desc)}</div>
          </div>
          <span class="shrink-0 px-3 py-1 rounded-full bg-[var(--t-danger)] text-white font-mono text-xs font-extrabold">${esc(em.num)}</span>
        </a>
      `).join('')}
    </section>

    <form id="saveEmergencyNoteForm" class="ios-card p-3.5 space-y-2">
      <div class="text-sm font-extrabold text-[var(--t-ink)]">家人電話與旅平險備註</div>
      <input name="familyContact" type="text" value="${esc(trip.emergencyInfo.familyContact || '')}" placeholder="家人緊急電話" class="w-full px-3 py-2 ios-input text-sm" />
      <input name="insuranceNote" type="text" value="${esc(trip.emergencyInfo.insuranceNote || '')}" placeholder="旅平險保單號碼與救援專線" class="w-full px-3 py-2 ios-input text-sm" />
      <button type="submit" class="w-full py-2.5 rounded-xl kyoto-btn-deep text-sm font-extrabold">儲存個人資訊</button>
    </form>
  `;
  modal.classList.remove('hidden');
  document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
  modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
  box.querySelectorAll('[data-action="show-taxi-card"]').forEach((btn) => { btn.onclick = () => openEmergencyModal(btn.dataset.id); });
  box.querySelectorAll('[data-action="edit-hotel"]').forEach((btn) => { btn.onclick = () => openEditItemModal('hotel', btn.dataset.id); });
  box.querySelectorAll('[data-action="delete-hotel"]').forEach((btn) => {
    btn.onclick = () => {
      const i = trip.hotels.findIndex((h) => h.id === btn.dataset.id);
      if (i < 0) return;
      const removed = trip.hotels[i];
      collab.markDeleted(workspace, removed.id);
      trip.hotels.splice(i, 1); persist(); openEmergencyModal(null);
      showToast(`已刪除「${removed.name}」`, () => { collab.unmarkDeleted(workspace, removed.id); trip.hotels.splice(Math.min(i, trip.hotels.length), 0, removed); persist(); openEmergencyModal(null); showToast('已復原飯店'); });
    };
  });
  document.getElementById('addHotelForm').onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    trip.hotels.push({ id: 'ht-' + Date.now(), name: (fd.get('name') || '').trim(), jpName: (fd.get('jpName') || '').trim(), address: (fd.get('address') || '').trim(), phone: (fd.get('phone') || '').trim(), dates: (fd.get('dates') || '').trim(), updatedAt: Date.now() });
    persist(); openEmergencyModal(null); showToast('已新增飯店');
  };
  document.getElementById('saveEmergencyNoteForm').onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    trip.emergencyInfo = { familyContact: (fd.get('familyContact') || '').trim(), insuranceNote: (fd.get('insuranceNote') || '').trim() };
    persist(); showToast('已儲存個人緊急資訊');
  };
}

let packingFilter = '全部';
function openPackingModal() {
  const modal = document.getElementById('modalOverlay');
  const box = document.getElementById('modalContent');
  const trip = getActiveTrip();
  const profile = getActiveProfile();
  if (!Array.isArray(trip.packingList)) trip.packingList = createPackingListForTrip(profile.code, trip.startDate);

  const total = trip.packingList.length;
  const packedCount = trip.packingList.filter((i) => i.packed).length;
  const pct = total ? Math.round((packedCount / total) * 100) : 0;
  const filtered = trip.packingList.filter((i) => (packingFilter === '未備妥' ? !i.packed : packingFilter === '已備妥' ? i.packed : true));
  const grouped = {};
  filtered.forEach((item) => { const c = item.category || '其他'; if (!grouped[c]) grouped[c] = []; grouped[c].push(item); });

  box.innerHTML = `
    <div class="ios-sheet-handle"></div>
    <div class="flex items-center justify-between">
      <h2 class="text-lg font-extrabold text-[var(--t-ink)]">${profile.flag} 出發前行李清單</h2>
      <button id="closeModalBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">完成</button>
    </div>

    <section class="ios-card p-3.5 space-y-2">
      <div class="flex justify-between text-sm font-extrabold">
        <span>已備妥 ${packedCount} / ${total} 項</span>
        <span class="font-mono text-[var(--t-tint-text)]">${pct}%</span>
      </div>
      <div class="h-2.5 rounded-full bg-[var(--t-bg)] overflow-hidden"><div class="h-full rounded-full bg-[var(--t-primary)]" style="width:${pct}%"></div></div>
      <div class="flex items-center justify-between pt-1">
        <div class="flex gap-1.5">
          ${['全部', '未備妥', '已備妥'].map((f) => `<button type="button" data-action="packing-filter" data-filter="${f}" class="px-3 py-1 rounded-full text-xs font-extrabold ${packingFilter === f ? 'bg-[var(--t-primary)] text-white' : 'bg-[var(--t-bg)] text-[var(--t-ink)]'}">${f}</button>`).join('')}
        </div>
        <button id="resetPackingBtn" type="button" class="text-xs font-bold text-[var(--t-danger)]">重置</button>
      </div>
    </section>

    <div class="space-y-2.5">
      ${Object.entries(grouped).map(([cat, list]) => `
        <section class="ios-card p-3.5 space-y-2">
          <div class="text-xs font-extrabold text-[var(--t-tint-text)]">${esc(cat)}</div>
          ${list.map((item) => `
            <div class="flex items-center justify-between gap-2">
              <label class="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                <input type="checkbox" data-action="toggle-packing" data-id="${item.id}" ${item.packed ? 'checked' : ''} class="w-5 h-5 accent-[var(--t-primary)] shrink-0" />
                <span class="text-sm font-bold ${item.packed ? 'line-through text-[var(--t-muted)] opacity-60' : 'text-[var(--t-ink)]'}">${esc(item.name)}</span>
              </label>
              <button type="button" aria-label="刪除行李項目" data-action="delete-packing" data-id="${item.id}" class="p-1.5 rounded-lg bg-[var(--t-danger-bg)] text-[var(--t-danger)]">${icon('trash', 13)}</button>
            </div>
          `).join('')}
        </section>
      `).join('')}
    </div>

    <form id="addPackingForm" class="ios-card p-3.5 space-y-2">
      <div class="grid grid-cols-3 gap-2">
        <input name="name" type="text" placeholder="新增攜帶物品" required class="col-span-2 px-3 py-2 ios-input text-sm" />
        <select name="category" class="px-2 py-2 ios-input text-xs font-bold"><option>證件與金錢</option><option>網路與 3C</option><option>冬季衣物與雨具</option><option>衣物與防曬雨具</option><option>藥品與小物</option><option>其他</option></select>
      </div>
      <button type="submit" class="w-full py-2.5 rounded-xl kyoto-btn-primary text-sm font-extrabold">加入行李清單</button>
    </form>
  `;
  modal.classList.remove('hidden');
  document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
  modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
  box.querySelectorAll('[data-action="packing-filter"]').forEach((btn) => { btn.onclick = () => { packingFilter = btn.dataset.filter; openPackingModal(); }; });
  document.getElementById('resetPackingBtn').onclick = () => { const now = Date.now(); trip.packingList.forEach((i) => { i.packed = false; i.updatedAt = now; }); persist(); openPackingModal(); };
  box.querySelectorAll('[data-action="toggle-packing"]').forEach((chk) => { chk.onchange = () => { const it = trip.packingList.find((i) => i.id === chk.dataset.id); if (it) { it.packed = chk.checked; it.updatedAt = Date.now(); } persist(); openPackingModal(); }; });
  box.querySelectorAll('[data-action="delete-packing"]').forEach((btn) => {
    btn.onclick = () => {
      const i = trip.packingList.findIndex((x) => x.id === btn.dataset.id);
      if (i < 0) return;
      const removed = trip.packingList[i];
      collab.markDeleted(workspace, removed.id);
      trip.packingList.splice(i, 1); persist(); openPackingModal();
      showToast(`已刪除「${removed.name}」`, () => { collab.unmarkDeleted(workspace, removed.id); trip.packingList.splice(Math.min(i, trip.packingList.length), 0, removed); persist(); openPackingModal(); showToast('已復原行李項目'); });
    };
  });
  document.getElementById('addPackingForm').onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    trip.packingList.push({ id: 'pk-' + Date.now(), category: fd.get('category') || '其他', name: (fd.get('name') || '').trim(), packed: false, updatedAt: Date.now() });
    persist(); openPackingModal();
  };
}

async function copyPlainTextItinerary() {
  const trip = getActiveTrip();
  const profile = getActiveProfile();
  const lines = [`${profile.flag} ${trip.tripTitle}（${trip.startDate} ～ ${trip.endDate}）`, '========================'];
  trip.days.forEach((d) => {
    const cityNames = (d.cities || []).map((ck) => getCityInfo(ck).name).join('・');
    lines.push(`\nDay ${d.dayNumber}｜${d.date}(${d.weekday})【${cityNames}】`);
    if (!d.items?.length) lines.push('  （尚未安排行程）');
    else d.items.forEach((it) => {
      if (it.flight) {
        const fl = it.flight;
        lines.push(`  [航班] ${fl.depTime || it.time} ${fl.flightNo} ${fl.airline || ''}（${fl.depAirport} → ${fl.arrAirport} ${fl.arrTime || ''}）`);
      } else if (it.transit) {
        const tr = it.transit;
        lines.push(`  [交通] ${tr.depTime || it.time} ${tr.transitType || ''} ${tr.lineName || it.title}（${tr.depStation} → ${tr.arrStation} ${tr.arrTime || ''}）`);
      } else lines.push(`  • ${it.time} ${it.title}（${it.category}${it.transport ? `｜${it.transport}` : ''}）`);
      if (it.note) lines.push(`     備註：${it.note}`);
    });
  });
  const text = lines.join('\n');
  try { await navigator.clipboard.writeText(text); showToast('已複製文字行程，可貼到 LINE'); }
  catch (_) { showCopySheet('複製行程文字', text); }
}

function exportExpensesCsv() {
  const trip = getActiveTrip();
  const cur = getCurrency();
  const csvEsc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['日期', '花費項目', '分類', '付款方式', '墊付人', '分攤對象', '記帳幣別', `${cur.name}(${cur.code})`, '台幣(TWD)'].map(csvEsc).join(',')];
  trip.expenses.forEach((e) => {
    const isTwd = e.inputCurrency === 'TWD';
    rows.push([e.date, e.title, e.category, e.payment, e.paidBy || '我', (e.splitBetween || [e.paidBy || '我']).join('、'), isTwd ? 'TWD' : cur.code, e.amountJpy, getExpenseTwd(e)].map(csvEsc).join(','));
  });
  const totalAmt = trip.expenses.reduce((s, e) => s + (Number(e.amountJpy) || 0), 0);
  const totalTwd = trip.expenses.reduce((s, e) => s + getExpenseTwd(e), 0);
  rows.push(['合計', '', '', '', '', '', '', totalAmt, totalTwd].map(csvEsc).join(','));
  const blob = new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `TabiNote-記帳-${trip.startDate || 'trip'}.csv`; a.click();
  showToast('已下載 Excel 記帳報表 (.csv)');
}

function exportItineraryCsv() {
  const trip = getActiveTrip();
  const csvEsc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [
    ['日期', '時間', '類型', '名稱或車次班機', '交通方式或車程', '出發站或機場', '出發月台或航廈', '抵達站或機場', '抵達月台或航廈', '抵達時間', '座位或訂位代號', 'Google地圖連結', '備註']
  ];
  trip.days.forEach((d) => {
    const dateCell = d.isoDate || d.date;
    (d.items || []).forEach((it) => {
      if (it.flight) {
        const fl = it.flight;
        rows.push([
          dateCell, fl.depTime || it.time, '航班', `${fl.flightNo || ''} ${fl.airline || ''}`.trim() || it.title,
          it.transport || '', fl.depAirport || '', fl.depTerminal || '', fl.arrAirport || '', fl.arrTerminal || '',
          fl.arrTime || '', fl.bookingRef || '', '', it.note || ''
        ]);
      } else if (it.transit) {
        const tr = it.transit;
        rows.push([
          dateCell, tr.depTime || it.time, tr.transitType || '交通列車', tr.lineName || it.title,
          it.transport || '', tr.depStation || '', tr.depPlatform || '', tr.arrStation || '', tr.arrPlatform || '',
          tr.arrTime || '', tr.seatInfo || '', '', it.note || ''
        ]);
      } else {
        rows.push([
          dateCell, it.time || '', it.category || '景點', it.title || '',
          it.transport || '', '', '', '', '', '', '', it.mapsUrl || '', it.note || ''
        ]);
      }
    });
  });
  const csv = '\uFEFF' + rows.map((r) => r.map(csvEsc).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `TabiNote-行程-${trip.startDate || 'trip'}.csv`;
  a.click();
  showToast('已匯出行程 CSV 檔案');
}

function downloadItineraryCsvTemplate() {
  const trip = getActiveTrip();
  const d1 = trip.days?.[0]?.date || '12/15';
  const d2 = trip.days?.[1]?.date || d1;
  const rows = [
    ['日期', '時間', '類型', '名稱或車次班機', '交通方式或車程', '出發站或機場', '出發月台或航廈', '抵達站或機場', '抵達月台或航廈', '抵達時間', '座位或訂位代號', 'Google地圖連結', '備註'],
    [d1, '08:50', '航班', 'BR198 長榮航空', '直飛', 'TPE 桃園', '第 2 航廈', 'KIX 關西', '第 1 航廈', '12:30', 'ABC123', '', '起飛前 2.5 小時報到'],
    [d1, '14:00', '景點', '清水寺', '京都市巴士 206 號', '', '', '', '', '', '', '', '建議穿好走的鞋'],
    [d2, '09:30', '新幹線', '東海道新幹線 のぞみ 12號', '約 2 小時 15 分', '東京站', '14號月台', '京都站', '中央口', '11:45', '7號車 12A', '', '提前買車站便當']
  ];
  const csvEsc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = '\uFEFF' + rows.map((r) => r.map(csvEsc).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'TabiNote-行程匯入範本.csv';
  a.click();
  showToast('已下載行程 CSV 範本');
}

function parseCsvRows(text) {
  const clean = String(text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else cell += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim()); cell = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = []; cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c !== '')) rows.push(row);
  return rows;
}

function matchDayIndexForCsvDate(trip, rawDate) {
  const val = String(rawDate || '').trim();
  if (!val) return -1;
  const isoHit = trip.days.findIndex((d) => d.isoDate === val);
  if (isoHit >= 0) return isoHit;

  const mdMatch = val.match(/^(\d{1,2})[/-](\d{1,2})$/);
  if (mdMatch) {
    const norm = `${Number(mdMatch[1])}/${Number(mdMatch[2])}`;
    const mdHit = trip.days.findIndex((d) => d.date === norm);
    if (mdHit >= 0) return mdHit;
  }

  const dayNumMatch = val.match(/^(?:day\s*)?(\d{1,2})$/i);
  if (dayNumMatch) {
    const n = Number(dayNumMatch[1]);
    const numHit = trip.days.findIndex((d) => d.dayNumber === n);
    if (numHit >= 0) return numHit;
  }
  return -1;
}

function importItineraryCsvText(csvText) {
  const trip = getActiveTrip();
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) { showToast('CSV 檔案沒有可匯入的資料'); return; }

  const header = rows[0];
  const looksLikeHeader = header.some((h) => /日期|時間|類型|名稱|date|title/i.test(h));
  const dataRows = looksLikeHeader ? rows.slice(1) : rows;

  const parsedEntries = [];
  let skippedCount = 0;

  dataRows.forEach((cols, rIdx) => {
    const [rawDate, rawTime, rawType, rawTitle, rawTransport, depPlace, depSub, arrPlace, arrSub, arrTime, seatOrRef, rawMapsUrl, rawNote] = cols;
    if (!rawTitle && !depPlace) return;
    const dayIdx = matchDayIndexForCsvDate(trip, rawDate);
    if (dayIdx < 0) { skippedCount++; return; }

    const kind = (rawType || '景點').trim();
    const time = (rawTime || '09:00').trim();
    const title = (rawTitle || `${depPlace} → ${arrPlace}`).trim();
    const uid = `${Date.now()}-${rIdx}`;
    let item;

    if (/航班|飛機|flight/i.test(kind)) {
      const parts = title.split(/\s+/);
      const flightNo = (parts[0] || title).toUpperCase();
      const airline = parts.slice(1).join(' ');
      item = {
        id: `it-fl-${uid}`,
        time,
        title,
        category: '航班',
        transport: (rawTransport || `${depPlace || ''} → ${arrPlace || ''}`).trim(),
        note: (rawNote || '').trim(),
        mapsUrl: '',
        photos: [],
        flight: {
          flightNo,
          airline,
          depAirport: (depPlace || '').trim(),
          depTerminal: (depSub || '').trim(),
          depTime: time,
          arrAirport: (arrPlace || '').trim(),
          arrTerminal: (arrSub || '').trim(),
          arrTime: (arrTime || '').trim(),
          bookingRef: (seatOrRef || '').trim().toUpperCase()
        },
        addedBy: trip.currentUser
      };
    } else if (/交通列車|新幹線|特急|地鐵|巴士|渡輪|包車|transit/i.test(kind) || (depPlace && arrPlace)) {
      item = {
        id: `it-tr-${uid}`,
        time,
        title,
        category: '交通',
        transport: (rawTransport || `${depPlace || ''} → ${arrPlace || ''}`).trim(),
        note: (rawNote || '').trim(),
        mapsUrl: '',
        photos: [],
        transit: {
          transitType: kind === '交通列車' ? '新幹線' : kind,
          lineName: title,
          depStation: (depPlace || '').trim(),
          depPlatform: (depSub || '').trim(),
          depTime: time,
          arrStation: (arrPlace || '').trim(),
          arrPlatform: (arrSub || '').trim(),
          arrTime: (arrTime || '').trim(),
          seatInfo: (seatOrRef || '').trim()
        },
        addedBy: trip.currentUser
      };
    } else {
      item = {
        id: `it-csv-${uid}`,
        time,
        title,
        category: kind || '景點',
        transport: (rawTransport || '').trim(),
        note: (rawNote || '').trim(),
        mapsUrl: (rawMapsUrl || '').trim(),
        photos: [],
        addedBy: trip.currentUser
      };
    }
    parsedEntries.push({ dayIdx, item });
  });

  if (parsedEntries.length === 0) {
    showToast(skippedCount > 0 ? `日期格式無法對應目前旅程（略過 ${skippedCount} 筆）` : '沒有找到有效行程資料');
    return;
  }

  openCsvImportChoiceModal(parsedEntries, skippedCount);
}

function openCsvImportChoiceModal(parsedEntries, skippedCount) {
  const modal = document.getElementById('modalOverlay');
  const box = document.getElementById('modalContent');
  const trip = getActiveTrip();
  const affectedDays = new Set(parsedEntries.map((e) => e.dayIdx)).size;

  box.innerHTML = `
    <div class="ios-sheet-handle"></div>
    <div class="flex items-center justify-between">
      <h2 class="text-lg font-extrabold text-[var(--t-ink)]">選擇匯入方式</h2>
      <button id="closeModalBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">取消</button>
    </div>
    <p class="text-xs font-semibold text-[var(--t-muted)] leading-relaxed">
      共讀取到 <strong class="text-[var(--t-ink)]">${parsedEntries.length}</strong> 筆有效行程（涵蓋 ${affectedDays} 天）${skippedCount > 0 ? `，另有 ${skippedCount} 筆日期不符將略過` : ''}。請問要如何匯入「${esc(trip.tripTitle)}」？
    </p>
    <div class="space-y-2.5">
      <button id="csvImportAppendBtn" type="button" class="w-full text-left ios-card p-4 space-y-1 active:scale-[0.99] transition border border-[var(--t-primary)]/40">
        <div class="text-base font-extrabold text-[var(--t-primary)]">新增到現有行程（保留原本安排）</div>
        <div class="text-xs text-[var(--t-muted)]">把 CSV 內的項目加到對應日期後面，不會刪除原本已排好的景點。</div>
      </button>
      <button id="csvImportOverwriteBtn" type="button" class="w-full text-left ios-card p-4 space-y-1 active:scale-[0.99] transition border border-[var(--t-danger)]/40">
        <div class="text-base font-extrabold text-[var(--t-danger)]">覆蓋現有行程（清空舊行程後匯入）</div>
        <div class="text-xs text-[var(--t-muted)]">先清空這趟旅程原本所有天數的行程，再完整匯入這份 CSV 的內容。</div>
      </button>
    </div>
  `;

  modal.classList.remove('hidden');
  document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
  modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };

  const applyImport = (mode) => {
    const backupDays = JSON.parse(JSON.stringify(trip.days));
    if (mode === 'overwrite') {
      collab.createAutoSnapshot('CSV 覆蓋匯入前備份', workspace);
      trip.days.forEach((d) => { d.items = []; });
    }
    parsedEntries.forEach(({ dayIdx, item }) => {
      trip.days[dayIdx].items.push(item);
    });
    modal.classList.add('hidden');
    ui.activeTab = 'itinerary';
    persist();
    const actionLabel = mode === 'overwrite' ? '已覆蓋匯入' : '已新增匯入';
    const msg = skippedCount > 0
      ? `${actionLabel} ${parsedEntries.length} 筆行程（略過 ${skippedCount} 筆日期不符）`
      : `${actionLabel} ${parsedEntries.length} 筆行程`;
    showToast(msg, () => {
      trip.days = backupDays;
      persist();
      showToast('已復原 CSV 匯入');
    });
  };

  document.getElementById('csvImportAppendBtn').onclick = () => applyImport('append');
  document.getElementById('csvImportOverwriteBtn').onclick = () => applyImport('overwrite');
}

function openEditItemModal(type, id) {
  const modal = document.getElementById('modalOverlay');
  const box = document.getElementById('modalContent');
  const trip = getActiveTrip();
  const profile = getActiveProfile();
  const cur = getCurrency();
  const day = trip.days[ui.selectedDayIdx];

  if (type === 'spot') {
    const item = day.items.find((i) => i.id === id); if (!item) return;
    box.innerHTML = `
      <div class="ios-sheet-handle"></div>
      <div class="flex items-center justify-between"><h2 class="text-base font-extrabold">編輯景點／餐廳</h2><button id="closeModalBtn" class="text-sm font-bold text-[var(--t-primary)]">取消</button></div>
      <form id="editRecordForm" class="ios-card p-4 space-y-2.5">
        <input name="title" type="text" value="${esc(item.title)}" required class="w-full px-3 py-2.5 ios-input font-semibold" />
        <div class="grid grid-cols-2 gap-2">
          <input name="time" type="time" value="${esc(normalizeTimeInput(item.time, '12:00'))}" required class="px-3 py-2 ios-input font-mono font-bold text-sm" />
          <select name="category" class="px-3 py-2 ios-input font-bold text-sm">${['景點', '活動', '美食', '購物', '交通', '住宿'].map((c) => `<option ${item.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
        </div>
        <input name="transport" type="text" value="${esc(item.transport || '')}" placeholder="交通方式" class="w-full px-3 py-2 ios-input text-sm" />
        <input id="editSpotMapsUrlInput" name="mapsUrl" type="text" value="${esc(item.mapsUrl || '')}" placeholder="貼上 Google 地圖分享文字或連結" class="w-full px-3 py-2 ios-input text-sm" />
        <input name="note" type="text" value="${esc(item.note || '')}" placeholder="備註" class="w-full px-3 py-2 ios-input text-sm" />
        ${trip.days.length > 1 ? `
          <div class="flex items-center gap-2 text-xs">
            <span class="font-bold text-[var(--t-muted)] shrink-0">移至日期</span>
            <select name="moveToDayIdx" class="flex-1 px-3 py-2 ios-input font-bold text-xs">
              ${trip.days.map((d, di) => `<option value="${di}" ${di === ui.selectedDayIdx ? 'selected' : ''}>Day ${d.dayNumber} · ${esc(d.date)} (${esc(d.weekday)})${di === ui.selectedDayIdx ? '（目前）' : ''}</option>`).join('')}
            </select>
          </div>
        ` : ''}
        <button type="submit" class="w-full py-3 rounded-xl kyoto-btn-primary text-sm font-extrabold">儲存修改</button>
      </form>`;
    modal.classList.remove('hidden');
    document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
    const editMapsInput = document.getElementById('editSpotMapsUrlInput');
    const editTitleInput = document.querySelector('#editRecordForm input[name="title"]');
    if (editMapsInput && editTitleInput) {
      editMapsInput.oninput = () => {
        const parsed = parseGoogleMapsShareInput(editMapsInput.value);
        if (parsed.url && parsed.url !== editMapsInput.value.trim()) editMapsInput.value = parsed.url;
        if (parsed.title && !editTitleInput.value.trim()) { editTitleInput.value = parsed.title; showToast(`已帶入「${parsed.title}」`); }
      };
    }
    document.getElementById('editRecordForm').onsubmit = (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      const parsedMap = parseGoogleMapsShareInput(fd.get('mapsUrl'));
      item.title = (fd.get('title') || '').trim(); item.time = (fd.get('time') || '').trim(); item.category = fd.get('category');
      item.transport = (fd.get('transport') || '').trim(); item.mapsUrl = parsedMap.url; item.note = (fd.get('note') || '').trim();
      item.updatedAt = Date.now();
      const targetDayIdx = fd.has('moveToDayIdx') ? Number(fd.get('moveToDayIdx')) : ui.selectedDayIdx;
      if (!isNaN(targetDayIdx) && targetDayIdx !== ui.selectedDayIdx && trip.days[targetDayIdx]) {
        day.items = day.items.filter((i) => i.id !== item.id);
        trip.days[targetDayIdx].items.push(item);
        trip.days[targetDayIdx].items.sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
        ui.selectedDayIdx = targetDayIdx;
        modal.classList.add('hidden'); persist(); ensureWeatherForSelectedDay();
        showToast(`已將「${item.title}」移至 Day ${trip.days[targetDayIdx].dayNumber}`);
        return;
      }
      modal.classList.add('hidden'); persist(); showToast('已更新景點');
    };
    return;
  }

  if (type === 'flight') {
    const item = day.items.find((i) => i.id === id); if (!item) return;
    const fl = item.flight || {};
    box.innerHTML = `
      <div class="ios-sheet-handle"></div>
      <div class="flex items-center justify-between"><h2 class="text-base font-extrabold">編輯機場航班</h2><button id="closeModalBtn" class="text-sm font-bold text-[var(--t-primary)]">取消</button></div>
      <form id="editRecordForm" class="ios-card p-4 space-y-2.5">
        <div class="grid grid-cols-2 gap-2">
          <input name="flightNo" type="text" value="${esc(fl.flightNo || '')}" required class="px-3 py-2 ios-input font-mono font-bold uppercase text-sm" />
          <input name="airline" type="text" value="${esc(fl.airline || '')}" class="px-3 py-2 ios-input text-sm" />
        </div>
        <div class="grid grid-cols-3 gap-1.5">
          <input name="depAirport" type="text" value="${esc(fl.depAirport || '')}" required class="px-2 py-2 ios-input text-xs font-bold" />
          <input name="depTerminal" type="text" value="${esc(fl.depTerminal || '')}" class="px-2 py-2 ios-input text-xs" />
          <input name="depTime" type="time" value="${esc(normalizeTimeInput(fl.depTime || item.time, '08:50'))}" required class="px-2 py-2 ios-input font-mono text-xs font-bold" />
        </div>
        <div class="grid grid-cols-3 gap-1.5">
          <input name="arrAirport" type="text" value="${esc(fl.arrAirport || '')}" required class="px-2 py-2 ios-input text-xs font-bold" />
          <input name="arrTerminal" type="text" value="${esc(fl.arrTerminal || '')}" class="px-2 py-2 ios-input text-xs" />
          <input name="arrTime" type="time" value="${esc(normalizeTimeInput(fl.arrTime || '', ''))}" required class="px-2 py-2 ios-input font-mono text-xs font-bold" />
        </div>
        <div class="grid grid-cols-2 gap-2">
          <input name="bookingRef" type="text" value="${esc(fl.bookingRef || '')}" placeholder="訂位代號" class="px-3 py-2 ios-input font-mono uppercase text-sm" />
          <input name="transport" type="text" value="${esc(item.transport || '')}" placeholder="飛行時間" class="px-3 py-2 ios-input text-sm" />
        </div>
        <input name="note" type="text" value="${esc(item.note || '')}" placeholder="備註" class="w-full px-3 py-2 ios-input text-sm" />
        <button type="submit" class="w-full py-3 rounded-xl kyoto-btn-deep text-sm font-extrabold">儲存修改</button>
      </form>`;
    modal.classList.remove('hidden');
    document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
    document.getElementById('editRecordForm').onsubmit = (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      const flightNo = (fd.get('flightNo') || '').trim().toUpperCase();
      const airline = (fd.get('airline') || '').trim();
      const depTime = (fd.get('depTime') || '').trim();
      item.time = depTime || item.time; item.title = `${flightNo} ${airline}`.trim();
      item.transport = (fd.get('transport') || '').trim(); item.note = (fd.get('note') || '').trim();
      item.flight = { flightNo, airline, depAirport: (fd.get('depAirport') || '').trim(), depTerminal: (fd.get('depTerminal') || '').trim(), depTime, arrAirport: (fd.get('arrAirport') || '').trim(), arrTerminal: (fd.get('arrTerminal') || '').trim(), arrTime: (fd.get('arrTime') || '').trim(), bookingRef: (fd.get('bookingRef') || '').trim().toUpperCase() };
      item.updatedAt = Date.now();
      modal.classList.add('hidden'); persist(); showToast('已更新航班');
    };
    return;
  }

  if (type === 'transit') {
    const item = day.items.find((i) => i.id === id); if (!item) return;
    const tr = item.transit || {};
    box.innerHTML = `
      <div class="ios-sheet-handle"></div>
      <div class="flex items-center justify-between"><h2 class="text-base font-extrabold">編輯交通列車</h2><button id="closeModalBtn" class="text-sm font-bold text-[var(--t-primary)]">取消</button></div>
      <form id="editRecordForm" class="ios-card p-4 space-y-2.5">
        <div class="grid grid-cols-3 gap-2">
          <select name="transitType" class="px-2 py-2 ios-input font-bold text-xs">
            ${['新幹線', '特急電車', '地鐵／JR', '高速巴士', '渡輪', '包車接送'].map((t) => `<option ${tr.transitType === t ? 'selected' : ''}>${t}</option>`).join('')}
          </select>
          <input name="lineName" type="text" value="${esc(tr.lineName || item.title)}" required class="col-span-2 px-3 py-2 ios-input text-sm font-semibold" />
        </div>
        <div class="grid grid-cols-3 gap-1.5">
          <input name="depStation" type="text" value="${esc(tr.depStation || '')}" required class="px-2 py-2 ios-input text-xs font-bold" />
          <input name="depPlatform" type="text" value="${esc(tr.depPlatform || '')}" placeholder="月台" class="px-2 py-2 ios-input text-xs" />
          <input name="depTime" type="time" value="${esc(normalizeTimeInput(tr.depTime || item.time, '09:30'))}" required class="px-2 py-2 ios-input font-mono text-xs font-bold" />
        </div>
        <div class="grid grid-cols-3 gap-1.5">
          <input name="arrStation" type="text" value="${esc(tr.arrStation || '')}" required class="px-2 py-2 ios-input text-xs font-bold" />
          <input name="arrPlatform" type="text" value="${esc(tr.arrPlatform || '')}" placeholder="出口" class="px-2 py-2 ios-input text-xs" />
          <input name="arrTime" type="time" value="${esc(normalizeTimeInput(tr.arrTime || '', ''))}" required class="px-2 py-2 ios-input font-mono text-xs font-bold" />
        </div>
        <div class="grid grid-cols-2 gap-2">
          <input name="seatInfo" type="text" value="${esc(tr.seatInfo || '')}" placeholder="車廂座位" class="px-3 py-2 ios-input text-sm" />
          <input name="duration" type="text" value="${esc(item.transport || '')}" placeholder="車程時間" class="px-3 py-2 ios-input text-sm" />
        </div>
        <input name="note" type="text" value="${esc(item.note || '')}" placeholder="備註" class="w-full px-3 py-2 ios-input text-sm" />
        <button type="submit" class="w-full py-3 rounded-xl kyoto-btn-primary text-sm font-extrabold">儲存修改</button>
      </form>`;
    modal.classList.remove('hidden');
    document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
    document.getElementById('editRecordForm').onsubmit = (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      const transitType = fd.get('transitType') || '新幹線';
      const lineName = (fd.get('lineName') || '').trim();
      const depTime = (fd.get('depTime') || '').trim();
      const depStation = (fd.get('depStation') || '').trim();
      const arrStation = (fd.get('arrStation') || '').trim();
      item.time = depTime || item.time;
      item.title = lineName || `${depStation} → ${arrStation}`;
      item.category = '交通';
      item.transport = (fd.get('duration') || '').trim() || `${depStation} → ${arrStation}`;
      item.note = (fd.get('note') || '').trim();
      item.transit = {
        transitType,
        lineName,
        depStation,
        depPlatform: (fd.get('depPlatform') || '').trim(),
        depTime,
        arrStation,
        arrPlatform: (fd.get('arrPlatform') || '').trim(),
        arrTime: (fd.get('arrTime') || '').trim(),
        seatInfo: (fd.get('seatInfo') || '').trim()
      };
      item.updatedAt = Date.now();
      modal.classList.add('hidden'); persist(); showToast('已更新交通');
    };
    return;
  }

  if (type === 'shopping') {
    const item = getShopList().find((i) => i.id === id); if (!item) return;
    box.innerHTML = `
      <div class="ios-sheet-handle"></div>
      <div class="flex items-center justify-between"><h2 class="text-base font-extrabold">編輯商品</h2><button id="closeModalBtn" class="text-sm font-bold text-[var(--t-primary)]">取消</button></div>
      <form id="editRecordForm" class="ios-card p-4 space-y-2.5">
        <input name="name" type="text" value="${esc(item.name)}" required class="w-full px-3 py-2.5 ios-input font-semibold" />
        <div class="grid grid-cols-2 gap-2">
          <input name="price" type="number" step="any" value="${item.targetPriceJpy}" required class="px-3 py-2 ios-input font-mono font-bold text-sm" />
          <input name="store" type="text" value="${esc(item.store || '')}" class="px-3 py-2 ios-input text-sm" />
        </div>
        <input name="owner" type="text" value="${esc(item.owner || '')}" placeholder="負責人" class="w-full px-3 py-2 ios-input text-sm" />
        <button type="submit" class="w-full py-3 rounded-xl kyoto-btn-primary text-sm font-extrabold">儲存修改</button>
      </form>`;
    modal.classList.remove('hidden');
    document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
    document.getElementById('editRecordForm').onsubmit = (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      item.name = (fd.get('name') || '').trim(); item.targetPriceJpy = Number(fd.get('price')) || 0;
      item.store = (fd.get('store') || '').trim(); item.owner = (fd.get('owner') || '').trim() || trip.currentUser;
      item.updatedAt = Date.now();
      modal.classList.add('hidden'); persistShop(); showToast('已更新商品');
    };
    return;
  }

  if (type === 'expense') {
    const exp = trip.expenses.find((e) => e.id === id); if (!exp) return;
    const splitSet = new Set(exp.splitBetween || [exp.paidBy || '我']);
    const isTwd = exp.inputCurrency === 'TWD';
    const displayAmount = isTwd && exp.inputAmount != null ? exp.inputAmount : exp.amountJpy;
    box.innerHTML = `
      <div class="ios-sheet-handle"></div>
      <div class="flex items-center justify-between"><h2 class="text-base font-extrabold">編輯花費</h2><button id="closeModalBtn" class="text-sm font-bold text-[var(--t-primary)]">取消</button></div>
      <form id="editRecordForm" class="ios-card p-4 space-y-2.5">
        <div class="grid grid-cols-3 gap-2">
          <input name="date" type="text" value="${esc(exp.date)}" required class="px-2.5 py-2 ios-input font-mono text-sm font-bold" />
          <input name="title" type="text" value="${esc(exp.title)}" required class="col-span-2 px-3 py-2 ios-input font-semibold" />
        </div>
        <div class="grid grid-cols-3 gap-2">
          <select name="inputCurrency" class="px-2 py-2 ios-input font-bold text-xs">
            <option value="LOCAL" ${!isTwd ? 'selected' : ''}>${esc(cur.code)} (${esc(cur.symbol)})</option>
            <option value="TWD" ${isTwd ? 'selected' : ''}>台幣 (TWD)</option>
          </select>
          <input name="amount" type="number" step="any" value="${displayAmount}" required class="col-span-2 px-3 py-2 ios-input font-mono font-bold text-sm" />
        </div>
        <div class="grid grid-cols-3 gap-2">
          <select name="category" class="px-2 py-2 ios-input font-bold text-sm">${['美食', '交通', '購物', '住宿', '門票', '伴手禮'].map((c) => `<option ${exp.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
          <select name="payment" class="px-2 py-2 ios-input font-bold text-sm">${(profile.paymentOptions || ['現金', '信用卡']).map((pm) => `<option ${exp.payment === pm ? 'selected' : ''}>${esc(pm)}</option>`).join('')}</select>
          <select name="paidBy" class="px-2 py-2 ios-input font-bold text-sm">${trip.members.map((m) => `<option value="${esc(m)}" ${m === exp.paidBy ? 'selected' : ''}>${esc(m)}先付</option>`).join('')}</select>
        </div>
        <div class="flex flex-wrap gap-2 text-xs font-bold">
          ${trip.members.map((m) => `<label class="flex items-center gap-1 bg-[var(--t-bg)] px-2.5 py-1 rounded-full"><input type="checkbox" name="splitBetween" value="${esc(m)}" ${splitSet.has(m) ? 'checked' : ''} class="w-4 h-4 accent-[var(--t-primary)]" /><span>${esc(m)}</span></label>`).join('')}
        </div>
        <button type="submit" class="w-full py-3 rounded-xl kyoto-btn-primary text-sm font-extrabold">儲存修改</button>
      </form>`;
    modal.classList.remove('hidden');
    document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
    document.getElementById('editRecordForm').onsubmit = (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      const splitBetween = fd.getAll('splitBetween'); const paidBy = fd.get('paidBy') || trip.currentUser;
      const inCur = fd.get('inputCurrency') || 'LOCAL';
      const rawAmt = Number(fd.get('amount')) || 0;
      exp.date = (fd.get('date') || '').trim(); exp.title = (fd.get('title') || '').trim();
      exp.inputCurrency = inCur; exp.inputAmount = rawAmt;
      exp.amountJpy = inCur === 'TWD' ? toLocalFromTwd(rawAmt) : rawAmt;
      exp.category = fd.get('category'); exp.payment = fd.get('payment'); exp.paidBy = paidBy; exp.splitBetween = splitBetween.length ? splitBetween : [paidBy];
      exp.updatedAt = Date.now();
      modal.classList.add('hidden'); persist(); showToast('已更新花費');
    };
    return;
  }

  if (type === 'hotel') {
    const ht = (trip.hotels || []).find((h) => h.id === id); if (!ht) return;
    box.innerHTML = `
      <div class="ios-sheet-handle"></div>
      <div class="flex items-center justify-between"><h2 class="text-base font-extrabold">編輯住宿飯店</h2><button id="closeModalBtn" class="text-sm font-bold text-[var(--t-primary)]">返回</button></div>
      <form id="editRecordForm" class="ios-card p-4 space-y-2">
        <div class="grid grid-cols-2 gap-2">
          <input name="name" type="text" value="${esc(ht.name)}" required class="px-3 py-2 ios-input text-sm font-semibold" />
          <input name="dates" type="text" value="${esc(ht.dates || '')}" class="px-3 py-2 ios-input text-sm" />
        </div>
        <input name="jpName" type="text" value="${esc(ht.jpName || '')}" placeholder="當地語言飯店名" class="w-full px-3 py-2 ios-input text-sm" />
        <input name="address" type="text" value="${esc(ht.address)}" required class="w-full px-3 py-2 ios-input text-sm" />
        <input name="phone" type="tel" value="${esc(ht.phone || '')}" placeholder="電話" class="w-full px-3 py-2 ios-input text-sm font-mono" />
        <button type="submit" class="w-full py-3 rounded-xl kyoto-btn-primary text-sm font-extrabold">儲存飯店</button>
      </form>`;
    modal.classList.remove('hidden');
    document.getElementById('closeModalBtn').onclick = () => openEmergencyModal(null);
    document.getElementById('editRecordForm').onsubmit = (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      ht.name = (fd.get('name') || '').trim(); ht.dates = (fd.get('dates') || '').trim(); ht.jpName = (fd.get('jpName') || '').trim();
      ht.address = (fd.get('address') || '').trim(); ht.phone = (fd.get('phone') || '').trim();
      ht.updatedAt = Date.now();
      persist(); openEmergencyModal(null); showToast('已更新飯店');
    };
  }
}

// =========================================================================
// MAIN RENDER & EVENT BINDING
// =========================================================================
function render() {
  applyFontPreference();
  clampSelectedDay();
  const trip = getActiveTrip();
  const profile = getActiveProfile();

  const statusText = getTripStatusText(trip);
  const { phase } = applyDynamicTheme();
  const activeDay = trip.days[ui.selectedDayIdx];
  const activeCityKey = activeDay?.cities?.includes(ui.selectedWeatherCityKey) ? ui.selectedWeatherCityKey : activeDay?.cities?.[0];
  const activeCityName = activeCityKey ? getCityInfo(activeCityKey).name : '';
  const greeting = getLocalGreeting(profile.code, phase, activeCityName);
  document.getElementById('headerTripTitle').textContent = `${profile.flag} ${trip.tripTitle}`;
  document.getElementById('headerDateRange').textContent = `${greeting}${statusText ? ` · ${statusText}` : ` · ${formatShortRange(trip.startDate, trip.endDate)}`}`;
  const syncBtn = document.getElementById('headerSyncBtn');
  if (syncBtn) syncBtn.classList.remove('hidden');
  updateSyncStatusDot();
  updateHeaderClock();

  const prevDayStrip = document.getElementById('dayPickerStrip');
  if (prevDayStrip) ui.dayPickerScrollLeft = prevDayStrip.scrollLeft;

  const main = document.getElementById('appMain');
  if (ui.activeTab === 'trips') main.innerHTML = renderTrips();
  else if (ui.activeTab === 'itinerary') main.innerHTML = renderItinerary();
  else if (ui.activeTab === 'shopping') main.innerHTML = renderShopping();
  else if (ui.activeTab === 'expenses') main.innerHTML = renderExpenses();
  else if (ui.activeTab === 'nearby') main.innerHTML = renderNearby();

  const nextDayStrip = document.getElementById('dayPickerStrip');
  if (nextDayStrip) {
    nextDayStrip.scrollLeft = ui.dayPickerScrollLeft || 0;
    const activeDayBtn = nextDayStrip.querySelector(`[data-action="select-day"][data-idx="${ui.selectedDayIdx}"]`);
    if (activeDayBtn) {
      const btnLeft = activeDayBtn.offsetLeft;
      const btnRight = btnLeft + activeDayBtn.offsetWidth;
      const viewLeft = nextDayStrip.scrollLeft;
      const viewRight = viewLeft + nextDayStrip.clientWidth;
      if (btnLeft < viewLeft || btnRight > viewRight) {
        activeDayBtn.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' });
      }
      ui.dayPickerScrollLeft = nextDayStrip.scrollLeft;
    }
  }

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    const active = btn.dataset.tab === ui.activeTab;
    btn.className = `nav-btn flex flex-col items-center justify-center py-2 rounded-[22px] text-xs font-extrabold transition active:scale-95 ${
      active ? 'text-[var(--t-tint-text)] bg-[var(--t-tint)] shadow-sm' : 'text-[var(--t-muted)] hover:bg-black/[0.04]'
    }`;
  });

  bindDynamicEvents();
}

function bindDynamicEvents() {
  const main = document.getElementById('appMain');
  const trip = getActiveTrip();
  const profile = getActiveProfile();
  const cur = getCurrency();

  // Trips tab
  main.querySelectorAll('[data-action="toggle-trip-form"]').forEach((btn) => {
    btn.onclick = () => { ui.tripFormMode = ui.tripFormMode === btn.dataset.mode ? null : btn.dataset.mode; render(); };
  });
  const newTripCountrySel = document.getElementById('newTripCountrySelect');
  const newTripCitySel = document.getElementById('newTripCitySelect');
  if (newTripCountrySel && newTripCitySel) newTripCountrySel.onchange = () => { newTripCitySel.innerHTML = buildCountryCityOptionsHtml(newTripCountrySel.value); };

  main.querySelectorAll('[data-action="switch-trip"]').forEach((btn) => {
    btn.onclick = () => {
      workspace.activeTripId = btn.dataset.id; selectTodayIfInTrip(); ui.selectedWeatherCityKey = null; ui.selectedNearbyCityKey = null; ui.priceKeyword = ''; ui.activeTab = 'itinerary';
      persist(); ensureWeatherForSelectedDay(); showToast(`已切換至「${getActiveTrip().tripTitle}」`);
    };
  });
  main.querySelectorAll('[data-action="delete-trip"]').forEach((btn) => {
    btn.onclick = async () => {
      const idx = workspace.trips.findIndex((t) => t.id === btn.dataset.id);
      if (idx < 0) return;
      const removed = workspace.trips[idx];
      const isLast = workspace.trips.length <= 1;
      const ok = await showConfirmSheet({
        title: isLast ? `移除「${removed.tripTitle}」？` : `刪除旅程「${removed.tripTitle}」`,
        message: isLast
          ? '移除後會改為一趟空白新旅程（不含範例景點與記帳），5 秒內仍可點「復原」。'
          : '刪除後 5 秒內仍可點底部「復原」，確定要刪除這趟旅程嗎？',
        confirmText: isLast ? '移除並改為空白' : '確定刪除',
        danger: true
      });
      if (!ok) return;
      const prevActiveId = workspace.activeTripId;
      collab.markDeleted(workspace, removed.id);
      if (isLast) {
        const blank = createBlankTrip({
          countryCode: removed.countryCode || 'JP',
          currentUser: fsCloud.isSignedIn() ? fsCloud.getDisplayName() : (removed.currentUser || '我')
        });
        workspace.trips = [blank];
        workspace.activeTripId = blank.id;
        ui.selectedDayIdx = 0;
        ui.tripFormMode = 'edit';
        persist(); ensureWeatherForSelectedDay();
        showToast(`已移除「${removed.tripTitle}」並建立空白新旅程`, () => {
          collab.unmarkDeleted(workspace, removed.id);
          workspace.trips = [removed];
          workspace.activeTripId = prevActiveId;
          persist(); ensureWeatherForSelectedDay();
          showToast(`已復原「${removed.tripTitle}」`);
        });
        return;
      }
      workspace.trips.splice(idx, 1);
      if (workspace.activeTripId === removed.id) { workspace.activeTripId = workspace.trips[0].id; ui.selectedDayIdx = 0; }
      persist(); ensureWeatherForSelectedDay();
      showToast(`已刪除「${removed.tripTitle}」`, () => {
        collab.unmarkDeleted(workspace, removed.id);
        workspace.trips.splice(Math.min(idx, workspace.trips.length), 0, removed);
        workspace.activeTripId = prevActiveId;
        persist(); ensureWeatherForSelectedDay();
        showToast(`已復原「${removed.tripTitle}」`);
      });
    };
  });
  const clearCacheBtn = document.getElementById('clearTempCacheBtn');
  if (clearCacheBtn) {
    clearCacheBtn.onclick = () => {
      ['tabinote_weather_cache_v4', 'tabinote_weather_cache_v3', 'tabinote_nearby_cache_v1', 'tabinote_gplaces_cache_v1'].forEach((k) => {
        try { localStorage.removeItem(k); } catch (_) {}
      });
      ui.weatherByCity = {};
      ui.nearbyPlacesByKey = {};
      render();
      showToast('已清除暫存快取（行程資料不受影響）');
    };
  }
  const quickExportBtn = document.getElementById('quickExportJsonBtn');
  if (quickExportBtn) {
    quickExportBtn.onclick = () => {
      const blob = new Blob([collab.exportJsonString(workspace)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'tabinote-trips-backup.json'; a.click();
      try { localStorage.setItem(LAST_EXPORT_KEY, String(Date.now())); } catch (_) {}
      render();
      showToast('已下載完整備份檔');
    };
  }
  const editTripForm = document.getElementById('editCurrentTripForm');
  if (editTripForm) {
    editTripForm.onsubmit = (e) => {
      e.preventDefault(); const fd = new FormData(editTripForm);
      const startDate = fd.get('startDate'), endDate = fd.get('endDate');
      if (endDate < startDate) { showToast('回程日期不能早於出發日期'); return; }
      const newCode = (fd.get('currencyCode') || cur.code).trim().toUpperCase();
      trip.tripTitle = fd.get('title').trim(); trip.startDate = startDate; trip.endDate = endDate;
      if (newCode && newCode !== trip.currencyCode) {
        trip.currencyCode = newCode;
        trip.currencySymbol = newCode === 'JPY' ? '¥' : newCode === 'KRW' ? '₩' : newCode === 'THB' ? '฿' : newCode === 'EUR' ? '€' : newCode === 'GBP' ? '£' : `${newCode} `;
        trip.currencyName = newCode;
      }
      trip.budgetJpy = Number(fd.get('budgetJpy')) || trip.budgetJpy;
      trip.days = generateDaysForRange(startDate, endDate, trip.days, trip.days[0]?.cities || [Object.keys(profile.cities)[0]]);
      ui.tripFormMode = null; clampSelectedDay(); persist(); ensureWeatherForSelectedDay(); showToast('已更新旅程設定');
    };
  }
  const createTripForm = document.getElementById('createTripForm');
  if (createTripForm) {
    createTripForm.onsubmit = (e) => {
      e.preventDefault(); const fd = new FormData(createTripForm);
      const startDate = fd.get('startDate'), endDate = fd.get('endDate');
      if (endDate < startDate) { showToast('回程日期不能早於出發日期'); return; }
      const created = createNewTrip({ countryCode: fd.get('countryCode') || 'JP', title: fd.get('title').trim(), startDate, endDate, defaultCity: fd.get('defaultCity') });
      workspace.trips.push(created); workspace.activeTripId = created.id; ui.selectedDayIdx = 0; ui.tripFormMode = null; ui.activeTab = 'itinerary';
      persist(); ensureWeatherForSelectedDay(); showToast(`已建立「${created.tripTitle}」`);
    };
  }
  const preloadWeatherBtn = document.getElementById('preloadTripWeatherBtn');
  if (preloadWeatherBtn) {
    preloadWeatherBtn.onclick = async () => {
      const tasks = [];
      const seen = new Set();
      const fallbackCity = Object.keys(profile.cities)[0] || 'tokyo';
      trip.days.forEach((d) => {
        const keys = d.cities && d.cities.length > 0 ? d.cities : [fallbackCity];
        keys.forEach((ck) => {
          const cacheKey = `${profile.code}_${ck}_${d.isoDate || 'today'}`;
          if (!seen.has(cacheKey)) {
            seen.add(cacheKey);
            tasks.push({ ck, isoDate: d.isoDate, cacheKey });
          }
        });
      });
      if (tasks.length === 0) return;
      preloadWeatherBtn.disabled = true;
      let done = 0;
      const batchSize = 4;
      for (let i = 0; i < tasks.length; i += batchSize) {
        const batch = tasks.slice(i, i + batchSize);
        await Promise.all(batch.map(async (t) => {
          ui.weatherByCity[t.cacheKey] = await fetchCityWeather(t.ck, workspace.customCities, profile.code, t.isoDate);
          done++;
        }));
        preloadWeatherBtn.textContent = `預載天氣中 (${done}/${tasks.length})...`;
      }
      render();
      showToast(`已預載 ${tasks.length} 筆天氣，離線也能查看`);
    };
  }
  const checkUpdateBtn = document.getElementById('checkAppUpdateBtn');
  if (checkUpdateBtn) {
    checkUpdateBtn.onclick = async () => {
      try {
        if ('caches' in window) { const keys = await caches.keys(); await Promise.all(keys.map((k) => caches.delete(k))); }
        if ('serviceWorker' in navigator) { const reg = await navigator.serviceWorker.getRegistration(); if (reg) await reg.update(); }
      } catch (_) {}
      showToast('正在載入最新版本...'); setTimeout(() => window.location.reload(), 400);
    };
  }

  main.querySelectorAll('[data-action="open-release-notes"]').forEach((btn) => { btn.onclick = openReleaseNotesModal; });

  // Itinerary handlers
  main.querySelectorAll('[data-action="select-day"]').forEach((btn) => {
    btn.onclick = () => { ui.selectedDayIdx = Number(btn.dataset.idx); ui.selectedWeatherCityKey = null; ui.selectedNearbyCityKey = null; ui.showAddForm = false; render(); ensureWeatherForSelectedDay(); };
  });
  main.querySelectorAll('[data-action="jump-today"]').forEach((btn) => {
    btn.onclick = () => {
      const idx = getTodayDayIndex();
      if (idx >= 0) { ui.selectedDayIdx = idx; ui.selectedWeatherCityKey = null; ui.selectedNearbyCityKey = null; ui.showAddForm = false; render(); ensureWeatherForSelectedDay(); }
    };
  });
  main.querySelectorAll('[data-action="select-weather-city"]').forEach((btn) => {
    btn.onclick = () => { ui.selectedWeatherCityKey = btn.dataset.city; render(); ensureWeatherForSelectedDay(); };
  });
  main.querySelectorAll('[data-action="open-city-picker"]').forEach((btn) => { btn.onclick = openCityPickerModal; });
  main.querySelectorAll('[data-action="open-route-options"]').forEach((btn) => { btn.onclick = openRouteOptionsModal; });
  main.querySelectorAll('[data-action="sort-day-time"]').forEach((btn) => {
    btn.onclick = () => { trip.days[ui.selectedDayIdx].items.sort((a, b) => parseTimeMinutes(a.time) - parseTimeMinutes(b.time)); persist(); showToast('已依時間排序'); };
  });
  main.querySelectorAll('[data-action="toggle-hide-done"]').forEach((btn) => {
    btn.onclick = () => {
      ui.hideDoneSpots = !ui.hideDoneSpots;
      try { localStorage.setItem(HIDE_DONE_KEY, ui.hideDoneSpots ? '1' : '0'); } catch (_) {}
      render();
    };
  });
  main.querySelectorAll('[data-action="toggle-add-form"]').forEach((btn) => {
    btn.onclick = () => { ui.showAddForm = !ui.showAddForm; if (!ui.showAddForm) ui.pendingSpotPhotos = []; render(); };
  });
  main.querySelectorAll('[data-action="set-add-mode"]').forEach((btn) => {
    btn.onclick = () => { ui.addFormMode = btn.dataset.mode; render(); };
  });
  main.querySelectorAll('[data-action="toggle-spot-done"]').forEach((btn) => {
    btn.onclick = () => { const it = trip.days[ui.selectedDayIdx].items.find((i) => i.id === btn.dataset.id); if (it) { it.done = !it.done; it.updatedAt = Date.now(); persist(); } };
  });
  main.querySelectorAll('[data-action="manage-spot"]').forEach((btn) => {
    btn.onclick = () => openManageSpotModal(btn.dataset.type, btn.dataset.id, Number(btn.dataset.idx));
  });
  main.querySelectorAll('[data-action="view-spot-photo"]').forEach((btn) => {
    btn.onclick = () => { const it = trip.days[ui.selectedDayIdx].items.find((i) => i.id === btn.dataset.id); const src = it?.photos?.[Number(btn.dataset.pidx)]; if (src) openPhotoLightbox(src, it.title); };
  });

  const mapsUrlInput = document.getElementById('spotMapsUrlInput');
  const titleInput = document.getElementById('spotTitleInput');
  if (mapsUrlInput && titleInput) {
    mapsUrlInput.oninput = () => {
      const parsed = parseGoogleMapsShareInput(mapsUrlInput.value);
      if (parsed.url && parsed.url !== mapsUrlInput.value.trim()) mapsUrlInput.value = parsed.url;
      if (parsed.title && !titleInput.value.trim()) { titleInput.value = parsed.title; showToast(`已帶入「${parsed.title}」`); }
    };
  }
  const newSpotPhotoInput = document.getElementById('newSpotPhotoInput');
  if (newSpotPhotoInput) {
    newSpotPhotoInput.onchange = async (e) => {
      for (const f of Array.from(e.target.files || []).slice(0, 6)) { try { ui.pendingSpotPhotos.push(await compressAndUploadImage(f, 'photos')); } catch (_) {} }
      render();
    };
  }
  const addSpotForm = document.getElementById('addSpotForm');
  if (addSpotForm) {
    addSpotForm.onsubmit = (e) => {
      e.preventDefault(); const fd = new FormData(addSpotForm);
      trip.days[ui.selectedDayIdx].items.push({ id: 'it-' + Date.now(), time: fd.get('time'), title: fd.get('title'), category: fd.get('category'), transport: fd.get('transport'), note: fd.get('note'), mapsUrl: (fd.get('mapsUrl') || '').trim(), photos: ui.pendingSpotPhotos.slice(), addedBy: trip.currentUser, updatedAt: Date.now() });
      ui.pendingSpotPhotos = []; ui.showAddForm = false; persist(); showToast('已加入行程');
    };
  }
  const addTransitForm = document.getElementById('addTransitForm');
  if (addTransitForm) {
    addTransitForm.onsubmit = (e) => {
      e.preventDefault(); const fd = new FormData(addTransitForm);
      const transitType = fd.get('transitType') || '新幹線';
      const lineName = (fd.get('lineName') || '').trim();
      const depTime = (fd.get('depTime') || '').trim();
      const depStation = (fd.get('depStation') || '').trim();
      const arrStation = (fd.get('arrStation') || '').trim();
      trip.days[ui.selectedDayIdx].items.push({
        id: 'it-tr-' + Date.now(), time: depTime || '09:30', title: lineName || `${depStation} → ${arrStation}`, category: '交通',
        transport: (fd.get('duration') || '').trim() || `${depStation} → ${arrStation}`, note: (fd.get('note') || '').trim(), mapsUrl: '', photos: [],
        transit: {
          transitType,
          lineName,
          depStation,
          depPlatform: (fd.get('depPlatform') || '').trim(),
          depTime,
          arrStation,
          arrPlatform: (fd.get('arrPlatform') || '').trim(),
          arrTime: (fd.get('arrTime') || '').trim(),
          seatInfo: (fd.get('seatInfo') || '').trim()
        },
        addedBy: trip.currentUser,
        updatedAt: Date.now()
      });
      ui.showAddForm = false; persist(); showToast(`已加入${transitType} ${lineName}`);
    };
  }
  const addFlightForm = document.getElementById('addFlightForm');
  if (addFlightForm) {
    addFlightForm.onsubmit = (e) => {
      e.preventDefault(); const fd = new FormData(addFlightForm);
      const flightNo = (fd.get('flightNo') || '').trim().toUpperCase(), airline = (fd.get('airline') || '').trim(), depTime = (fd.get('depTime') || '').trim();
      trip.days[ui.selectedDayIdx].items.unshift({
        id: 'it-fl-' + Date.now(), time: depTime || '09:00', title: `${flightNo} ${airline}`.trim(), category: '航班',
        transport: `${fd.get('depAirport')} → ${fd.get('arrAirport')}`, note: (fd.get('note') || '').trim(), mapsUrl: '', photos: [],
        flight: { flightNo, airline, depAirport: fd.get('depAirport'), depTerminal: fd.get('depTerminal'), depTime, arrAirport: fd.get('arrAirport'), arrTerminal: fd.get('arrTerminal'), arrTime: fd.get('arrTime'), bookingRef: (fd.get('bookingRef') || '').trim().toUpperCase() },
        addedBy: trip.currentUser,
        updatedAt: Date.now()
      });
      ui.showAddForm = false; persist(); showToast(`已加入航班 ${flightNo}`);
    };
  }

  // Shared Export & Edit actions
  main.querySelectorAll('[data-action="edit-item"]').forEach((btn) => { btn.onclick = () => openEditItemModal(btn.dataset.type, btn.dataset.id); });
  main.querySelectorAll('[data-action="copy-text-itinerary"]').forEach((btn) => { btn.onclick = copyPlainTextItinerary; });
  main.querySelectorAll('[data-action="export-expenses-csv"]').forEach((btn) => { btn.onclick = exportExpensesCsv; });
  main.querySelectorAll('[data-action="export-itinerary-csv"]').forEach((btn) => { btn.onclick = exportItineraryCsv; });
  main.querySelectorAll('[data-action="download-itinerary-csv-template"]').forEach((btn) => { btn.onclick = downloadItineraryCsvTemplate; });
  const importCsvInput = document.getElementById('importItineraryCsvInput');
  if (importCsvInput) {
    importCsvInput.onchange = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => importItineraryCsvText(reader.result);
      reader.readAsText(file, 'utf-8');
      e.target.value = '';
    };
  }

  // Shopping handlers
  main.querySelectorAll('[data-action="shop-scope"]').forEach((btn) => { btn.onclick = () => { ui.shopScope = btn.dataset.scope; privateShopCache = null; ui.showAddShopping = false; localStorage.setItem('tabinote_shop_scope_v1', ui.shopScope); render(); }; });
  const kwInput = document.getElementById('priceKeywordInput');
  if (kwInput) kwInput.oninput = () => { ui.priceKeyword = kwInput.value; render(); const n = document.getElementById('priceKeywordInput'); if (n) { n.focus(); n.setSelectionRange(ui.priceKeyword.length, ui.priceKeyword.length); } };
  main.querySelectorAll('[data-action="pick-keyword"]').forEach((btn) => { btn.onclick = () => { ui.priceKeyword = btn.dataset.kw; render(); }; });
  const clearKw = main.querySelector('[data-action="clear-keyword"]');
  if (clearKw) clearKw.onclick = () => { ui.priceKeyword = ''; render(); };
  const quickAddSearch = main.querySelector('[data-action="quick-add-from-search"]');
  if (quickAddSearch) {
    quickAddSearch.onclick = () => {
      const r = resolveLocalKeyword(ui.priceKeyword); if (!r.display) return;
      getShopList().unshift({ id: 'sh-' + Date.now(), name: r.display, jpKeyword: r.local, category: r.matchedPreset?.category || '購物', targetPriceJpy: r.matchedPreset?.refPrice || profile.defaultConvAmount || 100, store: '待比價', bought: false, taxFree: true, transferred: false, owner: trip.currentUser, updatedAt: Date.now() });
      persistShop(); showToast(`已加入：${r.display}`);
    };
  }
  const toggleShopBtn = main.querySelector('[data-action="toggle-add-shopping"]');
  if (toggleShopBtn) toggleShopBtn.onclick = () => { ui.showAddShopping = !ui.showAddShopping; render(); };
  const addShopForm = document.getElementById('addShoppingForm');
  if (addShopForm) {
    addShopForm.onsubmit = (e) => {
      e.preventDefault(); const fd = new FormData(addShopForm); const name = fd.get('name');
      getShopList().unshift({ id: 'sh-' + Date.now(), name, jpKeyword: resolveLocalKeyword(name).local, category: '購物', targetPriceJpy: Number(fd.get('price')) || 0, store: fd.get('store') || '當地通路', bought: false, taxFree: true, transferred: false, owner: trip.currentUser, updatedAt: Date.now() });
      ui.showAddShopping = false; persistShop(); showToast('已加入購買清單');
    };
  }
  main.querySelectorAll('[data-action="toggle-bought"]').forEach((chk) => { chk.onchange = () => { const it = getShopList().find((i) => i.id === chk.dataset.id); if (it) { it.bought = chk.checked; it.updatedAt = Date.now(); } persistShop(); }; });
  main.querySelectorAll('[data-action="delete-shopping"]').forEach((btn) => {
    btn.onclick = () => {
      const list = getShopList();
      const i = list.findIndex((x) => x.id === btn.dataset.id);
      if (i < 0) return;
      const removed = list[i];
      if (!isPrivateShop()) collab.markDeleted(workspace, removed.id);
      const next = list.slice(); next.splice(i, 1);
      setShopList(next); persistShop();
      showToast(`已刪除「${removed.name}」`, () => {
        if (!isPrivateShop()) collab.unmarkDeleted(workspace, removed.id);
        const curList = getShopList().slice();
        curList.splice(Math.min(i, curList.length), 0, removed);
        setShopList(curList); persistShop(); showToast('已復原商品');
      });
    };
  });
  main.querySelectorAll('[data-action="transfer-expense"]').forEach((btn) => {
    btn.onclick = () => {
      const it = getShopList().find((i) => i.id === btn.dataset.id); if (!it || it.transferred) return;
      it.transferred = true; it.updatedAt = Date.now();
      trip.expenses.push({ id: 'ex-' + Date.now(), date: trip.days[ui.selectedDayIdx].date, title: it.name, category: '購物', amountJpy: Number(it.targetPriceJpy) || 0, payment: '信用卡', paidBy: trip.currentUser, splitBetween: [trip.currentUser], updatedAt: Date.now() });
      persist(); showToast(`已轉入記帳：${it.name}`);
    };
  });

  // Expense handlers
  main.querySelectorAll('[data-action="toggle-settled"]').forEach((btn) => {
    btn.onclick = () => {
      const key = btn.dataset.key;
      if (!key) return;
      if (!trip.settledTransfers || typeof trip.settledTransfers !== 'object') trip.settledTransfers = {};
      if (trip.settledTransfers[key]) {
        delete trip.settledTransfers[key];
        showToast('已改回未結清');
      } else {
        trip.settledTransfers[key] = Date.now();
        showToast('已標記為已結清 ✓');
      }
      trip.updatedAt = Date.now();
      persist();
    };
  });
  main.querySelectorAll('[data-action="copy-settlements"]').forEach((btn) => {
    btn.onclick = async () => {
      const { transfers } = calculateSplitSettlements(trip.expenses, trip.members, trip.exchangeRate);
      if (transfers.length === 0) return;
      const totalAmt = trip.expenses.reduce((s, e) => s + getExpenseLocalAmt(e), 0);
      const totalTwd = trip.expenses.reduce((s, e) => s + getExpenseTwd(e), 0);
      const lines = [
        `${profile.flag} ${trip.tripTitle}｜分帳結算`,
        `累計花費：${cur.symbol}${fmt(totalAmt)}（台幣 $${fmt(totalTwd)}）`,
        '------------------------',
        ...transfers.map((t) => `• ${t.from} ➜ ${t.to}：${cur.symbol}${fmt(t.amountJpy)}（台幣 $${fmt(toTwd(t.amountJpy))}）`)
      ];
      const text = lines.join('\n');
      try { await navigator.clipboard.writeText(text); showToast('已複製分帳結算，可貼到 LINE'); }
      catch (_) { showCopySheet('複製分帳結算', text); }
    };
  });
  const expFilterMemberSel = document.getElementById('expFilterMemberSel');
  if (expFilterMemberSel) expFilterMemberSel.onchange = () => { ui.expenseFilterMember = expFilterMemberSel.value; render(); };
  const expFilterCatSel = document.getElementById('expFilterCatSel');
  if (expFilterCatSel) expFilterCatSel.onchange = () => { ui.expenseFilterCat = expFilterCatSel.value; render(); };
  main.querySelectorAll('[data-action="quick-emergency"]').forEach((btn) => { btn.onclick = () => openEmergencyModal(null); });
  main.querySelectorAll('[data-action="quick-tickets"]').forEach((btn) => { btn.onclick = openTicketsModal; });
  main.querySelectorAll('[data-action="quick-phrase"]').forEach((btn) => { btn.onclick = () => openPhraseModal(null); });
  main.querySelectorAll('[data-action="quick-ai-route"]').forEach((btn) => { btn.onclick = () => openAiAssistantModal('route'); });
  main.querySelectorAll('[data-action="quick-ai-translate"]').forEach((btn) => { btn.onclick = () => openAiAssistantModal('translate'); });
  main.querySelectorAll('[data-action="quick-ai-receipt"]').forEach((btn) => { btn.onclick = () => openAiAssistantModal('receipt'); });
  main.querySelectorAll('[data-action="toggle-add-expense"]').forEach((btn) => { btn.onclick = () => { ui.showAddExpense = !ui.showAddExpense; if (ui.showAddExpense) ui.showConverter = false; render(); }; });
  main.querySelectorAll('[data-action="toggle-converter"]').forEach((btn) => { btn.onclick = () => { ui.showConverter = !ui.showConverter; if (ui.showConverter) ui.showAddExpense = false; render(); }; });
  const refreshRateBtn = main.querySelector('[data-action="refresh-rate"]');
  if (refreshRateBtn) {
    refreshRateBtn.onclick = async () => {
      const live = await fetchLiveRateToTwd(cur.code);
      if (live) { trip.exchangeRate = live.rate; trip.rateUpdatedAt = live.updatedAt; persist(); showToast(`最新匯率：1 ${cur.code} = $${live.rate}`); }
      else showToast('離線中，保留目前匯率');
    };
  }
  const rateInput = document.getElementById('rateInput');
  if (rateInput) rateInput.onchange = () => { const v = parseFloat(rateInput.value); if (v > 0) { trip.exchangeRate = v; persist(); } };
  const convLocal = document.getElementById('convLocal'), convTwd = document.getElementById('convTwd'), taxText = document.getElementById('taxFreeCalcText');
  if (convLocal && convTwd && taxText) {
    const tfRate = profile.taxFreeRate || 0;
    const upd = (v) => { if (tfRate > 0) { const tf = Math.round(v / (1 + tfRate / 100)); taxText.textContent = `退稅約 ${tfRate}%：${cur.symbol}${fmt(tf)} ≈ 台幣 $${fmt(toTwd(tf))}`; } };
    convLocal.oninput = () => { const v = parseFloat(convLocal.value) || 0; convTwd.value = toTwd(v); upd(v); };
    convTwd.oninput = () => { const v = parseFloat(convTwd.value) || 0; const lv = Number((v / trip.exchangeRate).toFixed(trip.exchangeRate >= 10 ? 2 : 0)); convLocal.value = lv; upd(lv); };
  }
  const addExpForm = document.getElementById('addExpenseForm');
  if (addExpForm) {
    const curSel = document.getElementById('addExpCurrency');
    const amtInput = document.getElementById('addExpAmount');
    const previewEl = document.getElementById('addExpPreview');
    const updateExpPreview = () => {
      if (!curSel || !amtInput || !previewEl) return;
      const v = parseFloat(amtInput.value);
      if (!v || v <= 0) { previewEl.classList.add('hidden'); return; }
      previewEl.classList.remove('hidden');
      previewEl.textContent = curSel.value === 'TWD'
        ? `約合 ${cur.name} ${cur.symbol}${fmt(toLocalFromTwd(v))}（依目前匯率 ${trip.exchangeRate} 換算分帳）`
        : `約合台幣 $${fmt(toTwd(v))}`;
    };
    if (curSel) curSel.onchange = updateExpPreview;
    if (amtInput) amtInput.oninput = updateExpPreview;

    addExpForm.onsubmit = (e) => {
      e.preventDefault(); const fd = new FormData(addExpForm);
      const splitBetween = fd.getAll('splitBetween'), paidBy = fd.get('paidBy') || trip.currentUser;
      const inCur = fd.get('inputCurrency') || 'LOCAL';
      const rawAmt = Number(fd.get('amount')) || 0;
      const amountJpy = inCur === 'TWD' ? toLocalFromTwd(rawAmt) : rawAmt;
      trip.expenses.push({ id: 'ex-' + Date.now(), date: trip.days[ui.selectedDayIdx].date, title: fd.get('title'), category: fd.get('category'), amountJpy, inputCurrency: inCur, inputAmount: rawAmt, payment: fd.get('payment'), paidBy, splitBetween: splitBetween.length ? splitBetween : [paidBy], updatedAt: Date.now() });
      ui.showAddExpense = false; persist(); showToast(inCur === 'TWD' ? `已記帳 台幣 $${fmt(rawAmt)}` : `已記帳 ${cur.symbol}${fmt(rawAmt)}`);
    };
  }
  main.querySelectorAll('[data-action="delete-expense"]').forEach((btn) => {
    btn.onclick = () => {
      const i = trip.expenses.findIndex((e) => e.id === btn.dataset.id);
      if (i < 0) return;
      const removed = trip.expenses[i];
      collab.markDeleted(workspace, removed.id);
      trip.expenses.splice(i, 1); persist();
      showToast(`已刪除「${removed.title}」`, () => {
        collab.unmarkDeleted(workspace, removed.id);
        trip.expenses.splice(Math.min(i, trip.expenses.length), 0, removed);
        persist(); showToast('已復原花費');
      });
    };
  });

  // Nearby handlers
  main.querySelectorAll('[data-action="use-gps-nearby"]').forEach((btn) => {
    btn.onclick = () => {
      if (!('geolocation' in navigator)) { showToast('此瀏覽器不支援定位功能'); return; }
      showToast('正在取得目前 GPS 位置...');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          ui.nearbyGps = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          ui.nearbyUseGps = true;
          ensureNearbyPlaces(true);
        },
        () => showToast('無法取得定位，請確認已允許位置權限'),
        { enableHighAccuracy: true, timeout: 8000 }
      );
    };
  });
  main.querySelectorAll('[data-action="select-nearby-city"]').forEach((btn) => {
    btn.onclick = () => { ui.nearbyUseGps = false; ui.selectedNearbyCityKey = btn.dataset.city; render(); ensureNearbyPlaces(); };
  });
  main.querySelectorAll('[data-action="toggle-google-key"]').forEach((btn) => {
    btn.onclick = () => { ui.showGoogleKeyForm = !ui.showGoogleKeyForm; render(); };
  });
  const googleKeyForm = document.getElementById('googlePlacesKeyForm');
  if (googleKeyForm) {
    googleKeyForm.onsubmit = (e) => {
      e.preventDefault();
      const val = e.target.apiKey.value.trim();
      ui.googlePlacesKey = val;
      if (val) localStorage.setItem(GOOGLE_PLACES_KEY, val);
      else localStorage.removeItem(GOOGLE_PLACES_KEY);
      ui.showGoogleKeyForm = false;
      render();
      ensureNearbyPlaces(true);
      showToast(val ? '已儲存 Google Places API 金鑰' : '已切換回免費模式');
    };
  }
  const clearGoogleKeyBtn = document.getElementById('clearGoogleKeyBtn');
  if (clearGoogleKeyBtn) {
    clearGoogleKeyBtn.onclick = () => {
      ui.googlePlacesKey = '';
      localStorage.removeItem(GOOGLE_PLACES_KEY);
      ui.showGoogleKeyForm = false;
      ui.nearbyError = '';
      render();
      ensureNearbyPlaces(true);
      showToast('已清除 Google API 金鑰');
    };
  }
  const openOnlyChk = document.getElementById('openOnlyCheckbox');
  if (openOnlyChk) openOnlyChk.onchange = () => { ui.nearbyOpenOnly = openOnlyChk.checked; render(); };
  main.querySelectorAll('[data-action="nearby-filter"]').forEach((btn) => { btn.onclick = () => { ui.nearbyFilter = btn.dataset.cat; render(); if (ui.googlePlacesKey) ensureNearbyPlaces(); }; });
  main.querySelectorAll('[data-action="refresh-nearby"]').forEach((btn) => { btn.onclick = () => ensureNearbyPlaces(true); });
  main.querySelectorAll('[data-action="add-nearby-spot"]').forEach((btn) => {
    btn.onclick = () => {
      const day = trip.days[ui.selectedDayIdx];
      const live = ui.nearbyPlacesByKey[btn.dataset.cache] || [];
      const preset = profile.nearbyPresets?.[btn.dataset.city] || [];
      const p = live.find((x) => x.id === btn.dataset.id) || preset.find((x) => x.id === btn.dataset.id);
      if (!p) return;
      day.items.push({ id: 'it-' + Date.now(), time: '彈性', title: p.name, category: p.type === '餐廳' || p.type === '咖啡' ? '美食' : p.type, transport: `步行 ${p.walkMin} 分`, note: p.price || '', mapsUrl: p.lat && p.lng ? `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}` : '', photos: [], addedBy: trip.currentUser });
      persist(); showToast(`已加入 Day ${day.dayNumber}：${p.name}`);
    };
  });
}

// --- Bootstrapping ---
document.querySelectorAll('.nav-btn').forEach((btn) => {
  btn.onclick = () => {
    ui.activeTab = btn.dataset.tab;
    render();
    if (ui.activeTab === 'itinerary') ensureWeatherForSelectedDay();
    else if (ui.activeTab === 'nearby') ensureNearbyPlaces();
  };
});
document.getElementById('openTripManagerBtn').onclick = () => { ui.activeTab = 'trips'; render(); };
document.getElementById('openToolboxBtn').onclick = openToolboxModal;

function openGlobalSearchModal() {
  const modal = document.getElementById('modalOverlay');
  const box = document.getElementById('modalContent');
  const trip = getActiveTrip();
  const cur = getCurrency();

  box.innerHTML = `
    <div class="ios-sheet-handle"></div>
    <div class="flex items-center justify-between gap-2">
      <h2 class="text-lg font-extrabold text-[var(--t-ink)] inline-flex items-center gap-1.5">${icon('search', 18)}<span>搜尋全行程與花費</span></h2>
      <button id="closeModalBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">關閉</button>
    </div>
    <div class="relative">
      <input id="globalSearchInput" type="search" placeholder="輸入景點、餐廳、列車、商品或花費關鍵字..." autocomplete="off" class="w-full px-3.5 py-3 ios-input text-sm font-semibold" />
    </div>
    <div id="globalSearchResults" class="space-y-3"></div>
  `;
  modal.classList.remove('hidden');
  document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
  modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };

  const input = document.getElementById('globalSearchInput');
  const resBox = document.getElementById('globalSearchResults');

  const renderResults = (rawQ) => {
    const q = String(rawQ || '').trim().toLowerCase();
    if (!q) {
      const totalSpots = (trip.days || []).reduce((s, d) => s + (d.items?.length || 0), 0);
      resBox.innerHTML = `
        <div class="ios-card p-4 text-xs text-[var(--t-muted)] leading-relaxed space-y-1.5">
          <div class="font-extrabold text-[var(--t-ink)]">快速查找「${esc(trip.tripTitle)}」</div>
          <div>可一次搜尋共 <span class="font-mono font-bold text-[var(--t-primary)]">${totalSpots}</span> 筆行程、<span class="font-mono font-bold text-[var(--t-primary)]">${(trip.shoppingList || []).length}</span> 筆共享購物、<span class="font-mono font-bold text-[var(--t-primary)]">${(trip.expenses || []).length}</span> 筆記帳。</div>
        </div>`;
      return;
    }

    const spotHits = [];
    (trip.days || []).forEach((d, dayIdx) => {
      const cityNames = (d.cities || []).map((ck) => getCityInfo(ck).name).join('・');
      (d.items || []).forEach((it) => {
        const hay = [
          it.title, it.category, it.time, it.transport, it.note, cityNames,
          it.flight?.flightNo, it.flight?.airline, it.flight?.depAirport, it.flight?.arrAirport,
          it.transit?.lineName, it.transit?.depStation, it.transit?.arrStation
        ].filter(Boolean).join(' ').toLowerCase();
        if (hay.includes(q)) spotHits.push({ dayIdx, day: d, item: it });
      });
    });

    const shopHits = [];
    (trip.shoppingList || []).forEach((it) => {
      const hay = [it.name, it.jpKeyword, it.store, it.owner, it.category].filter(Boolean).join(' ').toLowerCase();
      if (hay.includes(q)) shopHits.push({ scope: 'shared', item: it });
    });
    const privList = (() => {
      try {
        const map = JSON.parse(localStorage.getItem('tabinote_private_shopping_v1') || '{}') || {};
        return Array.isArray(map[trip.id]) ? map[trip.id] : [];
      } catch (_) { return []; }
    })();
    privList.forEach((it) => {
      const hay = [it.name, it.jpKeyword, it.store, it.owner, it.category].filter(Boolean).join(' ').toLowerCase();
      if (hay.includes(q)) shopHits.push({ scope: 'private', item: it });
    });

    const expHits = [];
    (trip.expenses || []).forEach((e) => {
      const hay = [e.title, e.category, e.paidBy, e.payment, e.date].filter(Boolean).join(' ').toLowerCase();
      if (hay.includes(q)) expHits.push(e);
    });

    const totalHits = spotHits.length + shopHits.length + expHits.length;
    if (totalHits === 0) {
      resBox.innerHTML = `<div class="ios-card p-4 text-sm font-bold text-center text-[var(--t-muted)]">找不到包含「${esc(rawQ.trim())}」的項目</div>`;
      return;
    }

    resBox.innerHTML = `
      ${spotHits.length > 0 ? `
        <section class="ios-card p-3.5 space-y-2">
          <div class="text-xs font-extrabold text-[var(--t-muted)]">行程（${spotHits.length}）</div>
          ${spotHits.slice(0, 20).map((h) => `
            <button type="button" data-jump-day="${h.dayIdx}" class="w-full text-left p-2.5 rounded-xl bg-[var(--t-bg)] flex items-center justify-between gap-2 active:scale-[0.99] transition">
              <div class="min-w-0">
                <div class="text-sm font-extrabold text-[var(--t-ink)] truncate">${esc(h.item.title)}</div>
                <div class="text-xs text-[var(--t-muted)] truncate">Day ${h.day.dayNumber}（${esc(h.day.date)}）· ${esc(h.item.time || '')} · ${esc(h.item.category || '景點')}</div>
              </div>
              <span class="shrink-0 text-xs font-extrabold text-[var(--t-primary)]">查看</span>
            </button>
          `).join('')}
        </section>
      ` : ''}

      ${shopHits.length > 0 ? `
        <section class="ios-card p-3.5 space-y-2">
          <div class="text-xs font-extrabold text-[var(--t-muted)]">購物清單（${shopHits.length}）</div>
          ${shopHits.slice(0, 15).map((h) => `
            <button type="button" data-jump-shop="${h.scope}" class="w-full text-left p-2.5 rounded-xl bg-[var(--t-bg)] flex items-center justify-between gap-2 active:scale-[0.99] transition">
              <div class="min-w-0">
                <div class="text-sm font-extrabold text-[var(--t-ink)] truncate">${esc(h.item.name)}</div>
                <div class="text-xs text-[var(--t-muted)] truncate">${h.scope === 'private' ? '私人清單' : '共享清單'} · ${esc(h.item.store || '待比價')}${h.item.bought ? ' · 已買' : ''}</div>
              </div>
              <span class="shrink-0 text-xs font-mono font-bold text-[var(--t-primary)]">${esc(cur.symbol)}${fmt(h.item.targetPriceJpy)}</span>
            </button>
          `).join('')}
        </section>
      ` : ''}

      ${expHits.length > 0 ? `
        <section class="ios-card p-3.5 space-y-2">
          <div class="text-xs font-extrabold text-[var(--t-muted)]">記帳花費（${expHits.length}）</div>
          ${expHits.slice(0, 15).map((e) => `
            <button type="button" data-jump-exp="1" class="w-full text-left p-2.5 rounded-xl bg-[var(--t-bg)] flex items-center justify-between gap-2 active:scale-[0.99] transition">
              <div class="min-w-0">
                <div class="text-sm font-extrabold text-[var(--t-ink)] truncate">${esc(e.title)}</div>
                <div class="text-xs text-[var(--t-muted)] truncate">${esc(e.date)} · ${esc(e.category || '')} · ${esc(e.paidBy || '我')}先付</div>
              </div>
              <span class="shrink-0 text-xs font-mono font-bold text-[var(--t-primary)]">$${fmt(getExpenseTwd(e))}</span>
            </button>
          `).join('')}
        </section>
      ` : ''}
    `;

    resBox.querySelectorAll('[data-jump-day]').forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.jumpDay) || 0;
        ui.activeTab = 'itinerary';
        ui.selectedDayIdx = idx;
        modal.classList.add('hidden');
        render();
        ensureWeatherForSelectedDay();
        const d = trip.days[idx];
        if (d) showToast(`已跳至 Day ${d.dayNumber}（${d.date}）`);
      };
    });
    resBox.querySelectorAll('[data-jump-shop]').forEach((btn) => {
      btn.onclick = () => {
        ui.shopScope = btn.dataset.jumpShop === 'private' ? 'private' : 'shared';
        privateShopCache = null;
        localStorage.setItem('tabinote_shop_scope_v1', ui.shopScope);
        ui.activeTab = 'shopping';
        modal.classList.add('hidden');
        render();
      };
    });
    resBox.querySelectorAll('[data-jump-exp]').forEach((btn) => {
      btn.onclick = () => {
        ui.activeTab = 'expenses';
        modal.classList.add('hidden');
        render();
      };
    });
  };

  renderResults('');
  input.oninput = () => renderResults(input.value);
  setTimeout(() => { try { input.focus(); } catch (_) {} }, 50);
}

const openSearchBtn = document.getElementById('openSearchBtn');
if (openSearchBtn) openSearchBtn.onclick = openGlobalSearchModal;

const headerSyncBtn = document.getElementById('headerSyncBtn');
if (headerSyncBtn) {
  headerSyncBtn.onclick = async () => {
    if (!fsCloud.isActive() && !collab.isCloudEnabled()) {
      openCollabModal();
      return;
    }
    const iconEl = document.getElementById('headerSyncIcon');
    if (iconEl) iconEl.classList.add('animate-spin');
    headerSyncBtn.disabled = true;
    try {
      if (fsCloud.isActive()) {
        await fsCloud.pushWorkspace(workspace);
        showToast('已完成 Firestore 即時同步');
      } else {
        const res = await collab.manualMergeSync(workspace);
        showToast(res.message || (res.ok ? '已同步最新資料' : '同步失敗'));
      }
    } catch (_) {
      showToast('雲端同步失敗，請稍後再試');
    } finally {
      if (iconEl) iconEl.classList.remove('animate-spin');
      headerSyncBtn.disabled = false;
    }
  };
}

// Lock background page scroll & enable smooth swipe-down-to-close on bottom sheet modals
(() => {
  const overlay = document.getElementById('modalOverlay');
  const content = document.getElementById('modalContent');
  if (!overlay || !content) return;

  let wasOpen = !overlay.classList.contains('hidden');
  let lastFocusedEl = null;

  const syncModalBodyLock = () => {
    const isOpen = !overlay.classList.contains('hidden');
    document.body.classList.toggle('modal-open', isOpen);
    content.style.transition = '';
    content.style.transform = '';
    if (isOpen && !wasOpen) {
      lastFocusedEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      content.scrollTop = 0;
      setTimeout(() => {
        if (!overlay.classList.contains('hidden')) {
          const target = content.querySelector('#closeModalBtn, button, input, select, textarea, a[href]');
          if (target instanceof HTMLElement) { try { target.focus({ preventScroll: true }); } catch (_) {} }
        }
      }, 30);
    } else if (!isOpen && wasOpen && lastFocusedEl) {
      const prev = lastFocusedEl;
      lastFocusedEl = null;
      if (document.body.contains(prev)) {
        try { prev.focus({ preventScroll: true }); } catch (_) {}
      }
    }
    wasOpen = isOpen;
  };
  new MutationObserver(syncModalBodyLock).observe(overlay, { attributes: true, attributeFilter: ['class'] });

  let startY = 0;
  let startX = 0;
  let dragY = 0;
  let dragging = false;
  let startTime = 0;

  content.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    if (e.target.closest('input, select, textarea')) return;
    if (content.scrollTop > 2) return;
    startY = e.touches[0].clientY;
    startX = e.touches[0].clientX;
    dragY = 0;
    dragging = false;
    startTime = Date.now();
  }, { passive: true });

  content.addEventListener('touchmove', (e) => {
    if (!startY || e.touches.length !== 1) return;
    const dy = e.touches[0].clientY - startY;
    const dx = e.touches[0].clientX - startX;
    if (!dragging) {
      if (dy > 8 && dy > Math.abs(dx) && content.scrollTop <= 0) {
        dragging = true;
        content.style.transition = 'none';
      } else if (dy < -4 || Math.abs(dx) > 12) {
        startY = 0;
        return;
      }
    }
    if (dragging && dy > 0) {
      e.preventDefault();
      dragY = dy;
      content.style.transform = `translateY(${dy}px)`;
    }
  }, { passive: false });

  const finishDrag = () => {
    if (!dragging) { startY = 0; return; }
    const elapsed = Math.max(1, Date.now() - startTime);
    const shouldClose = dragY > 85 || (dragY > 36 && dragY / elapsed > 0.45);
    dragging = false;
    startY = 0;
    if (shouldClose) {
      content.style.transition = 'transform 0.18s ease-out';
      content.style.transform = 'translateY(100%)';
      setTimeout(() => {
        const closeBtn = document.getElementById('closeModalBtn');
        if (closeBtn) closeBtn.click();
        else overlay.classList.add('hidden');
        content.style.transition = '';
        content.style.transform = '';
      }, 170);
    } else {
      content.style.transition = 'transform 0.2s ease-out';
      content.style.transform = 'translateY(0)';
    }
  };

  content.addEventListener('touchend', finishDrag, { passive: true });
  content.addEventListener('touchcancel', finishDrag, { passive: true });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const cf = document.getElementById('confirmOverlay');
    if (cf && !cf.classList.contains('hidden')) {
      document.getElementById('cfCancelBtn')?.click();
      return;
    }
    if (!overlay.classList.contains('hidden')) {
      const closeBtn = document.getElementById('closeModalBtn');
      if (closeBtn) closeBtn.click();
      else overlay.classList.add('hidden');
    }
  });
})();

document.getElementById('headerTimeStrip').onclick = () => {
  const order = ['auto', 'day', 'night'];
  const next = order[(order.indexOf(ui.themeOverride) + 1) % order.length];
  ui.themeOverride = next; localStorage.setItem(THEME_MODE_KEY, next);
  if (fsCloud.isSignedIn()) fsCloud.saveUserPrefs({ themeOverride: next });
  const { pal } = applyDynamicTheme(); updateHeaderClock();
  showToast(next === 'auto' ? `自動模式（${pal.name}）` : `${pal.name}`);
};

document.getElementById('fontSizeToggleBtn').onclick = () => {
  ui.isXLargeFont = !ui.isXLargeFont; localStorage.setItem(FONT_PREF_KEY, ui.isXLargeFont ? '1' : '0');
  if (fsCloud.isSignedIn()) fsCloud.saveUserPrefs({ isXLargeFont: ui.isXLargeFont });
  applyFontPreference(); showToast(ui.isXLargeFont ? '已開啟放大文字' : '已恢復標準文字');
};

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); ui.deferredInstallPrompt = e;
  const installBtn = document.getElementById('installPwaBtn');
  installBtn.classList.remove('hidden');
  installBtn.onclick = async () => { if (!ui.deferredInstallPrompt) return; ui.deferredInstallPrompt.prompt(); await ui.deferredInstallPrompt.userChoice; ui.deferredInstallPrompt = null; installBtn.classList.add('hidden'); };
});

if ('serviceWorker' in navigator) {
  let reloadingForSwUpdate = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloadingForSwUpdate) return;
    reloadingForSwUpdate = true; window.location.reload();
  });
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
      if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      reg.addEventListener('updatefound', () => {
        const inst = reg.installing; if (!inst) return;
        inst.addEventListener('statechange', () => { if (inst.state === 'installed' && navigator.serviceWorker.controller) inst.postMessage({ type: 'SKIP_WAITING' }); });
      });
    } catch (_) {}
  });
}

selectTodayIfInTrip();
render();
ensureWeatherForSelectedDay();
setInterval(updateHeaderClock, 30000);
if (loaded.inviteGoogleKey) {
  ui.googlePlacesKey = loaded.inviteGoogleKey;
}
if (loaded.joinedCloudInvite && collab.isCloudEnabled()) {
  collab.syncOnce({ force: true, silent: true }).then((ok) => {
    collab.startCloudSync(() => workspace.updatedAt);
    if (ok) {
      ensureWeatherForSelectedDay();
      showToast('已自動連上家庭雲端行程！');
    } else {
      showToast('已儲存家庭雲端設定，等待同步中');
    }
  });
} else {
  collab.startCloudSync(() => workspace.updatedAt);
}
if (loaded.importedFromLink) showToast('已成功載入家人分享的旅程');

fsCloud.init(async (user) => {
  if (user && fsCloud.userPrefs) {
    const p = fsCloud.userPrefs;
    if (typeof p.isXLargeFont === 'boolean') {
      ui.isXLargeFont = p.isXLargeFont;
      localStorage.setItem(FONT_PREF_KEY, ui.isXLargeFont ? '1' : '0');
      applyFontPreference();
    }
    if (p.themeOverride === 'auto' || p.themeOverride === 'day' || p.themeOverride === 'night') {
      ui.themeOverride = p.themeOverride;
      localStorage.setItem(THEME_MODE_KEY, ui.themeOverride);
      applyDynamicTheme();
    }
  }
  if (user && pendingFsInvite) {
    const invite = pendingFsInvite;
    pendingFsInvite = null;
    try {
      collab.createAutoSnapshot('加入 Firestore 群組前備份', workspace);
      await fsCloud.joinRoomWithInvite(invite.roomId, invite.inviteCode);
      startFirestoreSubscription(invite.roomId);
      showToast('已自動加入 Firestore 群組並同步！');
    } catch (err) {
      console.warn('Auto join invite failed:', err);
      showToast('自動加入群組失敗，請確認邀請連結');
    }
  } else if (user && fsCloud.activeRoomId) {
    startFirestoreSubscription(fsCloud.activeRoomId);
  }
  render();
  const modal = document.getElementById('modalOverlay');
  if (modal && !modal.classList.contains('hidden') && (document.getElementById('fsGoogleSignInBtn') || document.getElementById('fsNicknameForm'))) {
    openCollabModal();
  }
});
if (pendingFsInvite && !fsCloud.isSignedIn()) {
  showToast('偵測到群組邀請連結，請到「工具箱 → 共同編輯」登入 Google 加入');
}
