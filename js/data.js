// Multi-Trip, Multi-Country & Multi-City Data Layer for TabiNote PWA
import { COUNTRY_PROFILES, getCountryProfile, getThemePalette, createPackingListForTrip } from './countries.js';

export { COUNTRY_PROFILES, getCountryProfile, getThemePalette, createPackingListForTrip };

export const JAPAN_CITIES = COUNTRY_PROFILES.JP.cities;
export const PRICE_SEARCH_PLATFORMS = COUNTRY_PROFILES.JP.pricePlatforms;
export const JAPAN_PHRASE_CARDS = COUNTRY_PROFILES.JP.phrases;
export const NEARBY_PRESETS = COUNTRY_PROFILES.JP.nearbyPresets;

export function createDefaultWinterPackingList() {
  return createPackingListForTrip('JP', '2026-12-15');
}

export function getCitiesForCountry(countryCode = 'JP', customCities = {}) {
  const profile = getCountryProfile(countryCode);
  return { ...profile.cities, ...customCities };
}

export function getAllCitiesMap(customCities = {}, countryCode = 'JP') {
  return getCitiesForCountry(countryCode, customCities);
}

export function formatShortRange(startDate, endDate) {
  if (!startDate || !endDate) return '';
  const [, sm, sd] = startDate.split('-');
  const [, em, ed] = endDate.split('-');
  return `${Number(sm)}/${Number(sd)}–${Number(em)}/${Number(ed)}`;
}

// Generate day objects for any YYYY-MM-DD range while preserving existing day plans
export function generateDaysForRange(startDate, endDate, existingDays = [], defaultCities = ['tokyo']) {
  const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) {
    return existingDays;
  }

  const diffDays = Math.min(60, Math.round((end - start) / (24 * 60 * 60 * 1000)) + 1);
  const result = [];

  for (let i = 0; i < diffDays; i++) {
    const cur = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
    const yyyy = cur.getFullYear();
    const mm = String(cur.getMonth() + 1).padStart(2, '0');
    const dd = String(cur.getDate()).padStart(2, '0');
    const iso = `${yyyy}-${mm}-${dd}`;
    const prev = existingDays[i];

    let cities = defaultCities.slice();
    if (prev) {
      if (Array.isArray(prev.cities) && prev.cities.length > 0) cities = prev.cities.slice();
      else if (prev.cityKey) cities = [prev.cityKey];
    }

    result.push({
      id: prev?.id || `day-${Date.now()}-${i + 1}`,
      dayNumber: i + 1,
      isoDate: iso,
      date: `${cur.getMonth() + 1}/${cur.getDate()}`,
      weekday: weekdays[cur.getDay()],
      cities,
      items: prev?.items ? prev.items.slice() : []
    });
  }

  return result;
}

export function createNewTrip({
  title,
  countryCode = 'JP',
  startDate,
  endDate,
  budgetJpy,
  defaultCity
}) {
  const profile = getCountryProfile(countryCode);
  const firstCityKey = defaultCity && profile.cities[defaultCity]
    ? defaultCity
    : Object.keys(profile.cities)[0] || 'tokyo';
  const dh = profile.defaultHotel;

  return {
    id: `trip-${Date.now()}`,
    countryCode: profile.code,
    currencyCode: profile.currencyCode,
    currencySymbol: profile.currencySymbol,
    currencyName: profile.currencyName,
    tripTitle: title || `${profile.name}自由行`,
    startDate,
    endDate,
    exchangeRate: profile.defaultRateTwd,
    rateUpdatedAt: null,
    budgetJpy: Number(budgetJpy) || profile.defaultBudget,
    members: ['我', '旅伴 A'],
    currentUser: '我',
    days: generateDaysForRange(startDate, endDate, [], [firstCityKey]),
    shoppingList: [],
    expenses: [],
    tickets: profile.defaultTickets.map((t, idx) => ({ ...t, id: `tk-${Date.now()}-${idx}` })),
    hotels: [
      {
        id: `ht-${Date.now()}`,
        name: dh.name,
        jpName: dh.jpName,
        address: dh.address,
        phone: dh.phone,
        dates: formatShortRange(startDate, endDate)
      }
    ],
    emergencyInfo: { familyContact: '', insuranceNote: '' },
    packingList: createPackingListForTrip(profile.code, startDate)
  };
}

export function createBlankTrip({
  title = '我的新旅程',
  countryCode = 'JP',
  startDate = '',
  endDate = '',
  currentUser = '我'
} = {}) {
  const profile = getCountryProfile(countryCode);
  const today = new Date();
  const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const sDate = startDate || fmt(today);
  const eDate = endDate || fmt(new Date(today.getTime() + 2 * 24 * 60 * 60 * 1000));
  const firstCityKey = Object.keys(profile.cities)[0] || 'tokyo';
  const me = String(currentUser || '').trim() || '我';

  return {
    id: `trip-${Date.now()}`,
    countryCode: profile.code,
    currencyCode: profile.currencyCode,
    currencySymbol: profile.currencySymbol,
    currencyName: profile.currencyName,
    tripTitle: title,
    startDate: sDate,
    endDate: eDate,
    exchangeRate: profile.defaultRateTwd,
    rateUpdatedAt: null,
    budgetJpy: 0,
    members: [me],
    currentUser: me,
    days: generateDaysForRange(sDate, eDate, [], [firstCityKey]),
    shoppingList: [],
    expenses: [],
    tickets: [],
    hotels: [],
    emergencyInfo: { familyContact: '', insuranceNote: '' },
    packingList: []
  };
}

export function createDefaultJapanWinterTrip() {
  const days = generateDaysForRange('2026-12-15', '2026-12-30', [], ['tokyo']);
  const cityPlan = [
    ['tokyo'], ['tokyo'], ['tokyo', 'kawaguchiko'], ['tokyo'], ['tokyo', 'yokohama'], ['tokyo'],
    ['tokyo', 'kyoto'], ['kyoto'], ['kyoto', 'uji'], ['kyoto', 'nara'], ['osaka'], ['osaka', 'kobe'],
    ['osaka'], ['osaka'], ['osaka'], ['osaka']
  ];
  days.forEach((d, idx) => {
    if (cityPlan[idx]) d.cities = cityPlan[idx];
  });

  days[0].items = [
    {
      id: 'it-flight-out',
      time: '08:50',
      title: 'BR198 長榮航空（去程航班）',
      category: '航班',
      transport: '飛行約 3 小時 25 分',
      note: '建議 06:20 抵達桃園二航廈報到｜託運行李 23kg',
      mapsUrl: '',
      photos: [],
      flight: {
        flightNo: 'BR198',
        airline: '長榮航空',
        depAirport: 'TPE 桃園機場',
        depTerminal: '第 2 航廈',
        depTime: '08:50',
        arrAirport: 'NRT 東京成田',
        arrTerminal: '第 1 航廈',
        arrTime: '13:15',
        bookingRef: 'ABC123'
      },
      addedBy: '我'
    },
    { id: 'it-1', time: '14:00', title: '成田機場 → 新宿站', category: '交通', transport: "N'EX 成田特快 · 80 分", note: '已劃位第 6 車廂', mapsUrl: '', photos: [], addedBy: '我' },
    { id: 'it-2', time: '16:00', title: '新宿飯店 Check-in', category: '住宿', transport: '步行 · 7 分', note: '寄放行李後輕裝出門', mapsUrl: '', photos: [], addedBy: '我' },
    { id: 'it-3', time: '17:30', title: '東京都廳南展望室', category: '景點', transport: '步行 · 12 分', note: '免費看東京夕陽與夜景', mapsUrl: '', photos: [], addedBy: '旅伴 A' },
    { id: 'it-4', time: '19:30', title: '思出橫丁 串燒晚餐', category: '美食', transport: '步行 · 10 分', note: '現金為主，先準備零錢', mapsUrl: '', photos: [], addedBy: '我' }
  ];
  days[15].items = [
    {
      id: 'it-flight-ret',
      time: '17:45',
      title: 'BR129 長榮航空（回程航班）',
      category: '航班',
      transport: '飛行約 3 小時 20 分',
      note: '建議 15:00 前抵達關西機場第一航廈辦理退稅與報到',
      mapsUrl: '',
      photos: [],
      flight: {
        flightNo: 'BR129',
        airline: '長榮航空',
        depAirport: 'KIX 大阪關西',
        depTerminal: '第 1 航廈',
        depTime: '17:45',
        arrAirport: 'TPE 桃園機場',
        arrTerminal: '第 2 航廈',
        arrTime: '20:05',
        bookingRef: 'ABC123'
      },
      addedBy: '我'
    }
  ];
  days[1].items = [
    { id: 'it-5', time: '09:30', title: '淺草寺・雷門', category: '景點', transport: '銀座線 · 28 分', note: '先拍雷門與仲見世通', mapsUrl: '', addedBy: '我' },
    { id: 'it-6', time: '12:00', title: '淺草今半 壽喜燒午餐', category: '美食', transport: '步行 · 6 分', note: '午間套餐較划算', mapsUrl: '', addedBy: '旅伴 A' },
    { id: 'it-7', time: '14:30', title: '東京晴空塔 & 商店街', category: '購物', transport: '東武晴空塔線 · 10 分', note: '室內逛街雨天備案', mapsUrl: '', addedBy: '我' }
  ];
  days[2].items = [
    { id: 'it-8', time: '08:30', title: '新宿高速巴士總站出發', category: '交通', transport: '高速巴士 · 110 分', note: '提早 15 分鐘至 4F 乘車', mapsUrl: '', addedBy: '我' },
    { id: 'it-9', time: '11:00', title: '天上山公園纜車', category: '景點', transport: '周遊巴士紅線 · 15 分', note: '俯瞰河口湖與富士山全景', mapsUrl: '', addedBy: '旅伴 A' },
    { id: 'it-10', time: '13:00', title: 'ほうとう不動 餺飥麵', category: '美食', transport: '步行 · 8 分', note: '冬季必吃熱味噌南瓜寬麵', mapsUrl: '', addedBy: '我' }
  ];

  return {
    id: 'trip-2026-winter',
    countryCode: 'JP',
    currencyCode: 'JPY',
    currencySymbol: '¥',
    currencyName: '日幣',
    tripTitle: '2026 日本冬季 16 天',
    startDate: '2026-12-15',
    endDate: '2026-12-30',
    exchangeRate: 0.215,
    rateUpdatedAt: null,
    budgetJpy: 220000,
    members: ['我', '旅伴 A'],
    currentUser: '我',
    days,
    shoppingList: [
      { id: 'sh-1', name: '合利他命 EX Plus (270錠)', jpKeyword: 'アリナミンEXプラス', category: '藥妝', targetPriceJpy: 5980, store: '大國藥妝', bought: false, taxFree: true, transferred: false, owner: '我' },
      { id: 'sh-2', name: 'EVE Quick 頭痛藥 DX (40錠)', jpKeyword: 'イブクイック頭痛薬DX', category: '藥妝', targetPriceJpy: 1280, store: '松本清', bought: true, taxFree: true, transferred: false, owner: '旅伴 A' },
      { id: 'sh-3', name: '白色戀人 12入 (幫同事代購)', jpKeyword: '白い恋人 12枚入', category: '伴手禮', targetPriceJpy: 1036, store: '機場免稅', bought: false, taxFree: true, transferred: false, owner: '我' }
    ],
    expenses: [
      { id: 'ex-1', date: '12/15', title: "N'EX 成田特快來回票 (2人)", category: '交通', amountJpy: 10000, payment: '信用卡', paidBy: '我', splitBetween: ['我', '旅伴 A'] },
      { id: 'ex-2', date: '12/15', title: '思出橫丁 串燒晚餐', category: '美食', amountJpy: 5400, payment: '現金', paidBy: '旅伴 A', splitBetween: ['我', '旅伴 A'] },
      { id: 'ex-3', date: '12/16', title: '淺草今半 午間壽喜燒', category: '美食', amountJpy: 11200, payment: '信用卡', paidBy: '我', splitBetween: ['我', '旅伴 A'] }
    ],
    tickets: [
      { id: 'tk-1', title: 'Visit Japan Web 入境 QR Code', category: '入境通關', note: '抵達日本過海關時直接點開放大出示', image: '' },
      { id: 'tk-2', title: '日本 eSIM / 網卡設定說明', category: '網路通訊', note: '下飛機連機場 Wi-Fi 啟用', image: '' }
    ],
    hotels: [
      { id: 'ht-1', name: '新宿王子大飯店', jpName: '新宿プリンスホテル', address: '東京都新宿区歌舞伎町1-30-1', phone: '03-3205-1111', dates: '12/15–12/21' },
      { id: 'ht-2', name: '京阪京都格蘭德飯店', jpName: 'ホテル京阪 京都グランデ', address: '京都市南区東九条西山王町31', phone: '075-671-8909', dates: '12/21–12/25' }
    ],
    emergencyInfo: { familyContact: '', insuranceNote: '' },
    packingList: createPackingListForTrip('JP', '2026-12-15')
  };
}

export function createInitialWorkspaceState() {
  const defaultTrip = createDefaultJapanWinterTrip();
  return {
    version: 2,
    activeTripId: defaultTrip.id,
    customCities: {},
    trips: [defaultTrip],
    updatedAt: Date.now()
  };
}

// Seamlessly migrate v1/v2 saved state and ensure country fields exist
export function normalizeWorkspaceState(raw) {
  if (!raw || typeof raw !== 'object') return createInitialWorkspaceState();

  const normalizeTrip = (t) => {
    const profile = getCountryProfile(t.countryCode || 'JP');
    const firstCity = Object.keys(profile.cities)[0] || 'tokyo';
    t.countryCode = profile.code;
    t.currencyCode = t.currencyCode || profile.currencyCode;
    t.currencySymbol = t.currencySymbol || profile.currencySymbol;
    t.currencyName = t.currencyName || profile.currencyName;
    t.members = Array.isArray(t.members) && t.members.length > 0 ? t.members : ['我', '旅伴 A'];
    t.currentUser = t.currentUser || t.members[0];
    t.days = (t.days || []).map((d) => ({
      ...d,
      cities: Array.isArray(d.cities) && d.cities.length > 0 ? d.cities : [d.cityKey || firstCity],
      items: Array.isArray(d.items)
        ? d.items.map((it) => ({ ...it, photos: Array.isArray(it.photos) ? it.photos : [] }))
        : []
    }));
    t.shoppingList = Array.isArray(t.shoppingList) ? t.shoppingList : [];
    t.expenses = Array.isArray(t.expenses)
      ? t.expenses.map((e) => ({
          ...e,
          splitBetween: Array.isArray(e.splitBetween) && e.splitBetween.length > 0 ? e.splitBetween : [e.paidBy || t.currentUser]
        }))
      : [];
    if (!Array.isArray(t.tickets)) {
      t.tickets = profile.defaultTickets.map((tk, i) => ({ ...tk, id: `tk-mig-${i}` }));
    }
    if (!Array.isArray(t.hotels)) {
      const dh = profile.defaultHotel;
      t.hotels = [{ id: 'ht-mig-1', name: dh.name, jpName: dh.jpName, address: dh.address, phone: dh.phone, dates: formatShortRange(t.startDate, t.endDate) }];
    }
    if (!t.emergencyInfo || typeof t.emergencyInfo !== 'object') {
      t.emergencyInfo = { familyContact: '', insuranceNote: '' };
    }
    if (!Array.isArray(t.packingList)) {
      t.packingList = createPackingListForTrip(profile.code, t.startDate);
    }
    return t;
  };

  if (raw.version === 2 && Array.isArray(raw.trips) && raw.trips.length > 0) {
    raw.customCities = raw.customCities || {};
    raw.deletedIds = raw.deletedIds && typeof raw.deletedIds === 'object' ? raw.deletedIds : {};
    raw.trips = raw.trips.map(normalizeTrip);
    if (!raw.trips.some((t) => t.id === raw.activeTripId)) {
      raw.activeTripId = raw.trips[0].id;
    }
    return raw;
  }

  if (Array.isArray(raw.days)) {
    const migratedTrip = normalizeTrip({
      id: 'trip-migrated',
      countryCode: 'JP',
      tripTitle: raw.tripTitle || '2026 日本冬季 16 天',
      startDate: raw.startDate || '2026-12-15',
      endDate: raw.endDate || '2026-12-30',
      exchangeRate: raw.exchangeRate || 0.215,
      rateUpdatedAt: raw.rateUpdatedAt || null,
      budgetJpy: raw.budgetJpy || 220000,
      members: raw.members || ['我', '旅伴 A'],
      currentUser: raw.currentUser || '我',
      days: raw.days,
      shoppingList: raw.shoppingList || [],
      expenses: raw.expenses || []
    });
    return {
      version: 2,
      activeTripId: migratedTrip.id,
      customCities: {},
      trips: [migratedTrip],
      deletedIds: {},
      updatedAt: raw.updatedAt || Date.now()
    };
  }

  return createInitialWorkspaceState();
}
