import {
  COUNTRY_PROFILES,
  getCountryProfile,
  getThemePalette,
  createPackingListForTrip,
  getCitiesForCountry,
  formatShortRange,
  generateDaysForRange,
  createNewTrip,
  createInitialWorkspaceState
} from './data.js';
import { fetchCityWeather, geocodeCity, fetchLiveRateToTwd } from './api.js';
import { CollabEngine, calculateSplitSettlements } from './collab.js';

const FONT_PREF_KEY = 'tabinote_font_xlarge_v1';
const THEME_MODE_KEY = 'tabinote_theme_mode_v1';
const APP_VERSION = 'v16';

// --- App UI State ---
const ui = {
  activeTab: 'itinerary',
  selectedDayIdx: 0,
  selectedNearbyCityKey: null,
  showAddSpot: false,
  showAddFlight: false,
  pendingSpotPhotos: [],
  showAddShopping: false,
  priceKeyword: '',
  nearbyFilter: '全部',
  nearbyOpenOnly: true,
  weatherByCity: {},
  deferredInstallPrompt: null,
  isXLargeFont: localStorage.getItem(FONT_PREF_KEY) === '1',
  themeOverride: localStorage.getItem(THEME_MODE_KEY) || 'auto' // 'auto' | 'day' | 'night'
};

let workspace = null;

const collab = new CollabEngine(createInitialWorkspaceState, (incomingState, notice) => {
  workspace = incomingState;
  clampSelectedDay();
  render();
  if (notice) showToast(notice);
});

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

// --- Utilities ---
const fmt = (n) => Number(n || 0).toLocaleString('zh-TW');
const toTwd = (amt) => Math.round((Number(amt) || 0) * getActiveTrip().exchangeRate);
const esc = (str) => String(str ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

// Compute Destination Local Time, auto-apply Country x Day/Night theme, and update header pill
function getDestinationTimezone() {
  const trip = getActiveTrip();
  const profile = getActiveProfile();
  const day = trip.days[ui.selectedDayIdx];
  const primaryKey = day?.cities?.[0];
  const weatherTz = primaryKey ? ui.weatherByCity[`${profile.code}_${primaryKey}`]?.timezone : null;
  const customTz = primaryKey ? workspace.customCities?.[primaryKey]?.timezone : null;
  return weatherTz || customTz || profile.timezone || 'Asia/Tokyo';
}

function applyDynamicTheme() {
  const profile = getActiveProfile();
  const tz = getDestinationTimezone();
  let localHour = new Date().getHours();
  try {
    const hStr = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour: 'numeric',
      hour12: false
    }).format(new Date());
    const parsed = parseInt(hStr, 10);
    if (!Number.isNaN(parsed)) localHour = parsed % 24;
  } catch (_) {}

  const autoNight = localHour < 6 || localHour >= 18;
  const isNight = ui.themeOverride === 'night' ? true : ui.themeOverride === 'day' ? false : autoNight;
  const pal = getThemePalette(profile.code, isNight);

  const rootStyle = document.documentElement.style;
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

  const meta = document.getElementById('themeColorMeta');
  if (meta) meta.setAttribute('content', pal.bg);

  return { pal, isNight, tz };
}

function updateHeaderClock() {
  const { isNight, tz } = applyDynamicTheme();
  const el = document.getElementById('headerTimeStrip');
  if (!el) return;

  try {
    const now = new Date();
    const fmtTime = (zone) => new Intl.DateTimeFormat('zh-TW', {
      timeZone: zone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(now);
    const localStr = fmtTime(tz);
    const twStr = fmtTime('Asia/Taipei');
    const icon = isNight ? '🌙' : '☀️';
    const modeTag = ui.themeOverride === 'auto' ? '' : '·手動';
    el.textContent = localStr === twStr
      ? `${icon} ${localStr}${modeTag}`
      : `${icon} 當地 ${localStr}｜台 ${twStr}${modeTag}`;
  } catch (_) {
    el.textContent = isNight ? '🌙 夜間' : '☀️ 日間';
  }
}

function applyFontPreference() {
  document.documentElement.classList.toggle('font-xlarge', ui.isXLargeFont);
  const btn = document.getElementById('fontSizeToggleBtn');
  if (btn) {
    btn.innerHTML = ui.isXLargeFont ? '🔎 放大文字 ✓' : '🔍 放大文字';
    btn.setAttribute('aria-pressed', ui.isXLargeFont ? 'true' : 'false');
    btn.className = `flex items-center justify-center gap-1.5 py-2 px-3 rounded-full border text-sm font-bold shadow-sm active:scale-[0.98] transition ${
      ui.isXLargeFont
        ? 'bg-[var(--t-tint)] border-[var(--t-primary)] text-[var(--t-tint-text)]'
        : 'bg-[var(--t-card)] border-[var(--t-sep)] text-[var(--t-ink)]'
    }`;
  }
}

function persist() {
  const ok = collab.broadcastAndPersist(workspace);
  render();
  if (!ok) {
    showToast('⚠️ 瀏覽器儲存空間已滿，建議刪除部分舊照片');
  }
}

// Client-side image compression so photos stay crisp while fitting easily in offline PWA storage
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
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function openPhotoLightbox(photoDataUrl, caption) {
  const modal = document.getElementById('modalOverlay');
  const box = document.getElementById('modalContent');
  box.innerHTML = `
    <div class="ios-sheet-handle"></div>
    <div class="flex items-center justify-between gap-2">
      <h2 class="text-base font-extrabold text-[var(--t-ink)] truncate">🖼️ ${esc(caption || '檢視照片')}</h2>
      <button id="closeModalBtn" class="shrink-0 text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">關閉</button>
    </div>
    <div class="ios-card p-2 overflow-hidden">
      <img src="${photoDataUrl}" alt="${esc(caption)}" class="w-full max-h-[65dvh] object-contain rounded-xl bg-[var(--t-bg)]" />
    </div>
  `;
  modal.classList.remove('hidden');
  document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
  modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(window._tnToast);
  window._tnToast = setTimeout(() => el.classList.add('hidden'), 2800);
}

function resolveLocalKeyword(input) {
  const trimmed = (input || '').trim();
  if (!trimmed) return { display: '', local: '' };
  const profile = getActiveProfile();
  const hit = (profile.quickKeywords || []).find(
    (k) => trimmed.toLowerCase().includes(k.zh.toLowerCase()) || k.zh.toLowerCase().includes(trimmed.toLowerCase())
  );
  return {
    display: trimmed,
    local: hit ? hit.local : trimmed,
    matchedPreset: hit || null
  };
}

function extractPlaceNameFromGoogleMapsUrl(url) {
  try {
    const match = url.match(/\/maps\/place\/([^/@?]+)/);
    if (match && match[1]) return decodeURIComponent(match[1].replace(/\+/g, ' '));
    const u = new URL(url);
    const q = u.searchParams.get('q') || u.searchParams.get('query');
    if (q) return q;
  } catch (_) {}
  return '';
}

function buildSpotNavUrl(item, primaryCityName) {
  const profile = getActiveProfile();
  if (item.mapsUrl && /^https?:\/\//i.test(item.mapsUrl)) {
    const extracted = extractPlaceNameFromGoogleMapsUrl(item.mapsUrl);
    if (extracted) {
      return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(extracted)}&travelmode=transit`;
    }
    return item.mapsUrl;
  }
  const dest = `${item.title} ${primaryCityName} ${profile.mapQuery}`.trim();
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}&travelmode=transit`;
}

function buildSpotViewUrl(item, primaryCityName) {
  const profile = getActiveProfile();
  if (item.mapsUrl && /^https?:\/\//i.test(item.mapsUrl)) return item.mapsUrl;
  const q = `${item.title} ${primaryCityName} ${profile.mapQuery}`.trim();
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

function buildDayGoogleMapsRouteUrl(day) {
  const profile = getActiveProfile();
  const firstCityKey = day.cities?.[0] || Object.keys(profile.cities)[0] || 'tokyo';
  const primaryCity = getCityInfo(firstCityKey);
  const suffix = `${primaryCity.query} ${profile.mapQuery}`.trim();
  const places = day.items.map((i) => `${i.title} ${suffix}`.trim());
  if (places.length === 0) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(suffix || primaryCity.name)}`;
  }
  if (places.length === 1) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(places[0])}&travelmode=transit`;
  }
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
  const keys = (day.cities && day.cities.length > 0 ? day.cities : [fallbackCity]);
  const missingKeys = keys.filter((k) => !ui.weatherByCity[`${profile.code}_${k}`]);
  if (missingKeys.length === 0) {
    updateHeaderClock();
    return;
  }

  await Promise.all(
    missingKeys.map(async (key) => {
      ui.weatherByCity[`${profile.code}_${key}`] = await fetchCityWeather(key, workspace.customCities, profile.code);
    })
  );
  updateHeaderClock();
  if (ui.activeTab === 'itinerary') render();
}

// --- Renderers (Kyoto Washi iOS HIG + Multi-Country) ---
function renderItinerary() {
  const trip = getActiveTrip();
  const profile = getActiveProfile();
  const day = trip.days[ui.selectedDayIdx];
  const fallbackCity = Object.keys(profile.cities)[0] || 'tokyo';
  const dayCityKeys = day.cities && day.cities.length > 0 ? day.cities : [fallbackCity];
  const primaryCity = getCityInfo(dayCityKeys[0]);
  const routeUrl = buildDayGoogleMapsRouteUrl(day);
  const googleMapsSearchInCity = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${primaryCity.name} 景點 餐廳`)}`;

  return `
    <!-- Step 1: Day Picker -->
    <section class="space-y-2">
      <div class="flex items-center justify-between px-1">
        <span class="text-sm font-bold text-[var(--t-muted)]">📅 選擇旅遊日期（共 ${trip.days.length} 天）</span>
        <button data-action="open-trip-manager" class="text-sm font-bold text-[var(--t-primary)]">修改區間 ✎</button>
      </div>
      <div class="flex gap-2 overflow-x-auto hide-scrollbar pb-1">
        ${trip.days.map((d, idx) => `
          <button data-action="select-day" data-idx="${idx}" class="shrink-0 px-3.5 py-2.5 rounded-2xl text-sm font-bold transition ${
            idx === ui.selectedDayIdx
              ? 'bg-[var(--t-primary)] text-white shadow-sm'
              : 'bg-[var(--t-card)] text-[var(--t-ink)] border border-[var(--t-sep)]'
          }">
            <div>第 ${d.dayNumber} 天</div>
            <div class="text-xs mt-0.5 ${idx === ui.selectedDayIdx ? 'text-white/85' : 'text-[var(--t-muted)]'}">${d.date}(${d.weekday})</div>
          </button>
        `).join('')}
      </div>
    </section>

    <!-- Multi-City Selector Card -->
    <section class="ios-card p-4 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <div class="text-base font-extrabold text-[var(--t-ink)]">🏙️ 當日停留城市（可多選）</div>
        <button data-action="open-city-picker" class="px-3 py-1.5 rounded-full bg-[var(--t-tint)] text-[var(--t-tint-text)] text-sm font-bold">
          ＋ 新增／調整
        </button>
      </div>

      <div class="flex flex-wrap gap-2">
        ${dayCityKeys.map((ck) => {
          const info = getCityInfo(ck);
          return `
            <span class="inline-flex items-center gap-1.5 pl-3.5 pr-2 py-1.5 rounded-full bg-[var(--t-bg)] border border-[var(--t-sep)] text-sm font-bold text-[var(--t-ink)]">
              <span>📍 ${esc(info.name)}</span>
              ${dayCityKeys.length > 1 ? `<button data-action="remove-day-city" data-city="${esc(ck)}" class="w-6 h-6 rounded-full bg-[var(--t-sep)] text-[var(--t-muted)] text-xs font-bold flex items-center justify-center">✕</button>` : ''}
            </span>`;
        }).join('')}
      </div>

      <a href="${routeUrl}" target="_blank" rel="noopener" class="flex items-center justify-center gap-2 w-full py-3 px-4 rounded-2xl kyoto-btn-primary text-base font-bold shadow-sm transition">
        🗺️ 用 Google 地圖看今日完整路線 ↗
      </a>
    </section>

    <!-- Country Practical Tips Strip (Voltage, Tipping, Local Advice) -->
    <details class="ios-card px-4 py-3 text-sm">
      <summary class="font-extrabold text-[var(--t-tint-text)] cursor-pointer list-none flex items-center justify-between">
        <span>${profile.flag} ${esc(profile.name)}旅遊須知（電壓／小費／提醒）</span>
        <span class="text-xs text-[var(--t-muted)]">展開 ⌄</span>
      </summary>
      <div class="mt-2.5 pt-2.5 border-t border-[var(--t-sep)] space-y-1.5 text-xs text-[var(--t-ink)] leading-relaxed">
        <div><strong>🔌 插座電壓：</strong>${esc(profile.travelTips.voltage)}</div>
        <div><strong>💵 小費文化：</strong>${esc(profile.travelTips.tipping)}</div>
        <div><strong>💡 在地提醒：</strong>${esc(profile.travelTips.localTip)}</div>
      </div>
    </details>

    <!-- Multi-City Live Weather & Outfit Cards -->
    <section class="space-y-2.5">
      ${dayCityKeys.map((ck) => {
        const info = getCityInfo(ck);
        const w = ui.weatherByCity[`${profile.code}_${ck}`];
        if (!w) {
          return `<div class="ios-card p-4 text-sm font-semibold text-[var(--t-muted)]">⏳ 正在取得「${esc(info.name)}」即時天氣...</div>`;
        }
        return `
          <div class="ios-card p-4 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-3">
                <span class="text-4xl leading-none">${w.icon}</span>
                <div>
                  <div class="text-base font-extrabold text-[var(--t-ink)]">${esc(info.name)}天氣・${esc(w.condition)}</div>
                  <div class="text-sm font-semibold text-[var(--t-muted)]">氣溫 ${w.temp}（${w.range}）｜體感 ${w.feelsLike}</div>
                </div>
              </div>
              <span class="shrink-0 text-xs px-2.5 py-1 rounded-full font-bold ${
                w.rainProb >= 40 ? 'bg-[var(--t-danger-bg)] text-[var(--t-danger)]' : 'bg-[var(--t-tint)] text-[var(--t-tint-text)]'
              }">
                ${w.rainProb >= 40 ? `☔ ${w.rainProb}% 帶傘` : `☀️ ${w.rainProb}%`}
              </span>
            </div>
            <div class="text-sm text-[var(--t-accent-text)] bg-[var(--t-accent-bg)] p-3 rounded-xl leading-relaxed">
              <strong class="text-[var(--t-accent-text)]">🧥 穿衣提醒：</strong>${esc(w.advice)}
            </div>
          </div>`;
      }).join('')}
    </section>

    <!-- Itinerary Header & Two Big Add Buttons (Spot vs Flight) -->
    <div class="pt-1 space-y-2.5">
      <div class="flex items-center justify-between gap-2 px-1 flex-wrap">
        <h2 class="text-base font-extrabold text-[var(--t-ink)]">📍 ${day.date} 行程（${day.items.filter((i) => i.done).length}/${day.items.length} 完成）</h2>
        <div class="flex items-center gap-1.5">
          ${day.items.length > 1 ? `<button type="button" data-action="sort-day-time" class="text-xs font-bold px-2.5 py-1 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-ink)]">↕ 依時間排序</button>` : ''}
          <button type="button" data-action="copy-text-itinerary" class="text-xs font-bold px-2.5 py-1 rounded-full bg-[var(--t-tint)] text-[var(--t-tint-text)]">📋 複製貼 LINE</button>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-2">
        <button data-action="toggle-add-spot" class="py-3.5 px-3 rounded-2xl text-sm font-extrabold transition shadow-sm ${
          ui.showAddSpot ? 'bg-[var(--t-tint)] text-[var(--t-tint-text)] border border-[var(--t-primary)]/40' : 'kyoto-btn-primary'
        }">
          ${ui.showAddSpot ? '✕ 收起表單' : '➕ 新增景點／餐廳'}
        </button>
        <button data-action="toggle-add-flight" class="py-3.5 px-3 rounded-2xl text-sm font-extrabold transition shadow-sm ${
          ui.showAddFlight ? 'bg-[var(--t-tint)] text-[var(--t-tint-text)] border border-[var(--t-deep)]' : 'kyoto-btn-deep'
        }">
          ${ui.showAddFlight ? '✕ 收起表單' : '✈️ 新增機場航班'}
        </button>
      </div>
    </div>

    ${ui.showAddFlight ? `
      <form id="addFlightForm" class="ios-card p-4 space-y-3 border-2 border-[var(--t-deep)]">
        <div class="text-base font-extrabold text-[var(--t-tint-text)]">✈️ 新增航班資訊到第 ${day.dayNumber} 天</div>

        <div class="grid grid-cols-2 gap-2.5">
          <div class="space-y-1">
            <label class="block text-sm font-bold text-[var(--t-ink)]">班機號碼（必填）</label>
            <input name="flightNo" type="text" placeholder="例：BR198 / CI160" required class="w-full px-3 py-2.5 ios-input font-mono font-bold uppercase" />
          </div>
          <div class="space-y-1">
            <label class="block text-sm font-bold text-[var(--t-ink)]">航空公司</label>
            <input name="airline" type="text" placeholder="例：長榮航空" class="w-full px-3 py-2.5 ios-input font-semibold" />
          </div>
        </div>

        <div class="p-3 rounded-2xl bg-[var(--t-bg)] space-y-2.5">
          <div class="text-xs font-extrabold text-[var(--t-muted)]">🛫 出發機場資訊</div>
          <div class="grid grid-cols-2 gap-2">
            <input name="depAirport" type="text" value="TPE 桃園機場" placeholder="出發機場" required class="px-3 py-2 rounded-xl bg-[var(--t-card)] border border-[var(--t-sep)] text-sm font-bold text-[var(--t-ink)]" />
            <input name="depTerminal" type="text" value="第 2 航廈" placeholder="出發航廈" class="px-3 py-2 rounded-xl bg-[var(--t-card)] border border-[var(--t-sep)] text-sm font-semibold text-[var(--t-ink)]" />
          </div>
          <div class="flex items-center gap-2">
            <label class="text-sm font-bold text-[var(--t-muted)] shrink-0">起飛時間：</label>
            <input name="depTime" type="text" value="08:50" required class="flex-1 px-3 py-2 rounded-xl bg-[var(--t-card)] border border-[var(--t-sep)] font-mono font-bold text-sm text-[var(--t-ink)]" />
          </div>
        </div>

        <div class="p-3 rounded-2xl bg-[var(--t-bg)] space-y-2.5">
          <div class="text-xs font-extrabold text-[var(--t-muted)]">🛬 抵達機場資訊</div>
          <div class="grid grid-cols-2 gap-2">
            <input name="arrAirport" type="text" value="${esc(profile.defaultArrAirport)}" placeholder="抵達機場" required class="px-3 py-2 rounded-xl bg-[var(--t-card)] border border-[var(--t-sep)] text-sm font-bold text-[var(--t-ink)]" />
            <input name="arrTerminal" type="text" value="第 1 航廈" placeholder="抵達航廈" class="px-3 py-2 rounded-xl bg-[var(--t-card)] border border-[var(--t-sep)] text-sm font-semibold text-[var(--t-ink)]" />
          </div>
          <div class="flex items-center gap-2">
            <label class="text-sm font-bold text-[var(--t-muted)] shrink-0">抵達時間：</label>
            <input name="arrTime" type="text" value="13:15" required class="flex-1 px-3 py-2 rounded-xl bg-[var(--t-card)] border border-[var(--t-sep)] font-mono font-bold text-sm text-[var(--t-ink)]" />
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2.5">
          <div class="space-y-1">
            <label class="block text-sm font-bold text-[var(--t-ink)]">訂位代號（選填）</label>
            <input name="bookingRef" type="text" placeholder="例：ABC123" class="w-full px-3 py-2.5 ios-input font-mono font-bold uppercase" />
          </div>
          <div class="space-y-1">
            <label class="block text-sm font-bold text-[var(--t-ink)]">飛行時間／備註</label>
            <input name="note" type="text" placeholder="例：提早 2.5 小時報到" class="w-full px-3 py-2.5 ios-input" />
          </div>
        </div>

        <button type="submit" class="w-full py-3.5 rounded-2xl kyoto-btn-deep text-base font-extrabold shadow-sm">
          ✅ 加入航班至第 ${day.dayNumber} 天行程
        </button>
      </form>
    ` : ''}

    ${ui.showAddSpot ? `
      <form id="addSpotForm" class="ios-card p-4 space-y-3 border-2 border-[var(--t-primary)]/40">
        <div class="text-base font-extrabold text-[var(--t-ink)]">➕ 新增地點到第 ${day.dayNumber} 天</div>

        <div class="p-3 rounded-2xl bg-[var(--t-tint)] space-y-2">
          <div class="text-sm font-bold text-[var(--t-tint-text)]">💡 導入 Google 地圖步驟：</div>
          <p class="text-xs text-[var(--t-ink)] leading-relaxed">
            點下方開啟 Google 地圖找好地點 → 按「分享 → 複製連結」→ 貼到下方連結欄，會自動帶入名稱並支援一鍵導航！
          </p>
          <a href="${googleMapsSearchInCity}" target="_blank" rel="noopener" class="flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-xl kyoto-btn-primary text-sm font-bold">
            🗺️ 開啟 Google 地圖找「${esc(primaryCity.name)}」地點 ↗
          </a>
        </div>

        <div class="space-y-1">
          <label class="block text-sm font-bold text-[var(--t-ink)]">🔗 Google 地圖分享連結（選填）</label>
          <input id="spotMapsUrlInput" name="mapsUrl" type="url" placeholder="貼上 Google 地圖連結" class="w-full px-3.5 py-2.5 ios-input" />
        </div>

        <div class="space-y-1">
          <label class="block text-sm font-bold text-[var(--t-ink)]">🏷️ 地點名稱（必填）</label>
          <input id="spotTitleInput" name="title" type="text" placeholder="輸入景點、餐廳或商店街名稱" required class="w-full px-3.5 py-2.5 ios-input font-semibold" />
        </div>

        <div class="grid grid-cols-2 gap-2.5">
          <div class="space-y-1">
            <label class="block text-sm font-bold text-[var(--t-ink)]">⏰ 預計時間</label>
            <input name="time" type="text" value="15:00" required class="w-full px-3.5 py-2.5 ios-input font-mono font-bold" />
          </div>
          <div class="space-y-1">
            <label class="block text-sm font-bold text-[var(--t-ink)]">📂 類別</label>
            <select name="category" class="w-full px-3 py-2.5 ios-input font-bold">
              <option>景點</option><option>美食</option><option>購物</option><option>交通</option><option>住宿</option>
            </select>
          </div>
        </div>

        <div class="space-y-1">
          <label class="block text-sm font-bold text-[var(--t-ink)]">🚆 交通方式</label>
          <input name="transport" type="text" value="大眾運輸或步行" class="w-full px-3.5 py-2.5 ios-input" />
        </div>

        <div class="space-y-1">
          <label class="block text-sm font-bold text-[var(--t-ink)]">📝 提醒備註（選填）</label>
          <input name="note" type="text" placeholder="預約編號、必吃必買提醒" class="w-full px-3.5 py-2.5 ios-input" />
        </div>

        <div class="space-y-2">
          <label class="block text-sm font-bold text-[var(--t-ink)]">📷 景點照片／票券截圖（選填）</label>
          <label class="flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-xl bg-[var(--t-bg)] border border-dashed border-[var(--t-primary)]/50 text-sm font-bold text-[var(--t-tint-text)] cursor-pointer">
            📷 拍照或從相簿選擇照片
            <input id="newSpotPhotoInput" type="file" accept="image/*" multiple class="hidden" />
          </label>
          ${ui.pendingSpotPhotos.length > 0 ? `
            <div class="flex gap-2 overflow-x-auto hide-scrollbar pt-1">
              ${ui.pendingSpotPhotos.map((src, pIdx) => `
                <div class="relative shrink-0">
                  <img src="${src}" class="w-20 h-20 rounded-xl object-cover border border-[var(--t-sep)]" />
                  <button type="button" data-action="remove-pending-photo" data-pidx="${pIdx}" class="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-[var(--t-danger)] text-white text-xs font-bold shadow">✕</button>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>

        <button type="submit" class="w-full py-3.5 rounded-2xl kyoto-btn-primary text-base font-extrabold shadow-sm">
          ✅ 確認加入行程
        </button>
      </form>
    ` : ''}

    <!-- Itinerary Cards -->
    <div class="space-y-3">
      ${day.items.length === 0 ? `
        <div class="ios-card p-6 text-center text-sm font-semibold text-[var(--t-muted)]">
          這一天還沒有安排景點，請點上方「➕ 新增景點／餐廳」或「✈️ 新增機場航班」加入！
        </div>
      ` : day.items.map((item, idx) => {
        if (item.category === '航班' || item.flight) {
          const fl = item.flight || {};
          const flightNo = fl.flightNo || item.title;
          const statusUrl = `https://www.google.com/search?q=${encodeURIComponent(flightNo + ' 航班動態')}`;
          const airportNavUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${fl.depAirport || ''} ${fl.depTerminal || ''}`)}&travelmode=transit`;
          return `
            <article class="ios-card overflow-hidden border border-[var(--t-sep)] ${item.done ? 'opacity-65' : ''}">
              <div class="bg-[var(--t-deep)] text-white px-4 py-2.5 flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 font-extrabold text-sm">
                  <span>✈️</span>
                  <span class="font-mono text-base">${esc(fl.flightNo || '航班')}</span>
                  <span>${esc(fl.airline || '')}</span>
                </div>
                <div class="flex items-center gap-1.5">
                  ${fl.bookingRef ? `<span class="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-white/20">代號 ${esc(fl.bookingRef)}</span>` : ''}
                  <button type="button" data-action="toggle-spot-done" data-id="${item.id}" class="text-xs font-bold px-2.5 py-0.5 rounded-full ${item.done ? 'bg-white text-[#1A1A18]' : 'bg-white/20 text-white'}">${item.done ? '✓ 已搭機' : '☐ 標記完成'}</button>
                </div>
              </div>

              <div class="p-4 space-y-3">
                <div class="grid grid-cols-3 items-center gap-2 bg-[var(--t-bg)] p-3.5 rounded-2xl text-center">
                  <div>
                    <div class="text-xl font-extrabold font-mono text-[var(--t-ink)]">${esc(fl.depTime || item.time)}</div>
                    <div class="text-sm font-extrabold text-[var(--t-ink)] mt-0.5">${esc(fl.depAirport || '出發機場')}</div>
                    ${fl.depTerminal ? `<div class="text-xs font-bold text-[var(--t-tint-text)] mt-0.5">${esc(fl.depTerminal)}</div>` : ''}
                  </div>
                  <div class="flex flex-col items-center">
                    <span class="text-2xl">✈️</span>
                    <span class="text-[11px] font-bold text-[var(--t-muted)] mt-0.5">${esc(item.transport || '直飛')}</span>
                  </div>
                  <div>
                    <div class="text-xl font-extrabold font-mono text-[var(--t-ink)]">${esc(fl.arrTime || '--:--')}</div>
                    <div class="text-sm font-extrabold text-[var(--t-ink)] mt-0.5">${esc(fl.arrAirport || '抵達機場')}</div>
                    ${fl.arrTerminal ? `<div class="text-xs font-bold text-[var(--t-tint-text)] mt-0.5">${esc(fl.arrTerminal)}</div>` : ''}
                  </div>
                </div>

                ${item.note ? `<div class="text-sm text-[var(--t-accent-text)] bg-[var(--t-accent-bg)] px-3 py-2 rounded-xl">📝 提醒：${esc(item.note)}</div>` : ''}

                <div class="space-y-2">
                  ${Array.isArray(item.photos) && item.photos.length > 0 ? `
                    <div class="flex gap-2.5 overflow-x-auto hide-scrollbar py-1">
                      ${item.photos.map((src, pIdx) => `
                        <div class="relative shrink-0">
                          <button type="button" data-action="view-spot-photo" data-id="${item.id}" data-pidx="${pIdx}" class="block rounded-2xl overflow-hidden border border-[var(--t-sep)] shadow-sm">
                            <img src="${src}" alt="電子機票" class="w-24 h-24 object-cover" />
                          </button>
                          <button type="button" data-action="delete-spot-photo" data-id="${item.id}" data-pidx="${pIdx}" class="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-black/80 text-white text-xs font-bold shadow">✕</button>
                        </div>
                      `).join('')}
                    </div>
                  ` : ''}
                  <label class="flex items-center justify-center gap-1.5 w-full py-2.5 px-3 rounded-xl bg-[var(--t-bg)] hover:opacity-90 text-[var(--t-ink)] text-sm font-bold cursor-pointer transition">
                    📷 附加電子機票／登機證截圖
                    <input type="file" accept="image/*" multiple data-action="upload-spot-photo" data-id="${item.id}" class="hidden" />
                  </label>
                </div>

                <div class="grid grid-cols-2 gap-2">
                  <a href="${statusUrl}" target="_blank" rel="noopener" class="py-3 px-3 rounded-2xl kyoto-btn-deep text-sm font-extrabold text-center">🔍 查航班動態 ↗</a>
                  <a href="${airportNavUrl}" target="_blank" rel="noopener" class="py-3 px-3 rounded-2xl kyoto-btn-primary text-sm font-extrabold text-center">🧭 導航去機場</a>
                </div>

                <div class="grid grid-cols-4 gap-1.5 pt-2.5 border-t border-[var(--t-sep)]">
                  <button data-action="edit-item" data-type="flight" data-id="${item.id}" class="py-2 rounded-xl bg-[var(--t-tint)] text-xs font-bold text-[var(--t-tint-text)]">✎ 編輯</button>
                  <button data-action="move-spot" data-idx="${idx}" data-dir="-1" class="py-2 rounded-xl bg-[var(--t-bg)] text-xs font-bold text-[var(--t-muted)]">▲ 上移</button>
                  <button data-action="move-spot" data-idx="${idx}" data-dir="1" class="py-2 rounded-xl bg-[var(--t-bg)] text-xs font-bold text-[var(--t-muted)]">▼ 下移</button>
                  <button data-action="delete-spot" data-id="${item.id}" class="py-2 rounded-xl bg-[var(--t-danger-bg)] text-xs font-bold text-[var(--t-danger)]">🗑 刪除</button>
                </div>
              </div>
            </article>`;
        }

        const navUrl = buildSpotNavUrl(item, primaryCity.name);
        const viewUrl = buildSpotViewUrl(item, primaryCity.name);
        const extraNav = profile.extraNavEngine
          ? `<a href="${profile.extraNavEngine.buildUrl(`${item.title} ${primaryCity.name}`)}" target="_blank" rel="noopener" class="flex items-center justify-center py-2.5 px-3 rounded-2xl bg-[var(--t-tint)] text-[var(--t-tint-text)] text-sm font-extrabold">🗺️ 用 ${esc(profile.extraNavEngine.name)} 找路 ↗</a>`
          : '';

        return `
          <article class="ios-card p-4 space-y-3 ${item.done ? 'opacity-65' : ''}">
            <div class="space-y-1">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="font-mono text-sm font-extrabold px-2.5 py-0.5 rounded-full bg-[var(--t-tint)] text-[var(--t-tint-text)]">${esc(item.time)}</span>
                  <span class="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[var(--t-bg)] text-[var(--t-muted)]">${esc(item.category)}</span>
                  ${item.mapsUrl ? `<span class="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[var(--t-accent-bg)] text-[var(--t-accent-text)]">已綁定地圖</span>` : ''}
                </div>
                <button type="button" data-action="toggle-spot-done" data-id="${item.id}" class="shrink-0 text-xs font-extrabold px-2.5 py-1 rounded-full border transition ${
                  item.done ? 'bg-[var(--t-primary)] text-white border-[var(--t-primary)]' : 'bg-[var(--t-bg)] text-[var(--t-muted)] border-[var(--t-sep)]'
                }">${item.done ? '✅ 已去過' : '☐ 未造訪'}</button>
              </div>
              <h3 class="text-lg font-extrabold text-[var(--t-ink)] leading-snug pt-0.5 ${item.done ? 'line-through' : ''}">${esc(item.title)}</h3>
            </div>

            <div class="text-sm font-semibold text-[var(--t-muted)]">🚆 交通：${esc(item.transport || '步行前往')}</div>
            ${item.note ? `<div class="text-sm text-[var(--t-accent-text)] bg-[var(--t-accent-bg)] px-3 py-2 rounded-xl">📝 備註：${esc(item.note)}</div>` : ''}

            <div class="space-y-2">
              ${Array.isArray(item.photos) && item.photos.length > 0 ? `
                <div class="flex gap-2.5 overflow-x-auto hide-scrollbar py-1">
                  ${item.photos.map((src, pIdx) => `
                    <div class="relative shrink-0">
                      <button type="button" data-action="view-spot-photo" data-id="${item.id}" data-pidx="${pIdx}" class="block rounded-2xl overflow-hidden border border-[var(--t-sep)] shadow-sm">
                        <img src="${src}" alt="${esc(item.title)}" class="w-24 h-24 object-cover" />
                      </button>
                      <button type="button" data-action="delete-spot-photo" data-id="${item.id}" data-pidx="${pIdx}" class="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-black/80 text-white text-xs font-bold shadow" title="刪除照片">✕</button>
                    </div>
                  `).join('')}
                </div>
                <div class="text-xs text-[var(--t-muted)]">👆 點選照片可放大檢視（適合看車票、飯店外觀）</div>
              ` : ''}
              <label class="flex items-center justify-center gap-1.5 w-full py-2.5 px-3 rounded-xl bg-[var(--t-bg)] hover:opacity-90 text-[var(--t-ink)] text-sm font-bold cursor-pointer transition">
                📷 新增照片到這個景點
                <input type="file" accept="image/*" multiple data-action="upload-spot-photo" data-id="${item.id}" class="hidden" />
              </label>
            </div>

            <div class="grid grid-cols-3 gap-2 pt-1">
              <a href="${navUrl}" target="_blank" rel="noopener" class="col-span-2 flex items-center justify-center gap-1.5 py-3 px-3 rounded-2xl kyoto-btn-primary text-sm font-extrabold">
                🧭 Google 地圖導航
              </a>
              <a href="${viewUrl}" target="_blank" rel="noopener" class="flex items-center justify-center py-3 px-2 rounded-2xl bg-[var(--t-bg)] text-[var(--t-ink)] text-sm font-bold">
                📍 看位置
              </a>
            </div>
            ${extraNav}

            <div class="grid grid-cols-4 gap-1.5 pt-2.5 border-t border-[var(--t-sep)]">
              <button data-action="edit-item" data-type="spot" data-id="${item.id}" class="py-2 rounded-xl bg-[var(--t-tint)] text-xs font-bold text-[var(--t-tint-text)]">✎ 編輯</button>
              <button data-action="move-spot" data-idx="${idx}" data-dir="-1" class="py-2 rounded-xl bg-[var(--t-bg)] text-xs font-bold text-[var(--t-muted)]">▲ 上移</button>
              <button data-action="move-spot" data-idx="${idx}" data-dir="1" class="py-2 rounded-xl bg-[var(--t-bg)] text-xs font-bold text-[var(--t-muted)]">▼ 下移</button>
              <button data-action="delete-spot" data-id="${item.id}" class="py-2 rounded-xl bg-[var(--t-danger-bg)] text-xs font-bold text-[var(--t-danger)]">🗑 刪除</button>
            </div>
          </article>`;
      }).join('')}
    </div>
  `;
}

function renderShopping() {
  const trip = getActiveTrip();
  const profile = getActiveProfile();
  const cur = getCurrency();
  const resolved = resolveLocalKeyword(ui.priceKeyword);
  const taxFreeThreshold = profile.taxFreeThreshold || 0;
  const taxFreePending = trip.shoppingList
    .filter((i) => i.taxFree && !i.bought)
    .reduce((sum, i) => sum + (Number(i.targetPriceJpy) || 0), 0);
  const taxFreePct = taxFreeThreshold > 0 ? Math.min(100, Math.round((taxFreePending / taxFreeThreshold) * 100)) : 0;

  return `
    <section class="ios-card p-4 space-y-3">
      <div>
        <h2 class="text-base font-extrabold text-[var(--t-ink)]">🔍 ${esc(profile.name)}商品售價搜尋（比價轉導）</h2>
        <p class="text-sm text-[var(--t-muted)] mt-0.5">輸入商品名稱，直接前往當地比價網站確認售價</p>
      </div>

      <div class="flex gap-2">
        <input id="priceKeywordInput" type="text" value="${esc(ui.priceKeyword)}" placeholder="輸入商品名稱" class="flex-1 px-3.5 py-2.5 ios-input font-semibold" />
        ${ui.priceKeyword ? `<button data-action="clear-keyword" class="px-3.5 rounded-2xl bg-[var(--t-bg)] text-[var(--t-muted)] text-sm font-bold">清除</button>` : ''}
      </div>

      <div class="space-y-1.5">
        <div class="text-xs font-bold text-[var(--t-muted)]">👉 ${esc(profile.name)}熱門必買快速點選：</div>
        <div class="flex flex-wrap gap-2">
          ${(profile.quickKeywords || []).slice(0, 6).map((k) => {
            const isPicked = ui.priceKeyword.trim() === k.zh;
            return `
            <button data-action="pick-keyword" data-kw="${esc(k.zh)}" class="text-sm px-3 py-1.5 rounded-full font-bold transition ${
              isPicked ? 'bg-[var(--t-accent-bg)] text-[var(--t-accent-text)] border border-[var(--t-accent-border)]' : 'bg-[var(--t-bg)] hover:opacity-90 text-[var(--t-ink)]'
            }">
              ${esc(k.zh)}
            </button>`;
          }).join('')}
        </div>
      </div>

      ${resolved.display ? `
        <div class="p-3.5 rounded-2xl bg-[var(--t-bg)] space-y-2.5">
          <div class="text-sm">
            <span class="text-[var(--t-muted)] font-semibold">搜尋關鍵字：</span>
            <span class="font-extrabold text-[var(--t-tint-text)]">${esc(resolved.local)}</span>
          </div>
          <button data-action="quick-add-from-search" class="w-full py-2.5 rounded-xl kyoto-btn-primary text-sm font-extrabold">
            ➕ 把「${esc(resolved.display)}」加入購買清單
          </button>

          <div class="space-y-2">
            ${profile.pricePlatforms.map((p) => `
              <a href="${p.buildUrl(resolved.local)}" target="_blank" rel="noopener" class="flex items-center justify-between p-3 rounded-2xl bg-[var(--t-card)] border border-[var(--t-sep)] transition">
                <div>
                  <div class="text-sm font-extrabold text-[var(--t-ink)]">${esc(p.name)}</div>
                  <div class="text-xs text-[var(--t-muted)] mt-0.5">${esc(p.desc)}</div>
                </div>
                <span class="shrink-0 ml-2 px-3 py-1.5 rounded-full bg-[var(--t-primary)] text-white text-xs font-extrabold">查價 ↗</span>
              </a>
            `).join('')}
          </div>
        </div>
      ` : ''}
    </section>

    <!-- Tax Free Meter (shown when country supports tourist tax refund) -->
    ${taxFreeThreshold > 0 ? `
      <section class="ios-card p-4 space-y-2">
        <div class="flex justify-between items-center text-sm font-bold">
          <span class="text-[var(--t-ink)]">🏷️ 免稅／退稅門檻試算（滿 ${cur.symbol}${fmt(taxFreeThreshold)}）</span>
          <span class="font-mono ${taxFreePending >= taxFreeThreshold ? 'text-[var(--t-tint-text)]' : 'text-[var(--t-muted)]'}">
            ${taxFreePending >= taxFreeThreshold ? `已達標 ${cur.symbol}${fmt(taxFreePending)}` : `差 ${cur.symbol}${fmt(taxFreeThreshold - taxFreePending)}`}
          </span>
        </div>
        <div class="h-3 rounded-full bg-[var(--t-bg)] overflow-hidden">
          <div class="h-full rounded-full ${taxFreePending >= taxFreeThreshold ? 'bg-[var(--t-primary)]' : 'bg-[var(--t-accent-text)]'}" style="width:${taxFreePct}%"></div>
        </div>
      </section>
    ` : ''}

    <div class="space-y-2.5">
      <div class="px-1 text-base font-extrabold text-[var(--t-ink)]">🛍️ 購買清單（共 ${trip.shoppingList.length} 項）</div>
      <button data-action="toggle-add-shopping" class="w-full py-3 rounded-2xl text-base font-extrabold transition ${
        ui.showAddShopping ? 'bg-[var(--t-tint)] text-[var(--t-tint-text)] border border-[var(--t-primary)]/40' : 'bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]'
      }">
        ${ui.showAddShopping ? '✕ 取消新增' : '➕ 手動新增要買的商品'}
      </button>
    </div>

    ${ui.showAddShopping ? `
      <form id="addShoppingForm" class="ios-card p-4 space-y-3">
        <div class="space-y-1">
          <label class="block text-sm font-bold text-[var(--t-ink)]">商品名稱（可註明幫誰買）</label>
          <input name="name" type="text" placeholder="輸入商品名稱" required class="w-full px-3.5 py-2.5 ios-input" />
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <div class="space-y-1">
            <label class="block text-sm font-bold text-[var(--t-ink)]">預估${esc(cur.name)} (${esc(cur.symbol)})</label>
            <input name="price" type="number" step="any" placeholder="100" required class="w-full px-3.5 py-2.5 ios-input font-mono" />
          </div>
          <div class="space-y-1">
            <label class="block text-sm font-bold text-[var(--t-ink)]">預計店家</label>
            <input name="store" type="text" placeholder="當地藥妝／超市" class="w-full px-3.5 py-2.5 ios-input" />
          </div>
        </div>
        <button type="submit" class="w-full py-3 rounded-2xl kyoto-btn-primary text-base font-extrabold">✅ 加入清單</button>
      </form>
    ` : ''}

    <div class="space-y-3">
      ${trip.shoppingList.length === 0 ? `<div class="ios-card p-6 text-center text-sm font-semibold text-[var(--t-muted)]">目前沒有待買商品，可透過上方搜尋或手動新增。</div>` : ''}
      ${trip.shoppingList.map((item) => {
        const kw = item.jpKeyword || resolveLocalKeyword(item.name).local;
        const p0 = profile.pricePlatforms[0];
        const p1 = profile.pricePlatforms[1] || profile.pricePlatforms[0];
        return `
          <div class="ios-card p-4 space-y-3">
            <label class="flex items-start gap-3 cursor-pointer">
              <input type="checkbox" data-action="toggle-bought" data-id="${item.id}" ${item.bought ? 'checked' : ''} class="mt-1 w-6 h-6 accent-[var(--t-primary)] shrink-0" />
              <div class="${item.bought ? 'line-through opacity-55' : ''} flex-1">
                <div class="text-base font-extrabold text-[var(--t-ink)]">${esc(item.name)}</div>
                <div class="text-sm font-semibold text-[var(--t-muted)] font-mono mt-0.5">
                  約 ${esc(cur.symbol)}${fmt(item.targetPriceJpy)}（台幣約 $${fmt(toTwd(item.targetPriceJpy))}）
                </div>
                <div class="text-xs text-[var(--t-muted)] mt-0.5">店家：${esc(item.store || '當地通路')} · 負責人：${esc(item.owner || '共同')}</div>
              </div>
            </label>

            <div class="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--t-sep)]">
              <a href="${p0.buildUrl(kw)}" target="_blank" rel="noopener" class="py-2 rounded-xl bg-[var(--t-tint)] text-[var(--t-tint-text)] text-xs font-bold text-center truncate px-2">🔍 ${esc(p0.name)} ↗</a>
              <a href="${p1.buildUrl(kw)}" target="_blank" rel="noopener" class="py-2 rounded-xl bg-[var(--t-accent-bg)] text-[var(--t-accent-text)] text-xs font-bold text-center truncate px-2">🔍 ${esc(p1.name)} ↗</a>
            </div>

            <div class="flex items-center justify-between gap-1.5">
              ${item.bought && !item.transferred ? `
                <button data-action="transfer-expense" data-id="${item.id}" class="flex-1 py-2.5 rounded-xl kyoto-btn-primary text-sm font-extrabold">💰 已買到！轉入記帳</button>
              ` : item.transferred ? `
                <span class="text-sm text-[var(--t-tint-text)] font-extrabold">✅ 已轉入記帳</span>
              ` : `<span class="text-xs text-[var(--t-muted)]">買到後請打勾左上方框</span>`}
              <button data-action="edit-item" data-type="shopping" data-id="${item.id}" class="px-2.5 py-2 rounded-xl bg-[var(--t-tint)] text-[var(--t-tint-text)] text-xs font-bold">✎ 編輯</button>
              <button data-action="delete-shopping" data-id="${item.id}" class="px-2.5 py-2 rounded-xl bg-[var(--t-danger-bg)] text-[var(--t-danger)] text-xs font-bold">🗑</button>
            </div>
          </div>`;
      }).join('')}
    </div>
  `;
}

function renderExpenses() {
  const trip = getActiveTrip();
  const profile = getActiveProfile();
  const cur = getCurrency();
  const totalAmt = trip.expenses.reduce((s, e) => s + (Number(e.amountJpy) || 0), 0);
  const budgetPct = Math.min(100, Math.round((totalAmt / (trip.budgetJpy || 1)) * 100));
  const { transfers } = calculateSplitSettlements(trip.expenses, trip.members);
  const defAmt = profile.defaultConvAmount || 100;
  const tfRate = profile.taxFreeRate || 0;
  const tfCalc = tfRate > 0 ? Math.round(defAmt / (1 + tfRate / 100)) : 0;

  return `
    <!-- Multi-Currency Converter Card -->
    <section class="ios-card p-4 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-base font-extrabold text-[var(--t-ink)]">💱 ${esc(cur.name)} ⇄ 台幣匯率計算</h2>
        <button data-action="refresh-rate" class="text-xs px-3 py-1.5 rounded-full bg-[var(--t-tint)] text-[var(--t-tint-text)] font-bold">
          ↻ 更新即時匯率
        </button>
      </div>

      <div class="flex items-center justify-between text-sm text-[var(--t-muted)] bg-[var(--t-bg)] px-3.5 py-2.5 rounded-2xl">
        <span class="font-bold text-[var(--t-ink)]">1 ${esc(cur.code)} = 台幣</span>
        <input id="rateInput" type="number" step="0.0001" value="${trip.exchangeRate}" class="w-24 px-2.5 py-1 rounded-xl bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-ink)] font-mono font-extrabold text-right" />
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-sm font-bold text-[var(--t-muted)] mb-1">${profile.flag} ${esc(cur.name)} (${esc(cur.symbol)})</label>
          <input id="convLocal" type="number" step="any" value="${defAmt}" class="w-full px-3.5 py-3 ios-input font-mono text-lg font-extrabold" />
        </div>
        <div>
          <label class="block text-sm font-bold text-[var(--t-tint-text)] mb-1">🇹🇼 台幣 ($)</label>
          <input id="convTwd" type="number" step="any" value="${toTwd(defAmt)}" class="w-full px-3.5 py-3 rounded-[14px] border-[1.5px] border-[var(--t-primary)]/30 bg-[var(--t-tint)] text-[var(--t-tint-text)] font-mono text-lg font-extrabold focus:outline-none focus:border-[var(--t-primary)]" />
        </div>
      </div>
      ${tfRate > 0 ? `
        <div id="taxFreeCalcText" class="text-sm font-bold text-[var(--t-accent-text)] font-mono bg-[var(--t-accent-bg)] px-3.5 py-2 rounded-xl">
          退稅約 ${tfRate}% 參考價：${esc(cur.symbol)}${fmt(tfCalc)} ≈ 台幣 $${fmt(toTwd(tfCalc))}
        </div>
      ` : `
        <div id="taxFreeCalcText" class="text-xs font-bold text-[var(--t-accent-text)] bg-[var(--t-accent-bg)] px-3.5 py-2 rounded-xl">
          💡 提醒：${esc(profile.travelTips.tipping)}
        </div>
      `}
    </section>

    <!-- Add Expense Form -->
    <form id="addExpenseForm" class="ios-card p-4 space-y-3">
      <div class="text-base font-extrabold text-[var(--t-ink)]">➕ 記一筆花費</div>
      <div class="space-y-1">
        <label class="block text-sm font-bold text-[var(--t-ink)]">花費項目</label>
        <input name="title" type="text" placeholder="例如：午餐、交通票、伴手禮" required class="w-full px-3.5 py-2.5 ios-input" />
      </div>
      <div class="grid grid-cols-2 gap-2.5">
        <div class="space-y-1">
          <label class="block text-sm font-bold text-[var(--t-ink)]">${esc(cur.name)}金額 (${esc(cur.symbol)})</label>
          <input name="amountJpy" type="number" step="any" placeholder="輸入金額" required class="w-full px-3.5 py-2.5 ios-input font-mono font-bold" />
        </div>
        <div class="space-y-1">
          <label class="block text-sm font-bold text-[var(--t-ink)]">分類</label>
          <select name="category" class="w-full px-3 py-2.5 ios-input font-bold">
            <option>美食</option><option>交通</option><option>購物</option><option>住宿</option><option>門票</option><option>伴手禮</option>
          </select>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-2.5">
        <div class="space-y-1">
          <label class="block text-sm font-bold text-[var(--t-ink)]">付款方式</label>
          <select name="payment" class="w-full px-3 py-2.5 ios-input font-bold">
            ${(profile.paymentOptions || ['現金', '信用卡']).map((pm) => `<option>${esc(pm)}</option>`).join('')}
          </select>
        </div>
        <div class="space-y-1">
          <label class="block text-sm font-bold text-[var(--t-ink)]">誰先付錢？</label>
          <select name="paidBy" class="w-full px-3 py-2.5 ios-input font-bold">
            ${trip.members.map((m) => `<option value="${esc(m)}" ${m === trip.currentUser ? 'selected' : ''}>${esc(m)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-2 text-sm font-bold text-[var(--t-ink)] pt-1">
        <span>一起分攤：</span>
        ${trip.members.map((m) => `
          <label class="flex items-center gap-1.5 cursor-pointer bg-[var(--t-bg)] px-3 py-1.5 rounded-full">
            <input type="checkbox" name="splitBetween" value="${esc(m)}" checked class="w-5 h-5 accent-[var(--t-primary)]" />
            <span>${esc(m)}</span>
          </label>
        `).join('')}
      </div>
      <button type="submit" class="w-full py-3.5 rounded-2xl kyoto-btn-primary text-base font-extrabold">✅ 儲存這筆花費</button>
    </form>

    <!-- Budget & Split Settlement -->
    <section class="ios-card p-4 space-y-3">
      <div class="space-y-1">
        <div class="text-sm font-bold text-[var(--t-muted)]">本趟累計總花費（預算 ${esc(cur.symbol)}${fmt(trip.budgetJpy)}）</div>
        <div class="text-xl font-extrabold font-mono text-[var(--t-ink)]">
          ${esc(cur.symbol)}${fmt(totalAmt)} <span class="text-base text-[var(--t-primary)]">（台幣 $${fmt(toTwd(totalAmt))}）</span>
        </div>
      </div>
      <div class="h-3 rounded-full bg-[var(--t-bg)] overflow-hidden">
        <div class="h-full rounded-full ${totalAmt > (trip.budgetJpy || 0) ? 'bg-[var(--t-danger)]' : 'bg-[var(--t-primary)]'}" style="width:${budgetPct}%"></div>
      </div>

      ${(() => {
        if (totalAmt <= 0) return '';
        const byCat = {};
        trip.expenses.forEach((e) => {
          const cat = e.category || '其他';
          byCat[cat] = (byCat[cat] || 0) + (Number(e.amountJpy) || 0);
        });
        const sorted = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
        return `
          <div class="pt-3 border-t border-[var(--t-sep)] space-y-2">
            <div class="text-sm font-extrabold text-[var(--t-ink)]">📊 各分類花費統計</div>
            ${sorted.map(([cat, amt]) => {
              const pct = Math.round((amt / totalAmt) * 100);
              return `
                <div class="space-y-1">
                  <div class="flex justify-between text-xs font-bold">
                    <span class="text-[var(--t-ink)]">${esc(cat)}</span>
                    <span class="font-mono text-[var(--t-muted)]">${esc(cur.symbol)}${fmt(amt)}（台幣$${fmt(toTwd(amt))}）· ${pct}%</span>
                  </div>
                  <div class="h-2 rounded-full bg-[var(--t-bg)] overflow-hidden">
                    <div class="h-full rounded-full bg-[var(--t-primary)]" style="width:${pct}%"></div>
                  </div>
                </div>`;
            }).join('')}
          </div>`;
      })()}

      ${transfers.length > 0 ? `
        <div class="pt-3 border-t border-[var(--t-sep)] space-y-2">
          <div class="text-sm font-extrabold text-[var(--t-ink)]">🤝 旅伴分帳結算建議</div>
          ${transfers.map((t) => `
            <div class="flex justify-between items-center text-sm font-bold bg-[var(--t-accent-bg)] text-[var(--t-accent-text)] px-3.5 py-2.5 rounded-xl">
              <span>${esc(t.from)} ➜ 給 ${esc(t.to)}</span>
              <span class="font-mono text-[var(--t-tint-text)]">${esc(cur.symbol)}${fmt(t.amountJpy)} (台幣$${fmt(toTwd(t.amountJpy))})</span>
            </div>
          `).join('')}
        </div>
      ` : `<div class="text-sm font-bold text-[var(--t-tint-text)] pt-1">✅ 目前所有旅伴帳目已平衡</div>`}
    </section>

    <div class="space-y-2.5">
      <div class="flex items-center justify-between gap-2 px-1">
        <span class="text-base font-extrabold text-[var(--t-ink)]">🧾 消費明細（${trip.expenses.length} 筆）</span>
        ${trip.expenses.length > 0 ? `<button type="button" data-action="export-expenses-csv" class="text-xs font-extrabold px-3 py-1.5 rounded-full bg-[var(--t-tint)] text-[var(--t-tint-text)]">📊 匯出 Excel (CSV)</button>` : ''}
      </div>
      ${trip.expenses.length === 0 ? `<div class="ios-card p-6 text-center text-sm font-semibold text-[var(--t-muted)]">尚無花費紀錄。</div>` : ''}
      ${trip.expenses.slice().reverse().map((e) => `
        <div class="ios-card p-3.5 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="text-base font-extrabold text-[var(--t-ink)] truncate">${esc(e.title)}</div>
            <div class="text-xs font-semibold text-[var(--t-muted)] mt-0.5">
              ${esc(e.date)} · ${esc(e.category)} · ${esc(e.payment)} · ${esc(e.paidBy || '我')}先付
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <div class="text-right font-mono">
              <div class="text-sm font-extrabold text-[var(--t-ink)]">${esc(cur.symbol)}${fmt(e.amountJpy)}</div>
              <div class="text-xs font-bold text-[var(--t-muted)]">台幣$${fmt(toTwd(e.amountJpy))}</div>
            </div>
            <button data-action="edit-item" data-type="expense" data-id="${e.id}" class="px-2.5 py-2 rounded-xl bg-[var(--t-tint)] text-[var(--t-tint-text)] text-xs font-bold">✎</button>
            <button data-action="delete-expense" data-id="${e.id}" class="px-2.5 py-2 rounded-xl bg-[var(--t-danger-bg)] text-[var(--t-danger)] text-xs font-bold">🗑</button>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function renderNearby() {
  const trip = getActiveTrip();
  const profile = getActiveProfile();
  const day = trip.days[ui.selectedDayIdx];
  const fallbackCity = Object.keys(profile.cities)[0] || 'tokyo';
  const dayCities = day.cities && day.cities.length > 0 ? day.cities : [fallbackCity];
  const activeCityKey = dayCities.includes(ui.selectedNearbyCityKey) ? ui.selectedNearbyCityKey : dayCities[0];
  const cityInfo = getCityInfo(activeCityKey);

  const cityList = profile.nearbyPresets?.[activeCityKey] || Object.values(profile.nearbyPresets || {})[0] || [];
  const filtered = cityList.filter((p) => {
    if (ui.nearbyFilter !== '全部' && p.type !== ui.nearbyFilter) return false;
    if (ui.nearbyOpenOnly && !p.openNow) return false;
    return true;
  });

  const quickMaps = (profile.nearbyQuickSearches || []).map((m) => ({
    label: m.label,
    q: `${m.q} ${cityInfo.name} ${profile.mapQuery}`.trim()
  }));

  return `
    ${dayCities.length > 1 ? `
      <div class="flex gap-2 overflow-x-auto hide-scrollbar">
        ${dayCities.map((ck) => `
          <button data-action="select-nearby-city" data-city="${esc(ck)}" class="shrink-0 px-4 py-2 rounded-full text-sm font-bold transition ${
            ck === activeCityKey ? 'bg-[var(--t-primary)] text-white' : 'bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-ink)]'
          }">📍 ${esc(getCityInfo(ck).name)}</button>
        `).join('')}
      </div>
    ` : ''}

    <section class="ios-card p-4 space-y-3">
      <div>
        <h2 class="text-base font-extrabold text-[var(--t-ink)]">📍 Google 地圖找附近店家（${esc(cityInfo.name)}）</h2>
        <p class="text-sm text-[var(--t-muted)] mt-0.5">點擊下方直接開啟 Google 地圖看附近評價並導航</p>
      </div>
      <div class="grid grid-cols-2 gap-2.5">
        ${quickMaps.map((m) => `
          <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(m.q)}" target="_blank" rel="noopener" class="py-3 px-3 rounded-2xl bg-[var(--t-tint)] text-[var(--t-tint-text)] text-sm font-extrabold text-center transition">
            ${m.label} ↗
          </a>
        `).join('')}
      </div>
    </section>

    ${cityList.length > 0 ? `
      <div class="space-y-2">
        <div class="flex items-center justify-between px-1">
          <span class="text-base font-extrabold text-[var(--t-ink)]">⭐ 精選推薦地點</span>
          <label class="flex items-center gap-2 text-sm font-bold text-[var(--t-ink)] cursor-pointer bg-[var(--t-card)] px-3 py-1.5 rounded-full border border-[var(--t-sep)]">
            <input id="openOnlyCheckbox" type="checkbox" ${ui.nearbyOpenOnly ? 'checked' : ''} class="w-5 h-5 accent-[var(--t-primary)]" />
            只看營業中
          </label>
        </div>
        <div class="flex gap-2 overflow-x-auto hide-scrollbar">
          ${['全部', '餐廳', '咖啡', '藥妝', '景點'].map((cat) => `
            <button data-action="nearby-filter" data-cat="${cat}" class="shrink-0 px-4 py-2 rounded-full text-sm font-bold transition ${
              ui.nearbyFilter === cat ? 'bg-[var(--t-primary)] text-white' : 'bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-ink)]'
            }">${cat}</button>
          `).join('')}
        </div>
      </div>

      <div class="space-y-3">
        ${filtered.length === 0 ? `<div class="ios-card p-6 text-center text-sm font-bold text-[var(--t-muted)]">沒有符合條件的地點，可取消「只看營業中」勾選。</div>` : ''}
        ${filtered.map((p) => {
          const navUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${p.name} ${cityInfo.name} ${profile.mapQuery}`.trim())}&travelmode=walking`;
          return `
            <div class="ios-card p-4 space-y-3">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <div class="text-base font-extrabold text-[var(--t-ink)]">${esc(p.name)}</div>
                  <div class="text-sm font-semibold text-[var(--t-muted)] mt-1">⭐ ${p.rating} 分 · 🚶 走路約 ${p.walkMin} 分鐘（${p.distance}）</div>
                  <div class="text-xs font-semibold text-[var(--t-muted)] mt-0.5">消費參考：${esc(p.price)} · #${esc(p.tag)}</div>
                </div>
                <span class="shrink-0 text-xs font-extrabold px-2.5 py-1 rounded-full ${
                  p.openNow ? 'bg-[var(--t-tint)] text-[var(--t-tint-text)]' : 'bg-[var(--t-danger-bg)] text-[var(--t-danger)]'
                }">${p.openNow ? '營業中' : '已打烊'}</span>
              </div>
              <div class="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--t-sep)]">
                <a href="${navUrl}" target="_blank" rel="noopener" class="py-2.5 px-3 rounded-2xl kyoto-btn-primary text-sm font-extrabold text-center">🧭 馬上導航去</a>
                <button data-action="add-nearby-spot" data-id="${p.id}" data-city="${esc(activeCityKey)}" class="py-2.5 px-3 rounded-2xl bg-[var(--t-accent-bg)] text-[var(--t-accent-text)] text-sm font-extrabold">➕ 加入第 ${day.dayNumber} 天</button>
              </div>
            </div>`;
        }).join('')}
      </div>
    ` : `
      <div class="ios-card p-5 text-center text-sm text-[var(--t-muted)] font-semibold">
        這個城市可直接使用上方 Google 地圖快捷鍵搜尋附近高評價餐廳與商店！
      </div>
    `}
  `;
}

// --- Dedicated Tab 1 (Far Left): Multi-Country Trips Manager View ---
function buildCountryCityOptionsHtml(countryCode) {
  const prof = getCountryProfile(countryCode);
  return Object.entries(prof.cities).map(([k, c]) => `<option value="${k}">${esc(c.name)}</option>`).join('');
}

function renderTrips() {
  const activeTrip = getActiveTrip();
  const activeProfile = getActiveProfile();
  const cur = getCurrency();

  return `
    <!-- Saved Trips List -->
    <section class="ios-card p-4 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-base font-extrabold text-[var(--t-ink)]">✈️ 我的所有旅程（共 ${workspace.trips.length} 趟）</h2>
      </div>
      <p class="text-xs font-semibold text-[var(--t-muted)]">點選任一趟旅程即可立即切換並查看每日行程、天氣與記帳。</p>
      <div class="space-y-2.5">
        ${workspace.trips.map((t) => {
          const isCur = t.id === workspace.activeTripId;
          const tp = getCountryProfile(t.countryCode || 'JP');
          const totalSpots = (t.days || []).reduce((sum, d) => sum + (d.items?.length || 0), 0);
          return `
            <div class="flex items-center justify-between gap-2 p-3.5 rounded-2xl transition ${isCur ? 'bg-[var(--t-tint)] border-2 border-[var(--t-primary)]/50 shadow-sm' : 'bg-[var(--t-bg)] border border-transparent'}">
              <button type="button" data-action="switch-trip" data-id="${t.id}" class="text-left flex-1 min-w-0">
                <div class="flex items-center gap-1.5">
                  <span class="text-base font-extrabold text-[var(--t-ink)] truncate">${tp.flag} ${esc(t.tripTitle)}</span>
                  ${isCur ? `<span class="shrink-0 text-[11px] px-2 py-0.5 rounded-full bg-[var(--t-primary)] text-white font-bold">目前檢視</span>` : ''}
                </div>
                <div class="text-xs font-semibold text-[var(--t-muted)] mt-1">
                  📅 ${t.startDate} ～ ${t.endDate}（${t.days.length} 天 · ${totalSpots} 個行程 · ${esc(t.currencyCode || tp.currencyCode)}）
                </div>
              </button>
              ${workspace.trips.length > 1 ? `
                <button type="button" data-action="delete-trip" data-id="${t.id}" class="shrink-0 px-3 py-2 rounded-xl bg-[var(--t-danger-bg)] text-[var(--t-danger)] text-xs font-bold">🗑 刪除</button>
              ` : ''}
            </div>`;
        }).join('')}
      </div>
    </section>

    <!-- Edit Current Trip Dates, Title & Currency -->
    <form id="editCurrentTripForm" class="ios-card p-4 space-y-3">
      <div class="text-base font-extrabold text-[var(--t-ink)]">✎ 修改目前旅程設定（${activeProfile.flag} ${esc(activeProfile.name)}）</div>
      <div class="space-y-1">
        <label class="block text-sm font-bold text-[var(--t-ink)]">旅程名稱</label>
        <input name="title" type="text" value="${esc(activeTrip.tripTitle)}" required class="w-full px-3.5 py-2.5 ios-input font-semibold" />
      </div>
      <div class="grid grid-cols-2 gap-2.5">
        <div class="space-y-1">
          <label class="block text-sm font-bold text-[var(--t-ink)]">出發日期</label>
          <input name="startDate" type="date" value="${activeTrip.startDate}" required class="w-full px-2.5 py-2.5 ios-input font-mono text-sm" />
        </div>
        <div class="space-y-1">
          <label class="block text-sm font-bold text-[var(--t-ink)]">回程日期</label>
          <input name="endDate" type="date" value="${activeTrip.endDate}" required class="w-full px-2.5 py-2.5 ios-input font-mono text-sm" />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-2.5">
        <div class="space-y-1">
          <label class="block text-sm font-bold text-[var(--t-ink)]">貨幣代碼</label>
          <input name="currencyCode" type="text" value="${esc(cur.code)}" required class="w-full px-3.5 py-2.5 ios-input font-mono font-bold uppercase" />
        </div>
        <div class="space-y-1">
          <label class="block text-sm font-bold text-[var(--t-ink)]">總預算（${esc(cur.symbol)}）</label>
          <input name="budgetJpy" type="number" value="${activeTrip.budgetJpy}" required class="w-full px-3.5 py-2.5 ios-input font-mono font-bold" />
        </div>
      </div>
      <button type="submit" class="w-full py-3.5 rounded-2xl kyoto-btn-primary text-base font-extrabold shadow-sm">✅ 儲存目前旅程設定</button>
    </form>

    <!-- Create New Multi-Country Trip -->
    <form id="createTripForm" class="ios-card p-4 space-y-3">
      <div class="text-base font-extrabold text-[var(--t-ink)]">➕ 建立全新旅程（支援多國）</div>
      <div>
        <label class="block text-sm font-bold text-[var(--t-ink)] mb-1">目的地國家（自動切換幣別、語系與緊急電話）</label>
        <select id="newTripCountrySelect" name="countryCode" class="w-full px-3 py-2.5 ios-input font-bold">
          ${Object.values(COUNTRY_PROFILES).map((p) => `<option value="${p.code}">${p.flag} ${esc(p.name)}（${p.currencyCode} ${p.currencySymbol}）</option>`).join('')}
        </select>
      </div>
      <div class="space-y-1">
        <label class="block text-sm font-bold text-[var(--t-ink)]">旅程名稱</label>
        <input name="title" type="text" placeholder="例如：2027 首爾賞櫻 5 天" required class="w-full px-3.5 py-2.5 ios-input" />
      </div>
      <div class="grid grid-cols-2 gap-2.5">
        <div>
          <label class="block text-sm font-bold text-[var(--t-ink)] mb-1">出發日</label>
          <input name="startDate" type="date" value="2027-04-01" required class="w-full px-2.5 py-2.5 ios-input font-mono text-sm" />
        </div>
        <div>
          <label class="block text-sm font-bold text-[var(--t-ink)] mb-1">回程日</label>
          <input name="endDate" type="date" value="2027-04-06" required class="w-full px-2.5 py-2.5 ios-input font-mono text-sm" />
        </div>
      </div>
      <div>
        <label class="block text-sm font-bold text-[var(--t-ink)] mb-1">主要城市</label>
        <select id="newTripCitySelect" name="defaultCity" class="w-full px-3 py-2.5 ios-input font-bold">
          ${buildCountryCityOptionsHtml('JP')}
        </select>
      </div>
      <button type="submit" class="w-full py-3.5 rounded-2xl kyoto-btn-deep text-base font-extrabold shadow-sm">✨ 建立並切換到新旅程</button>
    </form>

    <!-- Quick Share & Export Card -->
    <section class="ios-card p-4 space-y-2.5">
      <div class="text-sm font-extrabold text-[var(--t-ink)]">📤 行程與帳目快速匯出</div>
      <div class="grid grid-cols-2 gap-2">
        <button type="button" data-action="copy-text-itinerary" class="py-3 px-3 rounded-2xl bg-[var(--t-tint)] text-[var(--t-tint-text)] text-xs font-extrabold">📋 複製文字行程貼 LINE</button>
        <button type="button" data-action="export-expenses-csv" class="py-3 px-3 rounded-2xl bg-[var(--t-accent-bg)] text-[var(--t-accent-text)] text-xs font-extrabold">📊 匯出記帳 Excel (CSV)</button>
      </div>
    </section>

    <!-- PWA Version & Manual Update Check (for iPhone Home Screen App) -->
    <section class="ios-card p-4 flex items-center justify-between gap-3">
      <div class="min-w-0">
        <div class="text-sm font-extrabold text-[var(--t-ink)]">📲 App 版本：${APP_VERSION}</div>
        <div class="text-xs text-[var(--t-muted)] mt-0.5">已啟用自動同步 GitHub 最新版（行程資料會完整保留）</div>
      </div>
      <button id="checkAppUpdateBtn" type="button" class="shrink-0 px-3.5 py-2 rounded-full bg-[var(--t-tint)] text-[var(--t-tint-text)] text-xs font-extrabold">
        🔄 檢查更新
      </button>
    </section>
  `;
}

function openTripManagerModal() {
  ui.activeTab = 'trips';
  render();
  const main = document.getElementById('appMain');
  if (main) main.scrollTop = 0;
}

// --- iOS Sheet 2: Multi-City Picker & Add Global Custom City ---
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
      <h2 class="text-lg font-extrabold text-[var(--t-ink)]">🏙️ 第 ${day.dayNumber} 天城市設定（可多選）</h2>
      <button id="closeModalBtn" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">完成</button>
    </div>

    <section class="ios-card p-4 space-y-3">
      <p class="text-sm text-[var(--t-muted)]">點選這一天會去的城市（可同時勾選多個城市，當地即時天氣會一起顯示）：</p>
      <div class="flex flex-wrap gap-2">
        ${Object.entries(allCities).map(([key, info]) => {
          const selected = day.cities.includes(key);
          return `
            <button data-action="toggle-day-city" data-city="${esc(key)}" class="px-3.5 py-2 rounded-full text-sm font-bold border transition ${
              selected
                ? 'bg-[var(--t-primary)] text-white border-[var(--t-primary)] shadow-sm'
                : 'bg-[var(--t-bg)] text-[var(--t-ink)] border-transparent'
            }">
              ${selected ? '✓ ' : ''}${esc(info.name)}
            </button>`;
        }).join('')}
      </div>
    </section>

    <form id="addCustomCityForm" class="ios-card p-4 space-y-2.5">
      <div class="text-sm font-extrabold text-[var(--t-ink)]">➕ 找不到想去的城市？自行新增全球城市</div>
      <p class="text-xs text-[var(--t-muted)]">輸入全球任一城市或地名（如：江之島、慶州、清萊、蘇黎世、墨爾本），系統會自動定位並抓取當地天氣與時區。</p>
      <div class="flex gap-2">
        <input name="cityName" type="text" placeholder="輸入城市或地區名稱" required class="flex-1 px-3.5 py-2.5 ios-input font-semibold" />
        <button type="submit" class="px-4 py-2.5 rounded-2xl kyoto-btn-primary text-sm font-extrabold shrink-0">新增</button>
      </div>
    </form>
  `;

  modal.classList.remove('hidden');
  document.getElementById('closeModalBtn').onclick = () => {
    modal.classList.add('hidden');
    ensureWeatherForSelectedDay();
  };
  modal.onclick = (e) => {
    if (e.target === modal) {
      modal.classList.add('hidden');
      ensureWeatherForSelectedDay();
    }
  };

  box.querySelectorAll('[data-action="toggle-day-city"]').forEach((btn) => {
    btn.onclick = () => {
      const ck = btn.dataset.city;
      if (day.cities.includes(ck)) {
        if (day.cities.length === 1) {
          showToast('每天至少需保留 1 個城市');
          return;
        }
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
    showToast(`✅ 已新增「${name}」並加入今日城市`);
  };
}

// --- iOS Sheet 3: Collaboration & Sync ---
function openCollabModal() {
  const modal = document.getElementById('modalOverlay');
  const box = document.getElementById('modalContent');
  const trip = getActiveTrip();
  const cfg = collab.cloudCfg;

  box.innerHTML = `
    <div class="ios-sheet-handle"></div>
    <div class="flex items-center justify-between">
      <h2 class="text-lg font-extrabold text-[var(--t-ink)]">👥 共同編輯與同步</h2>
      <button id="closeModalBtn" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">完成</button>
    </div>

    <div class="ios-card p-4 space-y-3">
      <div class="text-sm font-extrabold text-[var(--t-ink)]">1. 目前是誰在編輯？</div>
      <div class="flex flex-wrap gap-2">
        ${trip.members.map((m) => `
          <button data-action="switch-user" data-member="${esc(m)}" class="text-sm px-3.5 py-2 rounded-full font-bold transition ${
            trip.currentUser === m ? 'bg-[var(--t-primary)] text-white' : 'bg-[var(--t-bg)] text-[var(--t-ink)]'
          }">${esc(m)}${trip.currentUser === m ? '（目前）' : ''}</button>
        `).join('')}
      </div>
      <form id="addMemberForm" class="flex gap-2">
        <input name="memberName" type="text" placeholder="新增旅伴姓名（如：媽媽）" required class="flex-1 px-3 py-2 ios-input text-sm" />
        <button type="submit" class="px-4 py-2 rounded-2xl kyoto-btn-primary text-sm font-bold">新增</button>
      </form>
    </div>

    <div class="ios-card p-4 space-y-2.5">
      <div class="text-sm font-extrabold text-[var(--t-ink)]">2. 一鍵分享給家人（免帳號）</div>
      <p class="text-xs text-[var(--t-muted)] leading-relaxed">點「複製連結」貼到 LINE 家庭群組（為避免連結過長被截斷，連結僅同步文字行程與記帳；含照片請用「匯出備份」或下方雲端同步）。</p>
      <div class="grid grid-cols-2 gap-2">
        <button id="copyShareLinkBtn" class="py-3 rounded-2xl kyoto-btn-primary text-sm font-extrabold">📋 複製連結</button>
        <button id="exportJsonBtn" class="py-3 rounded-2xl bg-[var(--t-bg)] text-[var(--t-ink)] text-sm font-bold">⬇ 匯出備份</button>
      </div>
      <label class="block text-center py-2.5 rounded-2xl bg-[var(--t-bg)] border border-dashed border-[var(--t-sep)] text-sm font-bold text-[var(--t-muted)] cursor-pointer">
        ⬆ 匯入家人的備份檔
        <input id="importJsonInput" type="file" accept="application/json" class="hidden" />
      </label>
    </div>

    <form id="cloudSyncForm" class="ios-card p-4 space-y-2.5">
      <div class="flex items-center justify-between">
        <span class="text-sm font-extrabold text-[var(--t-ink)]">3. 雲端自動即時同步（選配 Supabase）</span>
        <span class="text-xs font-bold ${collab.isCloudEnabled() ? 'text-[var(--t-tint-text)]' : 'text-[var(--t-muted)]'}">${collab.isCloudEnabled() ? '● 已連線' : '未設定'}</span>
      </div>
      <input name="roomId" type="text" value="${esc(cfg.roomId)}" placeholder="行程房號" class="w-full px-3 py-2 ios-input text-sm" />
      <input name="url" type="url" value="${esc(cfg.url)}" placeholder="Supabase Project URL" class="w-full px-3 py-2 ios-input text-sm" />
      <input name="anonKey" type="text" value="${esc(cfg.anonKey)}" placeholder="Supabase Anon Key" class="w-full px-3 py-2 ios-input text-sm" />
      <button type="submit" class="w-full py-2.5 rounded-2xl kyoto-btn-deep text-sm font-extrabold">儲存雲端同步設定</button>
    </form>
  `;

  modal.classList.remove('hidden');
  document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
  modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };

  box.querySelectorAll('[data-action="switch-user"]').forEach((btn) => {
    btn.onclick = () => {
      trip.currentUser = btn.dataset.member;
      persist();
      openCollabModal();
      showToast(`已切換編輯者為「${trip.currentUser}」`);
    };
  });

  document.getElementById('addMemberForm').onsubmit = (e) => {
    e.preventDefault();
    const name = e.target.memberName.value.trim();
    if (name && !trip.members.includes(name)) {
      trip.members.push(name);
      trip.currentUser = name;
      persist();
      openCollabModal();
      showToast(`已加入旅伴「${name}」`);
    }
  };

  document.getElementById('copyShareLinkBtn').onclick = async () => {
    const { url, strippedCount } = collab.createShareUrl(workspace);
    const tip = strippedCount > 0
      ? `已複製精簡分享連結！（已略過 ${strippedCount} 張照片以免 LINE 截斷）`
      : '已複製分享連結！可直接貼到 LINE 群組';
    try {
      await navigator.clipboard.writeText(url);
      showToast(tip);
    } catch (_) {
      prompt('請複製以下分享連結：', url);
    }
  };

  document.getElementById('exportJsonBtn').onclick = () => {
    const blob = new Blob([collab.exportJsonString(workspace)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `tabinote-trips-backup.json`;
    a.click();
    showToast('已下載備份檔');
  };

  document.getElementById('importJsonInput').onchange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        workspace = collab.importJsonString(reader.result);
        clampSelectedDay();
        modal.classList.add('hidden');
        render();
        ensureWeatherForSelectedDay();
        showToast('✅ 已成功匯入旅程！');
      } catch (err) {
        showToast(err.message || '匯入失敗');
      }
    };
    reader.readAsText(file);
  };

  document.getElementById('cloudSyncForm').onsubmit = async (e) => {
    e.preventDefault();
    collab.saveCloudConfig({
      roomId: e.target.roomId.value,
      url: e.target.url.value,
      anonKey: e.target.anonKey.value
    });
    collab.startCloudPolling(() => workspace.updatedAt);
    if (collab.isCloudEnabled()) {
      const ok = await collab.pushToSupabase(workspace).catch(() => false);
      showToast(ok ? '☁️ 雲端同步已連線！' : '已儲存設定，請確認資料表已建立');
    } else {
      showToast('已切回本機與分享連結模式');
    }
    render();
    modal.classList.add('hidden');
  };
}

// --- iOS Sheet 4: Multi-Language Point-and-Show Phrase Cards + Speech ---
let selectedPhraseCategory = '全部';

function speakInLanguage(text, langCode) {
  if (!('speechSynthesis' in window)) {
    showToast('此瀏覽器不支援語音朗讀，可直接出示畫面給店員看');
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = langCode || getActiveProfile().speechLang || 'ja-JP';
    utter.rate = 0.85;
    window.speechSynthesis.speak(utter);
  } catch (_) {
    showToast('無法播放語音，請直接出示畫面給店員看');
  }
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
      <div class="flex items-center justify-between gap-2">
        <button id="backToPhrasesBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">← 返回列表</button>
        <button id="closeModalBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-ink)]">關閉</button>
      </div>

      <div class="ios-card p-6 text-center space-y-4">
        <span class="inline-block text-xs font-extrabold px-3 py-1 rounded-full bg-[var(--t-accent-bg)] text-[var(--t-accent-text)]">${profile.flag} ${esc(ph.category)}・可直接出示給店員看</span>
        <div class="text-3xl font-extrabold text-[var(--t-ink)] leading-snug tracking-wide py-2">${esc(ph.local)}</div>
        <div class="text-sm font-semibold text-[var(--t-muted)]">${esc(ph.reading || '')}</div>
        <div class="pt-3 border-t border-[var(--t-sep)] text-lg font-extrabold text-[var(--t-primary)]">
          ${esc(ph.zh)}
        </div>
        <button id="speakPhraseBtn" type="button" class="w-full py-3.5 rounded-2xl kyoto-btn-primary text-base font-extrabold shadow-sm">
          🔊 唸出當地語音
        </button>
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
  const list = selectedPhraseCategory === '全部'
    ? phrases
    : phrases.filter((p) => p.category === selectedPhraseCategory);

  box.innerHTML = `
    <div class="ios-sheet-handle"></div>
    <div class="flex items-center justify-between gap-2">
      <h2 class="text-lg font-extrabold text-[var(--t-ink)]">🗣️ ${profile.flag} ${esc(profile.phraseTitle)}</h2>
      <button id="closeModalBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">完成</button>
    </div>
    <p class="text-xs font-semibold text-[var(--t-muted)]">點擊任一張卡片即可「超大字體全螢幕」出示給當地店員看，也支援語音朗讀。</p>

    <div class="flex gap-1.5 overflow-x-auto hide-scrollbar pb-1">
      ${categories.map((cat) => `
        <button type="button" data-action="phrase-cat" data-cat="${cat}" class="shrink-0 px-3.5 py-2 rounded-full text-xs font-extrabold transition ${
          selectedPhraseCategory === cat
            ? 'bg-[var(--t-primary)] text-white'
            : 'bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-ink)]'
        }">${cat}</button>
      `).join('')}
    </div>

    <div class="space-y-2.5">
      ${list.map((ph) => `
        <button type="button" data-action="open-phrase-card" data-id="${ph.id}" class="w-full text-left ios-card p-4 hover:border-[var(--t-primary)] active:scale-[0.99] transition space-y-1">
          <div class="flex items-center justify-between gap-2">
            <span class="text-base font-extrabold text-[var(--t-ink)]">${esc(ph.zh)}</span>
            <span class="shrink-0 text-xs font-bold px-2.5 py-0.5 rounded-full bg-[var(--t-tint)] text-[var(--t-tint-text)]">放大出示 ↗</span>
          </div>
          <div class="text-base font-bold text-[var(--t-tint-text)]">${esc(ph.local)}</div>
          <div class="text-xs text-[var(--t-muted)]">${esc(ph.reading || '')}</div>
        </button>
      `).join('')}
    </div>
  `;

  modal.classList.remove('hidden');
  document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
  modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };

  box.querySelectorAll('[data-action="phrase-cat"]').forEach((btn) => {
    btn.onclick = () => {
      selectedPhraseCategory = btn.dataset.cat;
      openPhraseModal(null);
    };
  });

  box.querySelectorAll('[data-action="open-phrase-card"]').forEach((btn) => {
    btn.onclick = () => openPhraseModal(btn.dataset.id);
  });
}

// --- iOS Sheet 5: Quick Ticket & Entry Document Wallet ---
let pendingTicketImage = '';

function openTicketsModal() {
  const modal = document.getElementById('modalOverlay');
  const box = document.getElementById('modalContent');
  const trip = getActiveTrip();
  if (!Array.isArray(trip.tickets)) trip.tickets = [];

  box.innerHTML = `
    <div class="ios-sheet-handle"></div>
    <div class="flex items-center justify-between gap-2">
      <h2 class="text-lg font-extrabold text-[var(--t-ink)]">🎟️ 常用票券與入境文件夾</h2>
      <button id="closeModalBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">完成</button>
    </div>
    <p class="text-xs font-semibold text-[var(--t-muted)]">集中放電子入境 QR Code、簽證、交通票券或飯店確認單，過海關與進站時 1 秒放大出示。</p>

    <div class="space-y-3">
      ${trip.tickets.length === 0 ? `<div class="ios-card p-5 text-center text-sm font-semibold text-[var(--t-muted)]">尚未加入任何票券，可在下方新增。</div>` : ''}
      ${trip.tickets.map((tk) => `
        <div class="ios-card p-4 space-y-2.5">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <span class="inline-block text-xs font-bold px-2.5 py-0.5 rounded-full bg-[var(--t-accent-bg)] text-[var(--t-accent-text)]">${esc(tk.category || '票券')}</span>
              <div class="text-base font-extrabold text-[var(--t-ink)] mt-1">${esc(tk.title)}</div>
              ${tk.note ? `<div class="text-xs text-[var(--t-muted)] mt-0.5">📝 ${esc(tk.note)}</div>` : ''}
            </div>
            <button type="button" data-action="delete-ticket" data-id="${tk.id}" class="shrink-0 px-2.5 py-1.5 rounded-xl bg-[var(--t-danger-bg)] text-[var(--t-danger)] text-xs font-bold">🗑</button>
          </div>

          ${tk.image ? `
            <button type="button" data-action="view-ticket-img" data-id="${tk.id}" class="w-full rounded-2xl overflow-hidden border border-[var(--t-sep)] bg-[var(--t-bg)] block">
              <img src="${tk.image}" alt="${esc(tk.title)}" class="w-full max-h-44 object-contain bg-[var(--t-card)]" />
              <div class="py-2 text-sm font-extrabold text-white bg-[var(--t-primary)] text-center">🔍 點此全螢幕放大出示</div>
            </button>
          ` : ''}

          <label class="flex items-center justify-center gap-1.5 w-full py-2.5 px-3 rounded-xl bg-[var(--t-bg)] hover:opacity-90 text-[var(--t-ink)] text-sm font-bold cursor-pointer transition">
            📷 ${tk.image ? '更換票券／QR Code 截圖' : '上傳票券／QR Code 截圖'}
            <input type="file" accept="image/*" data-action="upload-ticket-img" data-id="${tk.id}" class="hidden" />
          </label>
        </div>
      `).join('')}
    </div>

    <form id="addTicketForm" class="ios-card p-4 space-y-2.5">
      <div class="text-sm font-extrabold text-[var(--t-ink)]">➕ 新增常用票券／憑證</div>
      <div class="grid grid-cols-3 gap-2">
        <input name="title" type="text" placeholder="例：電子簽證、車票" required class="col-span-2 px-3 py-2 ios-input text-sm font-semibold" />
        <select name="category" class="px-2 py-2 ios-input text-xs font-bold">
          <option>入境通關</option><option>交通票券</option><option>住宿確認</option><option>門票憑證</option><option>網路通訊</option>
        </select>
      </div>
      <input name="note" type="text" placeholder="備註（訂位代號、有效日期等）" class="w-full px-3 py-2 ios-input text-sm" />
      <label class="flex items-center justify-center gap-1.5 w-full py-2.5 px-3 rounded-xl bg-[var(--t-bg)] border border-dashed border-[var(--t-sep)] text-sm font-bold text-[var(--t-primary)] cursor-pointer">
        📷 ${pendingTicketImage ? '已選取截圖（點此更換）' : '選擇截圖或照片（選填）'}
        <input id="newTicketImgInput" type="file" accept="image/*" class="hidden" />
      </label>
      <button type="submit" class="w-full py-3 rounded-2xl kyoto-btn-primary text-sm font-extrabold">✅ 加入常用票券夾</button>
    </form>
  `;

  modal.classList.remove('hidden');
  document.getElementById('closeModalBtn').onclick = () => { pendingTicketImage = ''; modal.classList.add('hidden'); };
  modal.onclick = (e) => { if (e.target === modal) { pendingTicketImage = ''; modal.classList.add('hidden'); } };

  box.querySelectorAll('[data-action="view-ticket-img"]').forEach((btn) => {
    btn.onclick = () => {
      const tk = trip.tickets.find((t) => t.id === btn.dataset.id);
      if (tk?.image) openPhotoLightbox(tk.image, tk.title);
    };
  });

  box.querySelectorAll('[data-action="upload-ticket-img"]').forEach((input) => {
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const tk = trip.tickets.find((t) => t.id === input.dataset.id);
      if (!tk) return;
      showToast('正在處理票券圖片...');
      try {
        tk.image = await compressImageFile(file, 1200, 0.82);
        persist();
        openTicketsModal();
        showToast('✅ 已更新票券截圖');
      } catch (_) {
        showToast('圖片讀取失敗，請重試');
      }
    };
  });

  box.querySelectorAll('[data-action="delete-ticket"]').forEach((btn) => {
    btn.onclick = () => {
      trip.tickets = trip.tickets.filter((t) => t.id !== btn.dataset.id);
      persist();
      openTicketsModal();
      showToast('已刪除該票券');
    };
  });

  const newTicketImgInput = document.getElementById('newTicketImgInput');
  if (newTicketImgInput) {
    newTicketImgInput.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        pendingTicketImage = await compressImageFile(file, 1200, 0.82);
        openTicketsModal();
        showToast('✅ 已選取截圖，請點「加入常用票券夾」');
      } catch (_) {
        showToast('圖片讀取失敗');
      }
    };
  }

  document.getElementById('addTicketForm').onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    trip.tickets.unshift({
      id: 'tk-' + Date.now(),
      title: (fd.get('title') || '').trim(),
      category: fd.get('category') || '票券',
      note: (fd.get('note') || '').trim(),
      image: pendingTicketImage
    });
    pendingTicketImage = '';
    persist();
    openTicketsModal();
    showToast('✅ 已加入常用票券夾');
  };
}

// --- iOS Sheet 6: Hotel Take-Me-Back Taxi Card & Country Emergency Contacts ---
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
      <div class="flex items-center justify-between gap-2">
        <button id="backToEmergencyBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">← 返回列表</button>
        <button id="closeModalBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-ink)]">關閉</button>
      </div>

      <div class="ios-card p-5 space-y-4 border-2 border-[var(--t-danger)]">
        <div class="text-center space-y-1.5 pb-3 border-b border-[var(--t-sep)]">
          <span class="inline-block text-xs font-extrabold px-3 py-1 rounded-full bg-[var(--t-danger-bg)] text-[var(--t-danger)]">🚕 請直接拿給計程車司機看</span>
          <div class="text-2xl font-extrabold text-[var(--t-ink)] leading-snug pt-1 whitespace-pre-line">${esc(profile.taxiHeaderLocal)}</div>
          <div class="text-sm font-semibold text-[var(--t-muted)]">（${esc(profile.taxiHeaderZh)}）</div>
        </div>

        <div class="bg-[var(--t-accent-bg)] p-4 rounded-2xl space-y-2 text-center">
          <div class="text-2xl font-extrabold text-[var(--t-ink)]">${esc(ht.jpName || ht.name)}</div>
          ${ht.jpName && ht.name !== ht.jpName ? `<div class="text-sm font-bold text-[var(--t-muted)]">${esc(ht.name)}</div>` : ''}
          <div class="text-lg font-extrabold text-[var(--t-tint-text)] leading-snug pt-1">${esc(ht.address)}</div>
          ${ht.phone ? `
            <a href="tel:${esc(ht.phone)}" class="inline-block mt-1 px-4 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-base font-mono font-extrabold text-[var(--t-ink)]">
              📞 ${esc(ht.phone)}
            </a>
          ` : ''}
        </div>

        <div class="space-y-2">
          <button id="speakTaxiBtn" type="button" class="w-full py-3.5 rounded-2xl kyoto-btn-deep text-base font-extrabold shadow-sm">
            🔊 唸出當地語音給司機聽
          </button>
          <a href="${navUrl}" target="_blank" rel="noopener" class="block w-full py-3.5 rounded-2xl kyoto-btn-primary text-base font-extrabold text-center shadow-sm">
            🧭 Google 地圖導航回飯店 ↗
          </a>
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

  const emergencyNumbers = profile.emergencyNumbers || [];

  box.innerHTML = `
    <div class="ios-sheet-handle"></div>
    <div class="flex items-center justify-between gap-2">
      <h2 class="text-lg font-extrabold text-[var(--t-ink)]">🚕 ${profile.flag} 回飯店與緊急聯絡</h2>
      <button id="closeModalBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">完成</button>
    </div>

    <div class="space-y-3">
      <div class="px-1 text-sm font-extrabold text-[var(--t-ink)]">🏨 住宿飯店計程車卡（走累或走散時點開給司機看）</div>
      ${trip.hotels.length === 0 ? `<div class="ios-card p-4 text-center text-sm text-[var(--t-muted)]">尚未新增住宿飯店。</div>` : ''}
      ${trip.hotels.map((ht) => {
        const navUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${ht.jpName || ht.name} ${ht.address}`)}&travelmode=transit`;
        return `
          <div class="ios-card p-4 space-y-2.5">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                ${ht.dates ? `<span class="inline-block text-xs font-bold px-2.5 py-0.5 rounded-full bg-[var(--t-accent-bg)] text-[var(--t-accent-text)]">📅 ${esc(ht.dates)}</span>` : ''}
                <div class="text-base font-extrabold text-[var(--t-ink)] mt-1">${esc(ht.name)}</div>
                ${ht.jpName ? `<div class="text-sm font-bold text-[var(--t-tint-text)]">${esc(ht.jpName)}</div>` : ''}
                <div class="text-xs font-semibold text-[var(--t-muted)] mt-0.5">📍 ${esc(ht.address)}</div>
                ${ht.phone ? `<div class="text-xs font-mono font-bold text-[var(--t-muted)] mt-0.5">📞 ${esc(ht.phone)}</div>` : ''}
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <button type="button" data-action="edit-hotel" data-id="${ht.id}" class="px-2.5 py-1.5 rounded-xl bg-[var(--t-tint)] text-[var(--t-tint-text)] text-xs font-bold">✎</button>
                <button type="button" data-action="delete-hotel" data-id="${ht.id}" class="px-2.5 py-1.5 rounded-xl bg-[var(--t-danger-bg)] text-[var(--t-danger)] text-xs font-bold">🗑</button>
              </div>
            </div>
            <div class="grid grid-cols-2 gap-2 pt-1">
              <button type="button" data-action="show-taxi-card" data-id="${ht.id}" class="py-2.5 px-3 rounded-xl bg-[var(--t-danger)] text-white text-sm font-extrabold">
                🚕 放大給司機看
              </button>
              <a href="${navUrl}" target="_blank" rel="noopener" class="py-2.5 px-3 rounded-xl kyoto-btn-primary text-sm font-extrabold text-center">
                🧭 導航回飯店
              </a>
            </div>
          </div>`;
      }).join('')}
    </div>

    <form id="addHotelForm" class="ios-card p-4 space-y-2.5">
      <div class="text-sm font-extrabold text-[var(--t-ink)]">➕ 新增住宿飯店</div>
      <div class="grid grid-cols-2 gap-2">
        <input name="name" type="text" placeholder="中文名稱" required class="px-3 py-2 ios-input text-sm font-semibold" />
        <input name="dates" type="text" placeholder="日期（例：4/1–4/5）" class="px-3 py-2 ios-input text-sm" />
      </div>
      <input name="jpName" type="text" placeholder="當地語言／英文飯店名稱（給司機看更清楚）" class="w-full px-3 py-2 ios-input text-sm" />
      <input name="address" type="text" placeholder="當地完整地址（必填）" required class="w-full px-3 py-2 ios-input text-sm" />
      <input name="phone" type="tel" placeholder="飯店電話（選填）" class="w-full px-3 py-2 ios-input text-sm font-mono" />
      <button type="submit" class="w-full py-2.5 rounded-2xl kyoto-btn-primary text-sm font-extrabold">✅ 加入住宿飯店</button>
    </form>

    <section class="ios-card p-4 space-y-2.5 border border-[var(--t-sep)]">
      <div class="text-sm font-extrabold text-[var(--t-danger)]">🆘 ${esc(profile.name)}緊急求助電話（點號碼直接撥打）</div>
      <div class="space-y-2">
        ${emergencyNumbers.map((em) => `
          <a href="tel:${em.num}" class="flex items-center justify-between gap-2 p-3 rounded-2xl bg-[var(--t-bg)] hover:opacity-90 transition">
            <div class="min-w-0">
              <div class="text-sm font-extrabold text-[var(--t-ink)]">${em.icon} ${esc(em.label)}</div>
              <div class="text-xs text-[var(--t-muted)]">${esc(em.desc)}</div>
            </div>
            <span class="shrink-0 px-3 py-1.5 rounded-full bg-[var(--t-danger)] text-white font-mono text-xs font-extrabold">${esc(em.num)}</span>
          </a>
        `).join('')}
      </div>
    </section>

    <form id="saveEmergencyNoteForm" class="ios-card p-4 space-y-2.5">
      <div class="text-sm font-extrabold text-[var(--t-ink)]">📋 家人緊急電話與旅平險備註</div>
      <input name="familyContact" type="text" value="${esc(trip.emergencyInfo.familyContact || '')}" placeholder="同行／台灣家人電話（例：兒子 0912-345-678）" class="w-full px-3 py-2 ios-input text-sm" />
      <input name="insuranceNote" type="text" value="${esc(trip.emergencyInfo.insuranceNote || '')}" placeholder="旅平險公司、保單號碼與 24H 救援專線" class="w-full px-3 py-2 ios-input text-sm" />
      <button type="submit" class="w-full py-2.5 rounded-2xl kyoto-btn-deep text-sm font-extrabold">💾 儲存個人緊急資訊</button>
    </form>
  `;

  modal.classList.remove('hidden');
  document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
  modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };

  box.querySelectorAll('[data-action="show-taxi-card"]').forEach((btn) => {
    btn.onclick = () => openEmergencyModal(btn.dataset.id);
  });

  box.querySelectorAll('[data-action="edit-hotel"]').forEach((btn) => {
    btn.onclick = () => openEditItemModal('hotel', btn.dataset.id);
  });

  box.querySelectorAll('[data-action="delete-hotel"]').forEach((btn) => {
    btn.onclick = () => {
      trip.hotels = trip.hotels.filter((h) => h.id !== btn.dataset.id);
      persist();
      openEmergencyModal(null);
      showToast('已刪除該飯店');
    };
  });

  document.getElementById('addHotelForm').onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    trip.hotels.push({
      id: 'ht-' + Date.now(),
      name: (fd.get('name') || '').trim(),
      jpName: (fd.get('jpName') || '').trim(),
      address: (fd.get('address') || '').trim(),
      phone: (fd.get('phone') || '').trim(),
      dates: (fd.get('dates') || '').trim()
    });
    persist();
    openEmergencyModal(null);
    showToast('✅ 已新增住宿飯店卡');
  };

  document.getElementById('saveEmergencyNoteForm').onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    trip.emergencyInfo = {
      familyContact: (fd.get('familyContact') || '').trim(),
      insuranceNote: (fd.get('insuranceNote') || '').trim()
    };
    persist();
    showToast('✅ 已儲存個人緊急資訊');
  };
}

// --- iOS Sheet 7: Season & Country-Aware Packing Checklist ---
let packingFilter = '全部';

function openPackingModal() {
  const modal = document.getElementById('modalOverlay');
  const box = document.getElementById('modalContent');
  const trip = getActiveTrip();
  const profile = getActiveProfile();
  if (!Array.isArray(trip.packingList)) {
    trip.packingList = createPackingListForTrip(profile.code, trip.startDate);
  }

  const total = trip.packingList.length;
  const packedCount = trip.packingList.filter((i) => i.packed).length;
  const pct = total ? Math.round((packedCount / total) * 100) : 0;

  const filtered = trip.packingList.filter((i) => {
    if (packingFilter === '未備妥') return !i.packed;
    if (packingFilter === '已備妥') return i.packed;
    return true;
  });

  const categoriesOrder = ['證件與金錢', '網路與 3C', '冬季衣物與雨具', '衣物與防曬雨具', '藥品與小物', '其他'];
  const grouped = {};
  filtered.forEach((item) => {
    const cat = item.category || '其他';
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push(item);
  });

  const orderedCats = [
    ...categoriesOrder.filter((c) => grouped[c]?.length),
    ...Object.keys(grouped).filter((c) => !categoriesOrder.includes(c))
  ];

  box.innerHTML = `
    <div class="ios-sheet-handle"></div>
    <div class="flex items-center justify-between gap-2">
      <h2 class="text-lg font-extrabold text-[var(--t-ink)]">🧳 ${profile.flag} 出發前行李檢查清單</h2>
      <button id="closeModalBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">完成</button>
    </div>

    <section class="ios-card p-4 space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <span class="text-sm font-extrabold text-[var(--t-ink)]">
          ${packedCount === total && total > 0 ? '🎉 全部行李已準備完成！' : `已備妥 ${packedCount} / ${total} 項`}
        </span>
        <span class="font-mono text-sm font-extrabold text-[var(--t-tint-text)]">${pct}%</span>
      </div>
      <div class="h-3 rounded-full bg-[var(--t-bg)] overflow-hidden">
        <div class="h-full rounded-full bg-[var(--t-primary)] transition-all" style="width:${pct}%"></div>
      </div>
      <div class="flex items-center justify-between gap-2 pt-1">
        <div class="flex gap-1.5">
          ${['全部', '未備妥', '已備妥'].map((f) => `
            <button type="button" data-action="packing-filter" data-filter="${f}" class="px-3 py-1.5 rounded-full text-xs font-extrabold transition ${
              packingFilter === f ? 'bg-[var(--t-primary)] text-white' : 'bg-[var(--t-bg)] text-[var(--t-ink)]'
            }">${f}</button>
          `).join('')}
        </div>
        <button id="resetPackingBtn" type="button" class="text-xs font-bold text-[var(--t-danger)] px-2.5 py-1.5 rounded-full bg-[var(--t-danger-bg)]">↺ 重置勾選</button>
      </div>
    </section>

    <div class="space-y-3">
      ${orderedCats.length === 0 ? `<div class="ios-card p-5 text-center text-sm font-semibold text-[var(--t-muted)]">這個篩選分類下沒有項目。</div>` : ''}
      ${orderedCats.map((cat) => `
        <section class="ios-card p-4 space-y-2.5">
          <div class="text-sm font-extrabold text-[var(--t-tint-text)] pb-1.5 border-b border-[var(--t-sep)]">
            📌 ${esc(cat)}（${grouped[cat].filter((i) => i.packed).length}/${grouped[cat].length}）
          </div>
          <div class="space-y-2">
            ${grouped[cat].map((item) => `
              <div class="flex items-center justify-between gap-2 py-1">
                <label class="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                  <input type="checkbox" data-action="toggle-packing" data-id="${item.id}" ${item.packed ? 'checked' : ''} class="w-6 h-6 accent-[var(--t-primary)] shrink-0" />
                  <span class="text-sm font-bold leading-snug ${item.packed ? 'line-through text-[var(--t-muted)] opacity-60' : 'text-[var(--t-ink)]'}">${esc(item.name)}</span>
                </label>
                <button type="button" data-action="delete-packing" data-id="${item.id}" class="shrink-0 px-2.5 py-1 rounded-xl bg-[var(--t-danger-bg)] text-[var(--t-danger)] text-xs font-bold">🗑</button>
              </div>
            `).join('')}
          </div>
        </section>
      `).join('')}
    </div>

    <form id="addPackingForm" class="ios-card p-4 space-y-2.5">
      <div class="text-sm font-extrabold text-[var(--t-ink)]">➕ 自由新增攜帶物品</div>
      <div class="grid grid-cols-3 gap-2">
        <input name="name" type="text" placeholder="例：萬用轉接頭、老花眼鏡" required class="col-span-2 px-3 py-2 ios-input text-sm font-semibold" />
        <select name="category" class="px-2 py-2 ios-input text-xs font-bold">
          <option>證件與金錢</option>
          <option>網路與 3C</option>
          <option>冬季衣物與雨具</option>
          <option>衣物與防曬雨具</option>
          <option>藥品與小物</option>
          <option>其他</option>
        </select>
      </div>
      <button type="submit" class="w-full py-3 rounded-2xl kyoto-btn-primary text-sm font-extrabold">✅ 加入行李清單</button>
    </form>
  `;

  modal.classList.remove('hidden');
  document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
  modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };

  box.querySelectorAll('[data-action="packing-filter"]').forEach((btn) => {
    btn.onclick = () => { packingFilter = btn.dataset.filter; openPackingModal(); };
  });

  document.getElementById('resetPackingBtn').onclick = () => {
    trip.packingList.forEach((i) => { i.packed = false; });
    persist();
    openPackingModal();
    showToast('已重置所有行李勾選狀態');
  };

  box.querySelectorAll('[data-action="toggle-packing"]').forEach((chk) => {
    chk.onchange = () => {
      const item = trip.packingList.find((i) => i.id === chk.dataset.id);
      if (item) item.packed = chk.checked;
      persist();
      openPackingModal();
    };
  });

  box.querySelectorAll('[data-action="delete-packing"]').forEach((btn) => {
    btn.onclick = () => {
      trip.packingList = trip.packingList.filter((i) => i.id !== btn.dataset.id);
      persist();
      openPackingModal();
      showToast('已刪除該行李項目');
    };
  });

  document.getElementById('addPackingForm').onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const name = (fd.get('name') || '').trim();
    if (!name) return;
    trip.packingList.push({
      id: 'pk-' + Date.now(),
      category: fd.get('category') || '其他',
      name,
      packed: false
    });
    persist();
    openPackingModal();
    showToast(`✅ 已加入行李清單：${name}`);
  };
}

// --- Helpers: Time Sort, Plain-Text LINE Itinerary, Excel CSV Export, Unified Edit Modal ---
function parseTimeMinutes(timeStr) {
  const m = String(timeStr || '').match(/(\d{1,2})\s*[:：]\s*(\d{2})/);
  if (!m) return 99999;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

async function copyPlainTextItinerary() {
  const trip = getActiveTrip();
  const profile = getActiveProfile();
  const lines = [
    `${profile.flag} ${trip.tripTitle}（${trip.startDate} ～ ${trip.endDate}）`,
    '========================'
  ];
  trip.days.forEach((d) => {
    const cityNames = (d.cities || []).map((ck) => getCityInfo(ck).name).join('・');
    lines.push(`\n📅 Day ${d.dayNumber}｜${d.date}(${d.weekday})【${cityNames}】`);
    if (!d.items || d.items.length === 0) {
      lines.push('  （尚未安排行程）');
    } else {
      d.items.forEach((it) => {
        if (it.flight) {
          const fl = it.flight;
          lines.push(`  ✈️ ${fl.depTime || it.time} ${fl.flightNo} ${fl.airline || ''}（${fl.depAirport} ${fl.depTerminal || ''} → ${fl.arrAirport} ${fl.arrTerminal || ''} ${fl.arrTime || ''}）${fl.bookingRef ? ` [代號:${fl.bookingRef}]` : ''}`);
        } else {
          lines.push(`  • ${it.time} ${it.title}（${it.category}${it.transport ? `｜${it.transport}` : ''}）`);
        }
        if (it.note) lines.push(`     備註：${it.note}`);
      });
    }
  });
  const text = lines.join('\n');
  try {
    await navigator.clipboard.writeText(text);
    showToast('📋 已複製整趟文字行程，可直接貼到 LINE 群組！');
  } catch (_) {
    prompt('請複製以下行程文字：', text);
  }
}

function exportExpensesCsv() {
  const trip = getActiveTrip();
  const cur = getCurrency();
  const csvEsc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [
    ['日期', '花費項目', '分類', '付款方式', '墊付人', '分攤對象', `${cur.name}金額(${cur.code})`, '約合台幣(TWD)'].map(csvEsc).join(',')
  ];
  trip.expenses.forEach((e) => {
    const splitNames = (e.splitBetween && e.splitBetween.length > 0 ? e.splitBetween : [e.paidBy || '我']).join('、');
    rows.push([
      e.date,
      e.title,
      e.category,
      e.payment,
      e.paidBy || '我',
      splitNames,
      e.amountJpy,
      toTwd(e.amountJpy)
    ].map(csvEsc).join(','));
  });
  const totalAmt = trip.expenses.reduce((s, e) => s + (Number(e.amountJpy) || 0), 0);
  rows.push(['合計', '', '', '', '', '', totalAmt, toTwd(totalAmt)].map(csvEsc).join(','));

  // UTF-8 BOM so Microsoft Excel opens Traditional Chinese with zero garbled characters
  const blob = new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `TabiNote-記帳明細-${trip.startDate || 'trip'}.csv`;
  a.click();
  showToast('📊 已下載 Excel 記帳報表 (.csv)');
}

function openEditItemModal(type, id) {
  const modal = document.getElementById('modalOverlay');
  const box = document.getElementById('modalContent');
  const trip = getActiveTrip();
  const profile = getActiveProfile();
  const cur = getCurrency();
  const day = trip.days[ui.selectedDayIdx];

  if (type === 'spot') {
    const item = day.items.find((i) => i.id === id);
    if (!item) return;
    box.innerHTML = `
      <div class="ios-sheet-handle"></div>
      <div class="flex items-center justify-between">
        <h2 class="text-lg font-extrabold text-[var(--t-ink)]">✎ 編輯景點／餐廳</h2>
        <button id="closeModalBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">取消</button>
      </div>
      <form id="editRecordForm" class="ios-card p-4 space-y-3">
        <div class="space-y-1">
          <label class="block text-sm font-bold text-[var(--t-ink)]">地點名稱</label>
          <input name="title" type="text" value="${esc(item.title)}" required class="w-full px-3.5 py-2.5 ios-input font-semibold" />
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <div class="space-y-1">
            <label class="block text-sm font-bold text-[var(--t-ink)]">時間</label>
            <input name="time" type="text" value="${esc(item.time)}" required class="w-full px-3 py-2.5 ios-input font-mono font-bold" />
          </div>
          <div class="space-y-1">
            <label class="block text-sm font-bold text-[var(--t-ink)]">類別</label>
            <select name="category" class="w-full px-3 py-2.5 ios-input font-bold">
              ${['景點', '美食', '購物', '交通', '住宿'].map((c) => `<option ${item.category === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="space-y-1">
          <label class="block text-sm font-bold text-[var(--t-ink)]">交通方式</label>
          <input name="transport" type="text" value="${esc(item.transport || '')}" class="w-full px-3.5 py-2.5 ios-input" />
        </div>
        <div class="space-y-1">
          <label class="block text-sm font-bold text-[var(--t-ink)]">Google 地圖連結（選填）</label>
          <input name="mapsUrl" type="url" value="${esc(item.mapsUrl || '')}" class="w-full px-3.5 py-2.5 ios-input" />
        </div>
        <div class="space-y-1">
          <label class="block text-sm font-bold text-[var(--t-ink)]">提醒備註</label>
          <input name="note" type="text" value="${esc(item.note || '')}" class="w-full px-3.5 py-2.5 ios-input" />
        </div>
        <button type="submit" class="w-full py-3.5 rounded-2xl kyoto-btn-primary text-base font-extrabold">✅ 儲存修改</button>
      </form>
    `;
    modal.classList.remove('hidden');
    document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
    modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
    document.getElementById('editRecordForm').onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      item.title = (fd.get('title') || '').trim();
      item.time = (fd.get('time') || '').trim();
      item.category = fd.get('category');
      item.transport = (fd.get('transport') || '').trim();
      item.mapsUrl = (fd.get('mapsUrl') || '').trim();
      item.note = (fd.get('note') || '').trim();
      modal.classList.add('hidden');
      persist();
      showToast('✅ 已更新景點資料');
    };
    return;
  }

  if (type === 'flight') {
    const item = day.items.find((i) => i.id === id);
    if (!item) return;
    const fl = item.flight || {};
    box.innerHTML = `
      <div class="ios-sheet-handle"></div>
      <div class="flex items-center justify-between">
        <h2 class="text-lg font-extrabold text-[var(--t-ink)]">✎ 編輯機場航班</h2>
        <button id="closeModalBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">取消</button>
      </div>
      <form id="editRecordForm" class="ios-card p-4 space-y-3">
        <div class="grid grid-cols-2 gap-2.5">
          <input name="flightNo" type="text" value="${esc(fl.flightNo || '')}" placeholder="班機號碼" required class="px-3 py-2.5 ios-input font-mono font-bold uppercase" />
          <input name="airline" type="text" value="${esc(fl.airline || '')}" placeholder="航空公司" class="px-3 py-2.5 ios-input font-semibold" />
        </div>
        <div class="grid grid-cols-3 gap-2">
          <input name="depAirport" type="text" value="${esc(fl.depAirport || '')}" placeholder="出發機場" required class="px-2.5 py-2 ios-input text-sm font-bold" />
          <input name="depTerminal" type="text" value="${esc(fl.depTerminal || '')}" placeholder="出發航廈" class="px-2.5 py-2 ios-input text-sm" />
          <input name="depTime" type="text" value="${esc(fl.depTime || item.time)}" placeholder="起飛時間" required class="px-2.5 py-2 ios-input font-mono text-sm font-bold" />
        </div>
        <div class="grid grid-cols-3 gap-2">
          <input name="arrAirport" type="text" value="${esc(fl.arrAirport || '')}" placeholder="抵達機場" required class="px-2.5 py-2 ios-input text-sm font-bold" />
          <input name="arrTerminal" type="text" value="${esc(fl.arrTerminal || '')}" placeholder="抵達航廈" class="px-2.5 py-2 ios-input text-sm" />
          <input name="arrTime" type="text" value="${esc(fl.arrTime || '')}" placeholder="抵達時間" required class="px-2.5 py-2 ios-input font-mono text-sm font-bold" />
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <input name="bookingRef" type="text" value="${esc(fl.bookingRef || '')}" placeholder="訂位代號" class="px-3 py-2 ios-input font-mono font-bold uppercase" />
          <input name="transport" type="text" value="${esc(item.transport || '')}" placeholder="飛行時間" class="px-3 py-2 ios-input text-sm" />
        </div>
        <input name="note" type="text" value="${esc(item.note || '')}" placeholder="報到／行李備註" class="w-full px-3 py-2.5 ios-input text-sm" />
        <button type="submit" class="w-full py-3.5 rounded-2xl kyoto-btn-deep text-base font-extrabold">✅ 儲存航班修改</button>
      </form>
    `;
    modal.classList.remove('hidden');
    document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
    modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
    document.getElementById('editRecordForm').onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const flightNo = (fd.get('flightNo') || '').trim().toUpperCase();
      const airline = (fd.get('airline') || '').trim();
      const depTime = (fd.get('depTime') || '').trim();
      item.time = depTime || item.time;
      item.title = `${flightNo} ${airline}`.trim();
      item.transport = (fd.get('transport') || '').trim();
      item.note = (fd.get('note') || '').trim();
      item.flight = {
        flightNo,
        airline,
        depAirport: (fd.get('depAirport') || '').trim(),
        depTerminal: (fd.get('depTerminal') || '').trim(),
        depTime,
        arrAirport: (fd.get('arrAirport') || '').trim(),
        arrTerminal: (fd.get('arrTerminal') || '').trim(),
        arrTime: (fd.get('arrTime') || '').trim(),
        bookingRef: (fd.get('bookingRef') || '').trim().toUpperCase()
      };
      modal.classList.add('hidden');
      persist();
      showToast('✅ 已更新航班資訊');
    };
    return;
  }

  if (type === 'shopping') {
    const item = trip.shoppingList.find((i) => i.id === id);
    if (!item) return;
    box.innerHTML = `
      <div class="ios-sheet-handle"></div>
      <div class="flex items-center justify-between">
        <h2 class="text-lg font-extrabold text-[var(--t-ink)]">✎ 編輯購買商品</h2>
        <button id="closeModalBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">取消</button>
      </div>
      <form id="editRecordForm" class="ios-card p-4 space-y-3">
        <div class="space-y-1">
          <label class="block text-sm font-bold text-[var(--t-ink)]">商品名稱</label>
          <input name="name" type="text" value="${esc(item.name)}" required class="w-full px-3.5 py-2.5 ios-input font-semibold" />
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <div class="space-y-1">
            <label class="block text-sm font-bold text-[var(--t-ink)]">預估${esc(cur.name)} (${esc(cur.symbol)})</label>
            <input name="price" type="number" step="any" value="${item.targetPriceJpy}" required class="w-full px-3.5 py-2.5 ios-input font-mono font-bold" />
          </div>
          <div class="space-y-1">
            <label class="block text-sm font-bold text-[var(--t-ink)]">預計店家</label>
            <input name="store" type="text" value="${esc(item.store || '')}" class="w-full px-3.5 py-2.5 ios-input" />
          </div>
        </div>
        <div class="space-y-1">
          <label class="block text-sm font-bold text-[var(--t-ink)]">負責人／幫誰買</label>
          <input name="owner" type="text" value="${esc(item.owner || '')}" class="w-full px-3.5 py-2.5 ios-input" />
        </div>
        <button type="submit" class="w-full py-3.5 rounded-2xl kyoto-btn-primary text-base font-extrabold">✅ 儲存商品修改</button>
      </form>
    `;
    modal.classList.remove('hidden');
    document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
    modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
    document.getElementById('editRecordForm').onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      item.name = (fd.get('name') || '').trim();
      item.targetPriceJpy = Number(fd.get('price')) || 0;
      item.store = (fd.get('store') || '').trim();
      item.owner = (fd.get('owner') || '').trim() || trip.currentUser;
      modal.classList.add('hidden');
      persist();
      showToast('✅ 已更新購物項目');
    };
    return;
  }

  if (type === 'expense') {
    const exp = trip.expenses.find((e) => e.id === id);
    if (!exp) return;
    const splitSet = new Set(exp.splitBetween || [exp.paidBy || '我']);
    box.innerHTML = `
      <div class="ios-sheet-handle"></div>
      <div class="flex items-center justify-between">
        <h2 class="text-lg font-extrabold text-[var(--t-ink)]">✎ 編輯消費明細</h2>
        <button id="closeModalBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">取消</button>
      </div>
      <form id="editRecordForm" class="ios-card p-4 space-y-3">
        <div class="grid grid-cols-3 gap-2">
          <input name="date" type="text" value="${esc(exp.date)}" required class="px-3 py-2.5 ios-input font-mono text-sm font-bold" />
          <input name="title" type="text" value="${esc(exp.title)}" required class="col-span-2 px-3 py-2.5 ios-input font-semibold" />
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <div class="space-y-1">
            <label class="block text-sm font-bold text-[var(--t-ink)]">${esc(cur.name)}金額 (${esc(cur.symbol)})</label>
            <input name="amountJpy" type="number" step="any" value="${exp.amountJpy}" required class="w-full px-3 py-2.5 ios-input font-mono font-bold" />
          </div>
          <div class="space-y-1">
            <label class="block text-sm font-bold text-[var(--t-ink)]">分類</label>
            <select name="category" class="w-full px-3 py-2.5 ios-input font-bold">
              ${['美食', '交通', '購物', '住宿', '門票', '伴手禮'].map((c) => `<option ${exp.category === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <select name="payment" class="px-3 py-2.5 ios-input font-bold">
            ${(profile.paymentOptions || ['現金', '信用卡']).map((pm) => `<option ${exp.payment === pm ? 'selected' : ''}>${esc(pm)}</option>`).join('')}
          </select>
          <select name="paidBy" class="px-3 py-2.5 ios-input font-bold">
            ${trip.members.map((m) => `<option value="${esc(m)}" ${m === exp.paidBy ? 'selected' : ''}>${esc(m)}先付</option>`).join('')}
          </select>
        </div>
        <div class="flex flex-wrap items-center gap-2 text-sm font-bold text-[var(--t-ink)]">
          <span>分攤對象：</span>
          ${trip.members.map((m) => `
            <label class="flex items-center gap-1.5 cursor-pointer bg-[var(--t-bg)] px-3 py-1.5 rounded-full">
              <input type="checkbox" name="splitBetween" value="${esc(m)}" ${splitSet.has(m) ? 'checked' : ''} class="w-5 h-5 accent-[var(--t-primary)]" />
              <span>${esc(m)}</span>
            </label>
          `).join('')}
        </div>
        <button type="submit" class="w-full py-3.5 rounded-2xl kyoto-btn-primary text-base font-extrabold">✅ 儲存記帳修改</button>
      </form>
    `;
    modal.classList.remove('hidden');
    document.getElementById('closeModalBtn').onclick = () => modal.classList.add('hidden');
    modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
    document.getElementById('editRecordForm').onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const splitBetween = fd.getAll('splitBetween');
      const paidBy = fd.get('paidBy') || trip.currentUser;
      exp.date = (fd.get('date') || '').trim();
      exp.title = (fd.get('title') || '').trim();
      exp.amountJpy = Number(fd.get('amountJpy')) || 0;
      exp.category = fd.get('category');
      exp.payment = fd.get('payment');
      exp.paidBy = paidBy;
      exp.splitBetween = splitBetween.length > 0 ? splitBetween : [paidBy];
      modal.classList.add('hidden');
      persist();
      showToast('✅ 已更新消費紀錄');
    };
    return;
  }

  if (type === 'hotel') {
    const ht = (trip.hotels || []).find((h) => h.id === id);
    if (!ht) return;
    box.innerHTML = `
      <div class="ios-sheet-handle"></div>
      <div class="flex items-center justify-between">
        <h2 class="text-lg font-extrabold text-[var(--t-ink)]">✎ 編輯住宿飯店</h2>
        <button id="closeModalBtn" type="button" class="text-sm font-bold px-3.5 py-1.5 rounded-full bg-[var(--t-card)] border border-[var(--t-sep)] text-[var(--t-primary)]">返回</button>
      </div>
      <form id="editRecordForm" class="ios-card p-4 space-y-2.5">
        <div class="grid grid-cols-2 gap-2">
          <input name="name" type="text" value="${esc(ht.name)}" placeholder="中文名稱" required class="px-3 py-2 ios-input text-sm font-semibold" />
          <input name="dates" type="text" value="${esc(ht.dates || '')}" placeholder="入住日期" class="px-3 py-2 ios-input text-sm" />
        </div>
        <input name="jpName" type="text" value="${esc(ht.jpName || '')}" placeholder="當地語言／英文飯店名稱" class="w-full px-3 py-2 ios-input text-sm" />
        <input name="address" type="text" value="${esc(ht.address)}" placeholder="當地完整地址" required class="w-full px-3 py-2 ios-input text-sm" />
        <input name="phone" type="tel" value="${esc(ht.phone || '')}" placeholder="飯店電話" class="w-full px-3 py-2 ios-input text-sm font-mono" />
        <button type="submit" class="w-full py-3 rounded-2xl kyoto-btn-primary text-sm font-extrabold">✅ 儲存飯店資料</button>
      </form>
    `;
    modal.classList.remove('hidden');
    document.getElementById('closeModalBtn').onclick = () => openEmergencyModal(null);
    modal.onclick = (e) => { if (e.target === modal) openEmergencyModal(null); };
    document.getElementById('editRecordForm').onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      ht.name = (fd.get('name') || '').trim();
      ht.dates = (fd.get('dates') || '').trim();
      ht.jpName = (fd.get('jpName') || '').trim();
      ht.address = (fd.get('address') || '').trim();
      ht.phone = (fd.get('phone') || '').trim();
      persist();
      openEmergencyModal(null);
      showToast('✅ 已更新飯店資料');
    };
  }
}

// --- Main Render & Event Binding ---
function render() {
  applyFontPreference();
  clampSelectedDay();
  const trip = getActiveTrip();
  const profile = getActiveProfile();

  document.getElementById('headerTripTitle').textContent = `${profile.flag} ${trip.tripTitle}`;
  document.getElementById('headerDateRange').textContent = `📅 ${formatShortRange(trip.startDate, trip.endDate)}（共 ${trip.days.length} 天）`;
  const phraseLabelEl = document.getElementById('phraseBtnLabel');
  if (phraseLabelEl) phraseLabelEl.textContent = profile.phraseLabel || '溝通卡';
  updateHeaderClock();

  const main = document.getElementById('appMain');
  if (ui.activeTab === 'trips') main.innerHTML = renderTrips();
  else if (ui.activeTab === 'itinerary') main.innerHTML = renderItinerary();
  else if (ui.activeTab === 'shopping') main.innerHTML = renderShopping();
  else if (ui.activeTab === 'expenses') main.innerHTML = renderExpenses();
  else if (ui.activeTab === 'nearby') main.innerHTML = renderNearby();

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

  // Trips tab handlers
  const newTripCountrySel = document.getElementById('newTripCountrySelect');
  const newTripCitySel = document.getElementById('newTripCitySelect');
  if (newTripCountrySel && newTripCitySel) {
    newTripCountrySel.onchange = () => {
      newTripCitySel.innerHTML = buildCountryCityOptionsHtml(newTripCountrySel.value);
    };
  }

  main.querySelectorAll('[data-action="switch-trip"]').forEach((btn) => {
    btn.onclick = () => {
      workspace.activeTripId = btn.dataset.id;
      ui.selectedDayIdx = 0;
      ui.selectedNearbyCityKey = null;
      ui.priceKeyword = '';
      ui.activeTab = 'itinerary';
      persist();
      ensureWeatherForSelectedDay();
      showToast(`已切換至「${getActiveTrip().tripTitle}」`);
    };
  });

  main.querySelectorAll('[data-action="delete-trip"]').forEach((btn) => {
    btn.onclick = () => {
      if (workspace.trips.length <= 1) return;
      workspace.trips = workspace.trips.filter((t) => t.id !== btn.dataset.id);
      if (workspace.activeTripId === btn.dataset.id) {
        workspace.activeTripId = workspace.trips[0].id;
        ui.selectedDayIdx = 0;
      }
      persist();
      showToast('已刪除該旅程');
    };
  });

  const editTripForm = document.getElementById('editCurrentTripForm');
  if (editTripForm) {
    editTripForm.onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(editTripForm);
      const startDate = fd.get('startDate');
      const endDate = fd.get('endDate');
      if (endDate < startDate) {
        showToast('⚠️ 回程日期不能早於出發日期');
        return;
      }
      const newCode = (fd.get('currencyCode') || cur.code).trim().toUpperCase();
      trip.tripTitle = fd.get('title').trim();
      trip.startDate = startDate;
      trip.endDate = endDate;
      if (newCode && newCode !== trip.currencyCode) {
        trip.currencyCode = newCode;
        trip.currencySymbol = newCode === 'JPY' ? '¥' : newCode === 'KRW' ? '₩' : newCode === 'THB' ? '฿' : newCode === 'EUR' ? '€' : newCode === 'GBP' ? '£' : `${newCode} `;
        trip.currencyName = newCode;
      }
      trip.budgetJpy = Number(fd.get('budgetJpy')) || trip.budgetJpy;
      trip.days = generateDaysForRange(startDate, endDate, trip.days, trip.days[0]?.cities || [Object.keys(profile.cities)[0]]);
      clampSelectedDay();
      persist();
      ensureWeatherForSelectedDay();
      showToast(`✅ 已更新為 ${formatShortRange(startDate, endDate)}（共 ${trip.days.length} 天）`);
    };
  }

  const createTripForm = document.getElementById('createTripForm');
  if (createTripForm) {
    createTripForm.onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(createTripForm);
      const startDate = fd.get('startDate');
      const endDate = fd.get('endDate');
      if (endDate < startDate) {
        showToast('⚠️ 回程日期不能早於出發日期');
        return;
      }
      const created = createNewTrip({
        countryCode: fd.get('countryCode') || 'JP',
        title: fd.get('title').trim(),
        startDate,
        endDate,
        defaultCity: fd.get('defaultCity')
      });
      workspace.trips.push(created);
      workspace.activeTripId = created.id;
      ui.selectedDayIdx = 0;
      ui.selectedNearbyCityKey = null;
      ui.priceKeyword = '';
      ui.activeTab = 'itinerary';
      persist();
      ensureWeatherForSelectedDay();
      const prof = getCountryProfile(created.countryCode);
      showToast(`🎉 已建立 ${prof.flag}「${created.tripTitle}」`);
    };
  }

  const checkUpdateBtn = document.getElementById('checkAppUpdateBtn');
  if (checkUpdateBtn) {
    checkUpdateBtn.onclick = async () => {
      checkUpdateBtn.textContent = '更新中...';
      try {
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) await reg.update();
        }
      } catch (_) {}
      showToast('🔄 正在載入最新 GitHub 版本...');
      setTimeout(() => window.location.reload(), 400);
    };
  }

  // Universal Edit, Time-Sort, Visited Toggle, LINE Text Copy & CSV Export handlers
  main.querySelectorAll('[data-action="edit-item"]').forEach((btn) => {
    btn.onclick = () => openEditItemModal(btn.dataset.type, btn.dataset.id);
  });

  main.querySelectorAll('[data-action="toggle-spot-done"]').forEach((btn) => {
    btn.onclick = () => {
      const day = trip.days[ui.selectedDayIdx];
      const item = day.items.find((i) => i.id === btn.dataset.id);
      if (!item) return;
      item.done = !item.done;
      persist();
    };
  });

  main.querySelectorAll('[data-action="sort-day-time"]').forEach((btn) => {
    btn.onclick = () => {
      const day = trip.days[ui.selectedDayIdx];
      day.items.sort((a, b) => parseTimeMinutes(a.time) - parseTimeMinutes(b.time));
      persist();
      showToast('↕ 已依時間順序重新排列當日行程');
    };
  });

  main.querySelectorAll('[data-action="copy-text-itinerary"]').forEach((btn) => {
    btn.onclick = copyPlainTextItinerary;
  });

  main.querySelectorAll('[data-action="export-expenses-csv"]').forEach((btn) => {
    btn.onclick = exportExpensesCsv;
  });

  main.querySelectorAll('[data-action="open-trip-manager"]').forEach((btn) => {
    btn.onclick = openTripManagerModal;
  });
  main.querySelectorAll('[data-action="open-city-picker"]').forEach((btn) => {
    btn.onclick = openCityPickerModal;
  });
  main.querySelectorAll('[data-action="remove-day-city"]').forEach((btn) => {
    btn.onclick = () => {
      const day = trip.days[ui.selectedDayIdx];
      if (day.cities.length <= 1) return;
      day.cities = day.cities.filter((c) => c !== btn.dataset.city);
      persist();
    };
  });

  main.querySelectorAll('[data-action="select-day"]').forEach((btn) => {
    btn.onclick = () => {
      ui.selectedDayIdx = Number(btn.dataset.idx);
      ui.selectedNearbyCityKey = null;
      ui.showAddSpot = false;
      render();
      ensureWeatherForSelectedDay();
    };
  });

  const toggleSpotBtn = main.querySelector('[data-action="toggle-add-spot"]');
  if (toggleSpotBtn) {
    toggleSpotBtn.onclick = () => {
      ui.showAddSpot = !ui.showAddSpot;
      if (ui.showAddSpot) ui.showAddFlight = false;
      if (!ui.showAddSpot) ui.pendingSpotPhotos = [];
      render();
    };
  }

  const toggleFlightBtn = main.querySelector('[data-action="toggle-add-flight"]');
  if (toggleFlightBtn) {
    toggleFlightBtn.onclick = () => {
      ui.showAddFlight = !ui.showAddFlight;
      if (ui.showAddFlight) ui.showAddSpot = false;
      render();
    };
  }

  const addFlightForm = document.getElementById('addFlightForm');
  if (addFlightForm) {
    addFlightForm.onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(addFlightForm);
      const flightNo = (fd.get('flightNo') || '').trim().toUpperCase();
      const airline = (fd.get('airline') || '').trim();
      const depAirport = (fd.get('depAirport') || '').trim();
      const depTerminal = (fd.get('depTerminal') || '').trim();
      const depTime = (fd.get('depTime') || '').trim();
      const arrAirport = (fd.get('arrAirport') || '').trim();
      const arrTerminal = (fd.get('arrTerminal') || '').trim();
      const arrTime = (fd.get('arrTime') || '').trim();
      const bookingRef = (fd.get('bookingRef') || '').trim().toUpperCase();

      trip.days[ui.selectedDayIdx].items.unshift({
        id: 'it-fl-' + Date.now(),
        time: depTime || '09:00',
        title: `${flightNo} ${airline}`.trim(),
        category: '航班',
        transport: `${depAirport} → ${arrAirport}`,
        note: (fd.get('note') || '').trim(),
        mapsUrl: '',
        photos: [],
        flight: { flightNo, airline, depAirport, depTerminal, depTime, arrAirport, arrTerminal, arrTime, bookingRef },
        addedBy: trip.currentUser
      });
      ui.showAddFlight = false;
      persist();
      showToast(`✈️ 已加入航班 ${flightNo}！`);
    };
  }

  const newSpotPhotoInput = document.getElementById('newSpotPhotoInput');
  if (newSpotPhotoInput) {
    newSpotPhotoInput.onchange = async (e) => {
      const files = Array.from(e.target.files || []);
      if (files.length === 0) return;
      showToast('正在壓縮照片...');
      for (const f of files.slice(0, 6)) {
        try {
          const dataUrl = await compressImageFile(f);
          ui.pendingSpotPhotos.push(dataUrl);
        } catch (_) {}
      }
      render();
      showToast(`✅ 已選取 ${files.length} 張照片`);
    };
  }

  main.querySelectorAll('[data-action="remove-pending-photo"]').forEach((btn) => {
    btn.onclick = () => { ui.pendingSpotPhotos.splice(Number(btn.dataset.pidx), 1); render(); };
  });

  main.querySelectorAll('[data-action="upload-spot-photo"]').forEach((input) => {
    input.onchange = async (e) => {
      const files = Array.from(e.target.files || []);
      if (files.length === 0) return;
      const day = trip.days[ui.selectedDayIdx];
      const item = day.items.find((i) => i.id === input.dataset.id);
      if (!item) return;
      if (!Array.isArray(item.photos)) item.photos = [];
      showToast('正在處理照片...');
      let added = 0;
      for (const f of files.slice(0, 6)) {
        try {
          const dataUrl = await compressImageFile(f);
          item.photos.push(dataUrl);
          added++;
        } catch (_) {}
      }
      persist();
      if (added > 0) showToast(`📷 已加入 ${added} 張照片到「${item.title}」`);
    };
  });

  main.querySelectorAll('[data-action="view-spot-photo"]').forEach((btn) => {
    btn.onclick = () => {
      const day = trip.days[ui.selectedDayIdx];
      const item = day.items.find((i) => i.id === btn.dataset.id);
      const src = item?.photos?.[Number(btn.dataset.pidx)];
      if (src) openPhotoLightbox(src, item.title);
    };
  });

  main.querySelectorAll('[data-action="delete-spot-photo"]').forEach((btn) => {
    btn.onclick = () => {
      const day = trip.days[ui.selectedDayIdx];
      const item = day.items.find((i) => i.id === btn.dataset.id);
      if (!item || !Array.isArray(item.photos)) return;
      item.photos.splice(Number(btn.dataset.pidx), 1);
      persist();
      showToast('已刪除該照片');
    };
  });

  const mapsUrlInput = document.getElementById('spotMapsUrlInput');
  const titleInput = document.getElementById('spotTitleInput');
  if (mapsUrlInput && titleInput) {
    mapsUrlInput.oninput = () => {
      const extracted = extractPlaceNameFromGoogleMapsUrl(mapsUrlInput.value.trim());
      if (extracted && !titleInput.value.trim()) {
        titleInput.value = extracted;
        showToast(`已從 Google 地圖自動帶入「${extracted}」`);
      }
    };
  }

  const addSpotForm = document.getElementById('addSpotForm');
  if (addSpotForm) {
    addSpotForm.onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(addSpotForm);
      trip.days[ui.selectedDayIdx].items.push({
        id: 'it-' + Date.now(),
        time: fd.get('time'),
        title: fd.get('title'),
        category: fd.get('category'),
        transport: fd.get('transport'),
        note: fd.get('note'),
        mapsUrl: (fd.get('mapsUrl') || '').trim(),
        photos: ui.pendingSpotPhotos.slice(),
        addedBy: trip.currentUser
      });
      ui.pendingSpotPhotos = [];
      ui.showAddSpot = false;
      persist();
      showToast('✅ 已加入行程！點擊綠色按鈕即可導航');
    };
  }

  main.querySelectorAll('[data-action="move-spot"]').forEach((btn) => {
    btn.onclick = () => {
      const items = trip.days[ui.selectedDayIdx].items;
      const idx = Number(btn.dataset.idx);
      const target = idx + Number(btn.dataset.dir);
      if (target < 0 || target >= items.length) return;
      [items[idx], items[target]] = [items[target], items[idx]];
      persist();
    };
  });

  main.querySelectorAll('[data-action="delete-spot"]').forEach((btn) => {
    btn.onclick = () => {
      const day = trip.days[ui.selectedDayIdx];
      day.items = day.items.filter((i) => i.id !== btn.dataset.id);
      persist();
      showToast('已刪除該地點');
    };
  });

  // Shopping handlers
  const kwInput = document.getElementById('priceKeywordInput');
  if (kwInput) {
    kwInput.oninput = () => {
      ui.priceKeyword = kwInput.value;
      render();
      const next = document.getElementById('priceKeywordInput');
      if (next) { next.focus(); next.setSelectionRange(ui.priceKeyword.length, ui.priceKeyword.length); }
    };
  }

  main.querySelectorAll('[data-action="pick-keyword"]').forEach((btn) => {
    btn.onclick = () => { ui.priceKeyword = btn.dataset.kw; render(); };
  });

  const clearKw = main.querySelector('[data-action="clear-keyword"]');
  if (clearKw) clearKw.onclick = () => { ui.priceKeyword = ''; render(); };

  const quickAddSearch = main.querySelector('[data-action="quick-add-from-search"]');
  if (quickAddSearch) {
    quickAddSearch.onclick = () => {
      const resolved = resolveLocalKeyword(ui.priceKeyword);
      if (!resolved.display) return;
      trip.shoppingList.unshift({
        id: 'sh-' + Date.now(),
        name: resolved.display,
        jpKeyword: resolved.local,
        category: resolved.matchedPreset?.category || '購物',
        targetPriceJpy: resolved.matchedPreset?.refPrice || profile.defaultConvAmount || 100,
        store: '待比價',
        bought: false,
        taxFree: true,
        transferred: false,
        owner: trip.currentUser
      });
      persist();
      showToast(`已加入購買清單：${resolved.display}`);
    };
  }

  const toggleShopBtn = main.querySelector('[data-action="toggle-add-shopping"]');
  if (toggleShopBtn) toggleShopBtn.onclick = () => { ui.showAddShopping = !ui.showAddShopping; render(); };

  const addShopForm = document.getElementById('addShoppingForm');
  if (addShopForm) {
    addShopForm.onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(addShopForm);
      const name = fd.get('name');
      trip.shoppingList.unshift({
        id: 'sh-' + Date.now(),
        name,
        jpKeyword: resolveLocalKeyword(name).local,
        category: '購物',
        targetPriceJpy: Number(fd.get('price')) || 0,
        store: fd.get('store') || '當地通路',
        bought: false,
        taxFree: true,
        transferred: false,
        owner: trip.currentUser
      });
      ui.showAddShopping = false;
      persist();
      showToast('✅ 已新增至購買清單');
    };
  }

  main.querySelectorAll('[data-action="toggle-bought"]').forEach((chk) => {
    chk.onchange = () => {
      const item = trip.shoppingList.find((i) => i.id === chk.dataset.id);
      if (item) item.bought = chk.checked;
      persist();
    };
  });

  main.querySelectorAll('[data-action="delete-shopping"]').forEach((btn) => {
    btn.onclick = () => {
      trip.shoppingList = trip.shoppingList.filter((i) => i.id !== btn.dataset.id);
      persist();
    };
  });

  main.querySelectorAll('[data-action="transfer-expense"]').forEach((btn) => {
    btn.onclick = () => {
      const item = trip.shoppingList.find((i) => i.id === btn.dataset.id);
      if (!item || item.transferred) return;
      item.transferred = true;
      trip.expenses.push({
        id: 'ex-' + Date.now(),
        date: trip.days[ui.selectedDayIdx].date,
        title: item.name,
        category: '購物',
        amountJpy: Number(item.targetPriceJpy) || 0,
        payment: '信用卡',
        paidBy: trip.currentUser,
        splitBetween: [trip.currentUser]
      });
      persist();
      showToast(`✅ 已將「${item.name}」轉入記帳`);
    };
  });

  // Expense & Multi-Currency handlers
  const refreshRateBtn = main.querySelector('[data-action="refresh-rate"]');
  if (refreshRateBtn) {
    refreshRateBtn.onclick = async () => {
      refreshRateBtn.textContent = '更新中...';
      const live = await fetchLiveRateToTwd(cur.code);
      if (live) {
        trip.exchangeRate = live.rate;
        trip.rateUpdatedAt = live.updatedAt;
        persist();
        showToast(`✅ 最新匯率：1 ${cur.code} = 台幣 ${live.rate}`);
      } else {
        render();
        showToast('目前離線，保留原本匯率');
      }
    };
  }

  const rateInput = document.getElementById('rateInput');
  if (rateInput) {
    rateInput.onchange = () => {
      const v = parseFloat(rateInput.value);
      if (v > 0) { trip.exchangeRate = v; persist(); }
    };
  }

  const convLocal = document.getElementById('convLocal');
  const convTwd = document.getElementById('convTwd');
  const taxText = document.getElementById('taxFreeCalcText');
  if (convLocal && convTwd && taxText) {
    const tfRate = profile.taxFreeRate || 0;
    const updateTaxPreview = (amtVal) => {
      if (tfRate > 0) {
        const tf = Math.round(amtVal / (1 + tfRate / 100));
        taxText.textContent = `退稅約 ${tfRate}% 參考價：${cur.symbol}${fmt(tf)} ≈ 台幣 $${fmt(toTwd(tf))}`;
      }
    };
    convLocal.oninput = () => {
      const v = parseFloat(convLocal.value) || 0;
      convTwd.value = toTwd(v);
      updateTaxPreview(v);
    };
    convTwd.oninput = () => {
      const v = parseFloat(convTwd.value) || 0;
      const localVal = Number((v / trip.exchangeRate).toFixed(trip.exchangeRate >= 10 ? 2 : 0));
      convLocal.value = localVal;
      updateTaxPreview(localVal);
    };
  }

  const addExpForm = document.getElementById('addExpenseForm');
  if (addExpForm) {
    addExpForm.onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(addExpForm);
      const splitBetween = fd.getAll('splitBetween');
      const paidBy = fd.get('paidBy') || trip.currentUser;
      const amount = Number(fd.get('amountJpy')) || 0;
      trip.expenses.push({
        id: 'ex-' + Date.now(),
        date: trip.days[ui.selectedDayIdx].date,
        title: fd.get('title'),
        category: fd.get('category'),
        amountJpy: amount,
        payment: fd.get('payment'),
        paidBy,
        splitBetween: splitBetween.length > 0 ? splitBetween : [paidBy]
      });
      persist();
      showToast(`✅ 已記帳 ${cur.symbol}${fmt(amount)}（台幣約 $${fmt(toTwd(amount))}）`);
    };
  }

  main.querySelectorAll('[data-action="delete-expense"]').forEach((btn) => {
    btn.onclick = () => {
      trip.expenses = trip.expenses.filter((e) => e.id !== btn.dataset.id);
      persist();
    };
  });

  // Nearby handlers
  main.querySelectorAll('[data-action="select-nearby-city"]').forEach((btn) => {
    btn.onclick = () => { ui.selectedNearbyCityKey = btn.dataset.city; render(); };
  });

  main.querySelectorAll('[data-action="nearby-filter"]').forEach((btn) => {
    btn.onclick = () => { ui.nearbyFilter = btn.dataset.cat; render(); };
  });

  const openOnlyChk = document.getElementById('openOnlyCheckbox');
  if (openOnlyChk) {
    openOnlyChk.onchange = () => { ui.nearbyOpenOnly = openOnlyChk.checked; render(); };
  }

  main.querySelectorAll('[data-action="add-nearby-spot"]').forEach((btn) => {
    btn.onclick = () => {
      const day = trip.days[ui.selectedDayIdx];
      const list = profile.nearbyPresets?.[btn.dataset.city] || Object.values(profile.nearbyPresets || {})[0] || [];
      const place = list.find((p) => p.id === btn.dataset.id);
      if (!place) return;
      day.items.push({
        id: 'it-' + Date.now(),
        time: '彈性',
        title: place.name,
        category: place.type === '餐廳' || place.type === '咖啡' ? '美食' : place.type,
        transport: `走路約 ${place.walkMin} 分鐘 (${place.distance})`,
        note: `⭐ ${place.rating} 分 · ${place.price}`,
        mapsUrl: '',
        photos: [],
        addedBy: trip.currentUser
      });
      persist();
      showToast(`✅ 已加入第 ${day.dayNumber} 天行程：${place.name}`);
    };
  });
}

// --- Bootstrapping ---
document.querySelectorAll('.nav-btn').forEach((btn) => {
  btn.onclick = () => {
    ui.activeTab = btn.dataset.tab;
    render();
    if (ui.activeTab === 'itinerary') ensureWeatherForSelectedDay();
  };
});

document.getElementById('openTripManagerBtn').onclick = openTripManagerModal;
document.getElementById('openCollabBtn').onclick = openCollabModal;
document.getElementById('openPhraseBtn').onclick = () => openPhraseModal(null);
document.getElementById('openTicketsBtn').onclick = openTicketsModal;
document.getElementById('openEmergencyBtn').onclick = () => openEmergencyModal(null);
document.getElementById('openPackingBtn').onclick = openPackingModal;

// Tap the local clock pill to cycle Auto (by local day/night) -> Day -> Night preview
document.getElementById('headerTimeStrip').onclick = () => {
  const order = ['auto', 'day', 'night'];
  const next = order[(order.indexOf(ui.themeOverride) + 1) % order.length];
  ui.themeOverride = next;
  localStorage.setItem(THEME_MODE_KEY, next);
  const { pal } = applyDynamicTheme();
  updateHeaderClock();
  const label = next === 'auto'
    ? `自動依當地時間切換（目前：${pal.name}）`
    : next === 'day'
      ? `☀️ 已切換日間主題（${pal.name}）`
      : `🌙 已切換夜間主題（${pal.name}）`;
  showToast(label);
};

document.getElementById('fontSizeToggleBtn').onclick = () => {
  ui.isXLargeFont = !ui.isXLargeFont;
  localStorage.setItem(FONT_PREF_KEY, ui.isXLargeFont ? '1' : '0');
  applyFontPreference();
  showToast(ui.isXLargeFont ? '已開啟「放大文字」模式' : '已恢復「標準文字」模式');
};

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  ui.deferredInstallPrompt = e;
  const installBtn = document.getElementById('installPwaBtn');
  installBtn.classList.remove('hidden');
  installBtn.onclick = async () => {
    if (!ui.deferredInstallPrompt) return;
    ui.deferredInstallPrompt.prompt();
    await ui.deferredInstallPrompt.userChoice;
    ui.deferredInstallPrompt = null;
    installBtn.classList.add('hidden');
  };
});

if ('serviceWorker' in navigator) {
  let reloadingForSwUpdate = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloadingForSwUpdate) return;
    reloadingForSwUpdate = true;
    window.location.reload();
  });

  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
      // Check for GitHub Pages updates whenever the iPhone PWA returns from background
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          reg.update().catch(() => {});
        }
      });
      if (reg.waiting) {
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
      reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            installing.postMessage({ type: 'SKIP_WAITING' });
          }
        });
      });
    } catch (_) {}
  });
}

render();
ensureWeatherForSelectedDay();
setInterval(updateHeaderClock, 30000);
collab.startCloudPolling(() => workspace.updatedAt);
if (loaded.importedFromLink) {
  showToast('✅ 已成功載入家人分享的旅程！');
}
