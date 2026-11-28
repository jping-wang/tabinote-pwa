// Multi-Trip & Multi-City Data Layer for TabiNote PWA

export const JAPAN_CITIES = {
  tokyo: { name: '東京', lat: 35.6762, lng: 139.6503, query: 'Tokyo' },
  yokohama: { name: '橫濱', lat: 35.4437, lng: 139.6380, query: 'Yokohama' },
  kamakura: { name: '鎌倉', lat: 35.3192, lng: 139.5467, query: 'Kamakura' },
  kawaguchiko: { name: '河口湖', lat: 35.5171, lng: 138.7518, query: 'Kawaguchiko' },
  hakone: { name: '箱根', lat: 35.2324, lng: 139.1069, query: 'Hakone' },
  karuizawa: { name: '輕井澤', lat: 36.3489, lng: 138.5968, query: 'Karuizawa' },
  nikko: { name: '日光', lat: 36.7199, lng: 139.6982, query: 'Nikko' },
  kyoto: { name: '京都', lat: 35.0116, lng: 135.7681, query: 'Kyoto' },
  uji: { name: '宇治', lat: 34.8843, lng: 135.7998, query: 'Uji' },
  osaka: { name: '大阪', lat: 34.6937, lng: 135.5023, query: 'Osaka' },
  nara: { name: '奈良', lat: 34.6851, lng: 135.8048, query: 'Nara' },
  kobe: { name: '神戶', lat: 34.6901, lng: 135.1956, query: 'Kobe' },
  nagoya: { name: '名古屋', lat: 35.1815, lng: 136.9066, query: 'Nagoya' },
  kanazawa: { name: '金澤', lat: 36.5613, lng: 136.6562, query: 'Kanazawa' },
  takayama: { name: '高山', lat: 36.1461, lng: 137.2522, query: 'Takayama' },
  sapporo: { name: '札幌', lat: 43.0618, lng: 141.3545, query: 'Sapporo' },
  otaru: { name: '小樽', lat: 43.1907, lng: 140.9947, query: 'Otaru' },
  hakodate: { name: '函館', lat: 41.7687, lng: 140.7288, query: 'Hakodate' },
  fukuoka: { name: '福岡', lat: 33.5902, lng: 130.4017, query: 'Fukuoka' },
  hiroshima: { name: '廣島', lat: 34.3853, lng: 132.4553, query: 'Hiroshima' },
  okinawa: { name: '沖繩那霸', lat: 26.2124, lng: 127.6809, query: 'Naha Okinawa' }
};

export const PRICE_SEARCH_PLATFORMS = [
  {
    id: 'kakaku',
    name: '価格.com (Kakaku)',
    badge: '比價首選',
    desc: '日本最大比價網，查電器、相機、藥妝最低價',
    buildUrl: (q) => `https://kakaku.com/search_results/${encodeURIComponent(q)}/`
  },
  {
    id: 'amazon',
    name: 'Amazon JP',
    badge: '基準售價',
    desc: '快速確認日本標準市價與買家評價',
    buildUrl: (q) => `https://www.amazon.co.jp/s?k=${encodeURIComponent(q)}`
  },
  {
    id: 'rakuten',
    name: '樂天市場 JP',
    badge: '藥妝伴手禮',
    desc: '日本藥妝、零食與日用品常見通路價格',
    buildUrl: (q) => `https://search.rakuten.co.jp/search/mall/${encodeURIComponent(q)}/`
  },
  {
    id: 'yahoo',
    name: 'Yahoo! Shopping JP',
    badge: '綜合商城',
    desc: '日本在地商城即時售價查詢',
    buildUrl: (q) => `https://shopping.yahoo.co.jp/search?p=${encodeURIComponent(q)}`
  },
  {
    id: 'google',
    name: 'Google 購物 (日本)',
    badge: '跨店快搜',
    desc: '一次瀏覽唐吉訶德、BicCamera、松本清價格',
    buildUrl: (q) => `https://www.google.co.jp/search?tbm=shop&hl=ja&gl=jp&q=${encodeURIComponent(q)}`
  }
];

export const ZH_TO_JP_KEYWORDS = [
  { zh: '合利他命', jp: 'アリナミンEXプラス', category: '藥妝', refJpy: 5980 },
  { zh: 'EVE 頭痛藥', jp: 'イブクイック頭痛薬DX', category: '藥妝', refJpy: 1280 },
  { zh: '休足時間', jp: '休足時間 18枚', category: '藥妝', refJpy: 580 },
  { zh: '大正百保能', jp: 'パブロンゴールドA', category: '藥妝', refJpy: 1380 },
  { zh: '龍角散', jp: '龍角散ダイレクト', category: '藥妝', refJpy: 680 },
  { zh: '白色戀人', jp: '白い恋人 12枚入', category: '伴手禮', refJpy: 1036 },
  { zh: 'Switch OLED', jp: 'Nintendo Switch 有機EL', category: '電器', refJpy: 34527 },
  { zh: 'Sony XM5', jp: 'SONY WH-1000XM5', category: '電器', refJpy: 46800 }
];

export const NEARBY_PRESETS = {
  tokyo: [
    { id: 'n1', name: 'AFURI 新宿 柚子鹽拉麵', type: '餐廳', distance: '280m', walkMin: 4, rating: 4.4, price: '¥1,200–1,600', openNow: true, tag: '人氣拉麵' },
    { id: 'n2', name: 'Blue Bottle Coffee 新宿', type: '咖啡', distance: '350m', walkMin: 5, rating: 4.3, price: '¥650–1,000', openNow: true, tag: '手沖咖啡' },
    { id: 'n3', name: '大國藥妝 新宿西口店', type: '藥妝', distance: '190m', walkMin: 3, rating: 4.1, price: '滿 ¥5,000 免稅', openNow: true, tag: '中文店員' },
    { id: 'n4', name: '敘敘苑 燒肉 新宿小田急店', type: '餐廳', distance: '420m', walkMin: 6, rating: 4.5, price: '¥4,000–8,000', openNow: true, tag: '景觀燒肉' }
  ],
  kawaguchiko: [
    { id: 'n6', name: 'ほうとう不動 河口湖北本店', type: '餐廳', distance: '450m', walkMin: 6, rating: 4.4, price: '¥1,200–1,500', openNow: true, tag: '必吃餺飥麵' },
    { id: 'n7', name: '富士山全景纜車 天上山公園', type: '景點', distance: '600m', walkMin: 8, rating: 4.5, price: '來回 ¥1,000', openNow: true, tag: '富士山絕景' },
    { id: 'n8', name: 'FUJIYAMA COOKIE 伴手禮店', type: '咖啡', distance: '520m', walkMin: 7, rating: 4.3, price: '¥800–1,600', openNow: true, tag: '富士山餅乾' }
  ],
  kyoto: [
    { id: 'n9', name: '% Arabica 京都東山店', type: '咖啡', distance: '300m', walkMin: 4, rating: 4.4, price: '¥600–900', openNow: true, tag: '八坂塔打卡' },
    { id: 'n10', name: '名代豬排 かつくら 四條寺町店', type: '餐廳', distance: '400m', walkMin: 5, rating: 4.5, price: '¥1,800–2,600', openNow: true, tag: '京都必吃' },
    { id: 'n11', name: '錦市場 商店街', type: '景點', distance: '250m', walkMin: 3, rating: 4.3, price: '免費入場', openNow: true, tag: '京都廚房' }
  ],
  osaka: [
    { id: 'n12', name: '一蘭拉麵 道頓堀店本館', type: '餐廳', distance: '220m', walkMin: 3, rating: 4.3, price: '¥1,000–1,500', openNow: true, tag: '24小時營業' },
    { id: 'n13', name: '唐吉訶德 道頓堀店', type: '藥妝', distance: '180m', walkMin: 2, rating: 4.2, price: '滿 ¥5,000 免稅', openNow: true, tag: '摩天輪地標' },
    { id: 'n14', name: '心齋橋筋商店街', type: '景點', distance: '310m', walkMin: 4, rating: 4.5, price: '逛街購物', openNow: true, tag: '雨天備案' }
  ]
};

export const JAPAN_PHRASE_CARDS = [
  { id: 'ph-1', category: '購物結帳', zh: '請問可以免稅嗎？', jp: '免税できますか？', kana: 'めんぜい できますか？' },
  { id: 'ph-2', category: '購物結帳', zh: '請給我購物袋', jp: '袋をください', kana: 'ふくろを ください' },
  { id: 'ph-3', category: '購物結帳', zh: '可以用信用卡嗎？', jp: 'クレジットカードは使えますか？', kana: 'くれじっとかーどは つかえますか？' },
  { id: 'ph-4', category: '餐廳點餐', zh: '請幫我結帳', jp: 'お会計お願いします', kana: 'おかいけい おねがいします' },
  { id: 'ph-5', category: '餐廳點餐', zh: '飲料請去冰', jp: '氷なしでお願いします', kana: 'こおりなしで おねがいします' },
  { id: 'ph-6', category: '餐廳點餐', zh: '請問有中文菜單嗎？', jp: '中国語のメニューはありますか？', kana: 'ちゅうごくごの めにゅーは ありますか？' },
  { id: 'ph-7', category: '餐廳點餐', zh: '我不吃生食與牛肉', jp: '生ものと牛肉は食べられません', kana: 'なまものと ぎゅうにくは たべられません' },
  { id: 'ph-8', category: '交通問路', zh: '請問廁所在哪裡？', jp: 'トイレはどこですか？', kana: 'といれは どこですか？' },
  { id: 'ph-9', category: '交通問路', zh: '請載我到這個地址', jp: 'この住所までお願いします', kana: 'このじゅうしょまで おねがいします' },
  { id: 'ph-10', category: '交通問路', zh: '請問這個方向對嗎？', jp: 'この方向で合っていますか？', kana: 'このほうこうで あっていますか？' },
  { id: 'ph-11', category: '緊急求助', zh: '不好意思，請幫幫我', jp: 'すみません、助けてください', kana: 'すみません、たすけてください' },
  { id: 'ph-12', category: '緊急求助', zh: '我和家人走散了', jp: '家族とはぐれました', kana: 'かぞくと はぐれました' }
];

export function createDefaultWinterPackingList() {
  return [
    { id: 'pk-1', category: '證件與金錢', name: '護照（確認效期滿 6 個月）', packed: false },
    { id: 'pk-2', category: '證件與金錢', name: 'Visit Japan Web 入境 QR Code 截圖', packed: false },
    { id: 'pk-3', category: '證件與金錢', name: '日幣現金＆信用卡（開通海外刷卡）', packed: false },
    { id: 'pk-4', category: '證件與金錢', name: 'Suica / ICOCA 交通卡', packed: false },
    { id: 'pk-5', category: '網路與 3C', name: '日本網卡／eSIM 設定資訊', packed: false },
    { id: 'pk-6', category: '網路與 3C', name: '行動電源（放隨身行李，不可託運）', packed: false },
    { id: 'pk-7', category: '網路與 3C', name: '手機充電線＆充電器', packed: false },
    { id: 'pk-8', category: '冬季衣物與雨具', name: '發熱衣＆保暖長袖', packed: false },
    { id: 'pk-9', category: '冬季衣物與雨具', name: '防風羽絨外套', packed: false },
    { id: 'pk-10', category: '冬季衣物與雨具', name: '手套、圍巾＆毛帽', packed: false },
    { id: 'pk-11', category: '冬季衣物與雨具', name: '輕量摺疊傘', packed: false },
    { id: 'pk-12', category: '藥品與小物', name: '個人常備藥（處方藥／感冒／腸胃）', packed: false },
    { id: 'pk-13', category: '藥品與小物', name: '護唇膏＆乳液（日本冬季乾燥）', packed: false },
    { id: 'pk-14', category: '藥品與小物', name: '折疊環保購物袋', packed: false }
  ];
}

export function getAllCitiesMap(customCities = {}) {
  return { ...JAPAN_CITIES, ...customCities };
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

export function createNewTrip({ title, startDate, endDate, budgetJpy = 150000, defaultCity = 'tokyo' }) {
  return {
    id: `trip-${Date.now()}`,
    tripTitle: title || '日本自由行',
    startDate,
    endDate,
    exchangeRate: 0.215,
    rateUpdatedAt: null,
    budgetJpy: Number(budgetJpy) || 150000,
    members: ['我', '旅伴 A'],
    currentUser: '我',
    days: generateDaysForRange(startDate, endDate, [], [defaultCity]),
    shoppingList: [],
    expenses: [],
    tickets: [
      { id: 'tk-vjw', title: 'Visit Japan Web 入境 QR Code', category: '入境通關', note: '過海關與領行李申報時出示', image: '' }
    ],
    hotels: [
      { id: 'ht-default', name: '住宿飯店（請編輯）', jpName: '新宿プリンスホテル', address: '東京都新宿区歌舞伎町1-30-1', phone: '03-3205-1111', dates: formatShortRange(startDate, endDate) }
    ],
    emergencyInfo: {
      familyContact: '',
      insuranceNote: ''
    },
    packingList: createDefaultWinterPackingList()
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
    emergencyInfo: {
      familyContact: '',
      insuranceNote: ''
    },
    packingList: createDefaultWinterPackingList()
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

// Seamlessly migrate v1 single-trip state into v2 multi-trip + multi-city workspace
export function normalizeWorkspaceState(raw) {
  if (!raw || typeof raw !== 'object') return createInitialWorkspaceState();
  if (raw.version === 2 && Array.isArray(raw.trips) && raw.trips.length > 0) {
    raw.customCities = raw.customCities || {};
    raw.trips.forEach((t) => {
      t.days = (t.days || []).map((d) => ({
        ...d,
        cities: Array.isArray(d.cities) && d.cities.length > 0 ? d.cities : [d.cityKey || 'tokyo']
      }));
      if (!Array.isArray(t.tickets)) {
        t.tickets = [
          { id: 'tk-vjw', title: 'Visit Japan Web 入境 QR Code', category: '入境通關', note: '過海關與領行李申報時出示', image: '' }
        ];
      }
      if (!Array.isArray(t.hotels)) {
        t.hotels = [
          { id: 'ht-1', name: '新宿王子大飯店', jpName: '新宿プリンスホテル', address: '東京都新宿区歌舞伎町1-30-1', phone: '03-3205-1111', dates: '12/15–12/21' }
        ];
      }
      if (!t.emergencyInfo || typeof t.emergencyInfo !== 'object') {
        t.emergencyInfo = { familyContact: '', insuranceNote: '' };
      }
      if (!Array.isArray(t.packingList)) {
        t.packingList = createDefaultWinterPackingList();
      }
    });
    if (!raw.trips.some((t) => t.id === raw.activeTripId)) {
      raw.activeTripId = raw.trips[0].id;
    }
    return raw;
  }

  // Legacy v1 single-trip object
  if (Array.isArray(raw.days)) {
    const migratedTrip = {
      id: 'trip-migrated',
      tripTitle: raw.tripTitle || '2026 日本冬季 16 天',
      startDate: raw.startDate || '2026-12-15',
      endDate: raw.endDate || '2026-12-30',
      exchangeRate: raw.exchangeRate || 0.215,
      rateUpdatedAt: raw.rateUpdatedAt || null,
      budgetJpy: raw.budgetJpy || 220000,
      members: raw.members || ['我', '旅伴 A'],
      currentUser: raw.currentUser || '我',
      days: raw.days.map((d) => ({
        ...d,
        cities: Array.isArray(d.cities) && d.cities.length > 0 ? d.cities : [d.cityKey || 'tokyo']
      })),
      shoppingList: raw.shoppingList || [],
      expenses: raw.expenses || []
    };
    return {
      version: 2,
      activeTripId: migratedTrip.id,
      customCities: {},
      trips: [migratedTrip],
      updatedAt: raw.updatedAt || Date.now()
    };
  }

  return createInitialWorkspaceState();
}
