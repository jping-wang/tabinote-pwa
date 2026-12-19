// Multi-Country Travel Profiles for TabiNote PWA (JP, TW, KR, TH, SG, EU, US, OTHER)

const EN_PHRASE_CARDS = [
  { id: 'en-1', category: '購物結帳', zh: '請問可以退稅嗎？', local: 'Is tax-free / VAT refund available?', reading: '稅金退稅詢問' },
  { id: 'en-2', category: '購物結帳', zh: '請給我購物袋', local: 'Could I have a bag, please?', reading: '購物袋' },
  { id: 'en-3', category: '購物結帳', zh: '可以用信用卡嗎？', local: 'Do you accept credit cards?', reading: '刷卡確認' },
  { id: 'en-4', category: '餐廳點餐', zh: '請幫我結帳', local: 'Check / Bill, please.', reading: '結帳' },
  { id: 'en-5', category: '餐廳點餐', zh: '飲料請去冰', local: 'No ice, please.', reading: '去冰' },
  { id: 'en-6', category: '餐廳點餐', zh: '請問有中文或圖片菜單嗎？', local: 'Do you have a Chinese or photo menu?', reading: '菜單協助' },
  { id: 'en-7', category: '餐廳點餐', zh: '我不吃生食與牛肉', local: 'I cannot eat raw food or beef.', reading: '飲食禁忌' },
  { id: 'en-8', category: '交通問路', zh: '請問廁所在哪裡？', local: 'Excuse me, where is the restroom?', reading: '找廁所' },
  { id: 'en-9', category: '交通問路', zh: '請載我到這個地址', local: 'Please take me to this address.', reading: '搭計程車' },
  { id: 'en-10', category: '緊急求助', zh: '不好意思，請幫幫我', local: 'Excuse me, please help me.', reading: '緊急求助' },
  { id: 'en-11', category: '緊急求助', zh: '我和家人走散了', local: 'I got separated from my family.', reading: '與家人走散' }
];

export const COUNTRY_PROFILES = {
  JP: {
    code: 'JP',
    flag: '🇯🇵',
    name: '日本',
    mapQuery: 'Japan',
    timezone: 'Asia/Tokyo',
    currencyCode: 'JPY',
    currencySymbol: '¥',
    currencyName: '日幣',
    defaultRateTwd: 0.215,
    defaultBudget: 220000,
    defaultConvAmount: 5000,
    taxFreeThreshold: 5000,
    taxFreeRate: 10,
    speechLang: 'ja-JP',
    phraseLabel: '日語卡',
    phraseTitle: '手指日語溝通卡',
    taxiHeaderLocal: '運転手さん、\nこのホテルまでお願いします',
    taxiHeaderZh: '司機先生，請載我到這間飯店',
    taxiSpoken: (name, addr) => `運転手さん、${name}までお願いします。住所は${addr}です。`,
    isTropical: false,
    extraNavEngine: null,
    paymentOptions: ['現金', '信用卡', 'Suica / ICOCA'],
    travelTips: {
      voltage: '100V 兩孔扁插（與台灣相同，免帶轉接頭）',
      tipping: '無小費文化（餐廳與計程車不需給小費）',
      localTip: '室內暖氣強建議洋蔥式穿搭；結帳滿 ¥5,000 記得出示護照退稅。'
    },
    cities: {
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
    },
    pricePlatforms: [
      { id: 'kakaku', name: '価格.com (Kakaku)', desc: '日本最大比價網，查電器、相機、藥妝最低價', buildUrl: (q) => `https://kakaku.com/search_results/${encodeURIComponent(q)}/` },
      { id: 'amazon', name: 'Amazon JP', desc: '快速確認日本標準市價與買家評價', buildUrl: (q) => `https://www.amazon.co.jp/s?k=${encodeURIComponent(q)}` },
      { id: 'rakuten', name: '樂天市場 JP', desc: '日本藥妝、零食與日用品常見通路價格', buildUrl: (q) => `https://search.rakuten.co.jp/search/mall/${encodeURIComponent(q)}/` },
      { id: 'yahoo', name: 'Yahoo! Shopping JP', desc: '日本在地商城即時售價查詢', buildUrl: (q) => `https://shopping.yahoo.co.jp/search?p=${encodeURIComponent(q)}` },
      { id: 'google', name: 'Google 購物 (日本)', desc: '一次瀏覽唐吉訶德、BicCamera、松本清價格', buildUrl: (q) => `https://www.google.co.jp/search?tbm=shop&hl=ja&gl=jp&q=${encodeURIComponent(q)}` }
    ],
    quickKeywords: [
      { zh: '合利他命', local: 'アリナミンEXプラス', category: '藥妝', refPrice: 5980 },
      { zh: 'EVE 頭痛藥', local: 'イブクイック頭痛薬DX', category: '藥妝', refPrice: 1280 },
      { zh: '休足時間', local: '休足時間 18枚', category: '藥妝', refPrice: 580 },
      { zh: '大正百保能', local: 'パブロンゴールドA', category: '藥妝', refPrice: 1380 },
      { zh: '白色戀人', local: '白い恋人 12枚入', category: '伴手禮', refPrice: 1036 },
      { zh: 'Switch OLED', local: 'Nintendo Switch 有機EL', category: '電器', refPrice: 34527 }
    ],
    phrases: [
      { id: 'jp-1', category: '購物結帳', zh: '請問可以免稅嗎？', local: '免税できますか？', reading: 'めんぜい できますか？' },
      { id: 'jp-2', category: '購物結帳', zh: '請給我購物袋', local: '袋をください', reading: 'ふくろを ください' },
      { id: 'jp-3', category: '購物結帳', zh: '可以用信用卡嗎？', local: 'クレジットカードは使えますか？', reading: 'くれじっとかーどは つかえますか？' },
      { id: 'jp-4', category: '餐廳點餐', zh: '請幫我結帳', local: 'お会計お願いします', reading: 'おかいけい おねがいします' },
      { id: 'jp-5', category: '餐廳點餐', zh: '飲料請去冰', local: '氷なしでお願いします', reading: 'こおりなしで おねがいします' },
      { id: 'jp-6', category: '餐廳點餐', zh: '請問有中文菜單嗎？', local: '中国語のメニューはありますか？', reading: 'ちゅうごくごの めにゅーは ありますか？' },
      { id: 'jp-7', category: '餐廳點餐', zh: '我不吃生食與牛肉', local: '生ものと牛肉は食べられません', reading: 'なまものと ぎゅうにくは たべられません' },
      { id: 'jp-8', category: '交通問路', zh: '請問廁所在哪裡？', local: 'トイレはどこですか？', reading: 'といれは どこですか？' },
      { id: 'jp-9', category: '交通問路', zh: '請載我到這個地址', local: 'この住所までお願いします', reading: 'このじゅうしょまで おねがいします' },
      { id: 'jp-10', category: '交通問路', zh: '請問這個方向對嗎？', local: 'この方向で合っていますか？', reading: 'このほうこうで あっていますか？' },
      { id: 'jp-11', category: '緊急求助', zh: '不好意思，請幫幫我', local: 'すみません、助けてください', reading: 'すみません、たすけてください' },
      { id: 'jp-12', category: '緊急求助', zh: '我和家人走散了', local: '家族とはぐれました', reading: 'かぞくと はぐれました' }
    ],
    emergencyNumbers: [
      { icon: '🚔', label: '日本報警電話', num: '110', desc: '遺失護照、治安求助' },
      { icon: '🚑', label: '日本救護車／火警', num: '119', desc: '身體不適、緊急就醫' },
      { icon: '🇹🇼', label: '駐日代表處急難救助（東京）', num: '080-1009-7179', desc: '24 小時旅外國人急難專線' },
      { icon: '🇹🇼', label: '駐大阪辦事處急難救助', num: '090-8794-4568', desc: '關西地區 24 小時急難專線' },
      { icon: '📞', label: '日本觀光局中文諮詢 (JNTO)', num: '050-3816-2787', desc: '24 小時免費中文旅遊／醫療協助' }
    ],
    defaultTickets: [
      { id: 'tk-vjw', title: 'Visit Japan Web 入境 QR Code', category: '入境通關', note: '過海關與領行李申報時出示', image: '' },
      { id: 'tk-sim', title: '日本 eSIM / 網卡設定說明', category: '網路通訊', note: '下飛機連機場 Wi-Fi 啟用', image: '' }
    ],
    defaultHotel: { name: '新宿王子大飯店', jpName: '新宿プリンスホテル', address: '東京都新宿区歌舞伎町1-30-1', phone: '03-3205-1111' },
    defaultArrAirport: 'NRT 東京成田',
    nearbyQuickSearches: [
      { label: '🍜 找附近拉麵餐廳', q: '拉麵 餐廳' },
      { label: '💊 找附近藥妝店', q: '藥妝店' },
      { label: '☕ 找附近咖啡休息', q: '咖啡廳' },
      { label: '🏪 找附近便利商店', q: '便利商店' }
    ],
    nearbyPresets: {
      tokyo: [
        { id: 'n1', name: 'AFURI 新宿 柚子鹽拉麵', type: '餐廳', distance: '280m', walkMin: 4, rating: 4.4, price: '¥1,200–1,600', openNow: true, tag: '人氣拉麵' },
        { id: 'n2', name: 'Blue Bottle Coffee 新宿', type: '咖啡', distance: '350m', walkMin: 5, rating: 4.3, price: '¥650–1,000', openNow: true, tag: '手沖咖啡' },
        { id: 'n3', name: '大國藥妝 新宿西口店', type: '藥妝', distance: '190m', walkMin: 3, rating: 4.1, price: '滿 ¥5,000 免稅', openNow: true, tag: '中文店員' },
        { id: 'n4', name: '敘敘苑 燒肉 新宿小田急店', type: '餐廳', distance: '420m', walkMin: 6, rating: 4.5, price: '¥4,000–8,000', openNow: true, tag: '景觀燒肉' }
      ],
      kawaguchiko: [
        { id: 'n6', name: 'ほうとう不動 河口湖北本店', type: '餐廳', distance: '450m', walkMin: 6, rating: 4.4, price: '¥1,200–1,500', openNow: true, tag: '必吃餺飥麵' },
        { id: 'n7', name: '富士山全景纜車 天上山公園', type: '景點', distance: '600m', walkMin: 8, rating: 4.5, price: '來回 ¥1,000', openNow: true, tag: '富士山絕景' }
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
    }
  },

  TW: {
    code: 'TW',
    flag: '🇹🇼',
    name: '台灣',
    mapQuery: '台灣',
    timezone: 'Asia/Taipei',
    currencyCode: 'TWD',
    currencySymbol: 'NT$',
    currencyName: '台幣',
    defaultRateTwd: 1,
    defaultBudget: 30000,
    defaultConvAmount: 500,
    taxFreeThreshold: 0,
    taxFreeRate: 0,
    speechLang: 'zh-TW',
    phraseLabel: '常用卡',
    phraseTitle: '大字常用溝通卡',
    taxiHeaderLocal: '司機先生，\n請載我到這個地址',
    taxiHeaderZh: '司機先生，請載我到這間飯店',
    taxiSpoken: (name, addr) => `司機先生，麻煩載我到${name}，地址是${addr}，謝謝。`,
    isTropical: false,
    extraNavEngine: null,
    paymentOptions: ['現金', '信用卡', 'LINE Pay / 街口', '悠遊卡 / 一卡通'],
    travelTips: {
      voltage: '110V 兩孔扁插（台灣標準規格）',
      tipping: '無小費文化（部分餐廳另收 10% 服務費）',
      localTip: '悠遊卡／一卡通可搭台鐵、捷運、公車與超商付款；搭高鐵建議提前訂早鳥票。'
    },
    cities: {
      taipei: { name: '台北', lat: 25.0330, lng: 121.5654, query: 'Taipei' },
      newtaipei: { name: '新北九份', lat: 25.1098, lng: 121.8452, query: 'Jiufen New Taipei' },
      taoyuan: { name: '桃園', lat: 24.9936, lng: 121.3010, query: 'Taoyuan' },
      hsinchu: { name: '新竹', lat: 24.8138, lng: 120.9675, query: 'Hsinchu' },
      taichung: { name: '台中', lat: 24.1477, lng: 120.6736, query: 'Taichung' },
      nantou: { name: '日月潭', lat: 23.8576, lng: 120.9159, query: 'Sun Moon Lake Nantou' },
      chiayi: { name: '嘉義阿里山', lat: 23.4801, lng: 120.4491, query: 'Chiayi' },
      tainan: { name: '台南', lat: 22.9997, lng: 120.2270, query: 'Tainan' },
      kaohsiung: { name: '高雄', lat: 22.6273, lng: 120.3014, query: 'Kaohsiung' },
      pingtung: { name: '墾丁', lat: 21.9462, lng: 120.7985, query: 'Kenting Pingtung' },
      yilan: { name: '宜蘭', lat: 24.7021, lng: 121.7378, query: 'Yilan' },
      hualien: { name: '花蓮', lat: 23.9872, lng: 121.6016, query: 'Hualien' },
      taitung: { name: '台東', lat: 22.7972, lng: 121.0714, query: 'Taitung' },
      penghu: { name: '澎湖', lat: 23.5711, lng: 119.5793, query: 'Penghu' }
    },
    pricePlatforms: [
      { id: 'momo', name: 'momo 購物網', desc: '台灣常見網購比價與門市價參考', buildUrl: (q) => `https://www.momoshop.com.tw/search/searchShop.jsp?keyword=${encodeURIComponent(q)}` },
      { id: 'pchome', name: 'PChome 24h', desc: '3C 與日用品台灣市價查詢', buildUrl: (q) => `https://ecshweb.pchome.com.tw/search/v3.3/?q=${encodeURIComponent(q)}` },
      { id: 'shopee', name: '蝦皮購物', desc: '台灣在地賣家價格與評論', buildUrl: (q) => `https://shopee.tw/search?keyword=${encodeURIComponent(q)}` },
      { id: 'google', name: 'Google 購物 (台灣)', desc: '跨通路即時商品比價', buildUrl: (q) => `https://www.google.com.tw/search?tbm=shop&hl=zh-TW&gl=tw&q=${encodeURIComponent(q)}` }
    ],
    quickKeywords: [
      { zh: '微熱山丘鳳梨酥', local: '微熱山丘 鳳梨酥', category: '伴手禮', refPrice: 500 },
      { zh: '佳德鳳梨酥', local: '佳德 鳳梨酥', category: '伴手禮', refPrice: 420 },
      { zh: '阿里山高山茶', local: '阿里山 高山烏龍茶', category: '伴手禮', refPrice: 800 },
      { zh: '防蚊液', local: '防蚊液 派卡瑞丁', category: '藥妝', refPrice: 350 },
      { zh: '行動電源', local: '行動電源 快充', category: '3C', refPrice: 990 },
      { zh: '悠遊卡', local: '悠遊卡 造型', category: '交通', refPrice: 150 }
    ],
    phrases: [
      { id: 'tw-1', category: '餐廳點餐', zh: '飲料請少糖、少冰', local: '不好意思，飲料請幫我做微糖少冰，謝謝', reading: '大字出示點餐' },
      { id: 'tw-2', category: '餐廳點餐', zh: '長輩牙口不好，麻煩煮軟一點', local: '請問可以煮軟爛一點嗎？我們有長輩同行，謝謝', reading: '大字出示需求' },
      { id: 'tw-3', category: '餐廳點餐', zh: '我們有吃素，不加肉類與蔥蒜', local: '請問有提供素食嗎？（蛋奶素／全素）', reading: '素食詢問' },
      { id: 'tw-4', category: '購物結帳', zh: '發票請刷手機載具', local: '請問可以刷載具或統編嗎？', reading: '結帳提示' },
      { id: 'tw-5', category: '交通問路', zh: '請問洗手間在哪裡？', local: '不好意思，請問洗手間／電梯在哪裡？', reading: '問路協助' },
      { id: 'tw-6', category: '緊急求助', zh: '我和家人走散了，請幫我聯絡', local: '不好意思，我和家人走散了，可以幫我撥打電話嗎？', reading: '緊急求助' }
    ],
    emergencyNumbers: [
      { icon: '🚔', label: '台灣報警電話', num: '110', desc: '報案、交通事故、遺失物協尋' },
      { icon: '🚑', label: '救護車／火警', num: '119', desc: '緊急就醫、救護協助' },
      { icon: '📞', label: '觀光署 24 小時旅遊諮詢', num: '0800-011-765', desc: '全台免費旅遊諮詢與急難協助' },
      { icon: '🏥', label: '市民服務專線', num: '1999', desc: '各縣市交通／公共服務諮詢' }
    ],
    defaultTickets: [
      { id: 'tk-thsr', title: '台灣高鐵 T Express 車票 QR', category: '交通票券', note: '進站時感應閘門 QR Code', image: '' },
      { id: 'tk-hotel', title: '住宿訂房確認單截圖', category: '住宿確認', note: '入住時出示證件與訂房編號', image: '' }
    ],
    defaultHotel: { name: '台北凱撒大飯店', jpName: '台北凱撒大飯店', address: '台北市中正區忠孝西路一段38號', phone: '02-2311-5151' },
    defaultArrAirport: 'TSA 台北松山',
    nearbyQuickSearches: [
      { label: '🍜 找附近在地小吃', q: '小吃 餐廳' },
      { label: '💊 找附近藥局屈臣氏', q: '藥局 屈臣氏' },
      { label: '☕ 找附近咖啡休息', q: '咖啡廳' },
      { label: '🏪 找附近超商超市', q: '7-11 全家' }
    ],
    nearbyPresets: {
      taipei: [
        { id: 'tw-n1', name: '阜杭豆漿（善導寺站）', type: '餐廳', distance: '350m', walkMin: 5, rating: 4.3, price: 'NT$80–150', openNow: true, tag: '經典早餐' },
        { id: 'tw-n2', name: '興波咖啡 Simple Kaffa', type: '咖啡', distance: '450m', walkMin: 6, rating: 4.6, price: 'NT$180–300', openNow: true, tag: '冠軍咖啡' }
      ]
    }
  },

  KR: {
    code: 'KR',
    flag: '🇰🇷',
    name: '韓國',
    mapQuery: 'South Korea',
    timezone: 'Asia/Seoul',
    currencyCode: 'KRW',
    currencySymbol: '₩',
    currencyName: '韓元',
    defaultRateTwd: 0.0235,
    defaultBudget: 1500000,
    defaultConvAmount: 50000,
    taxFreeThreshold: 15000,
    taxFreeRate: 8,
    speechLang: 'ko-KR',
    phraseLabel: '韓語卡',
    phraseTitle: '手指韓語溝通卡',
    taxiHeaderLocal: '기사님,\n이 호텔로 가주세요',
    taxiHeaderZh: '司機先生，請載我到這間飯店',
    taxiSpoken: (name, addr) => `기사님, ${name}로 가주세요. 주소는 ${addr}입니다.`,
    isTropical: false,
    extraNavEngine: {
      name: 'Naver Map',
      buildUrl: (q) => `https://map.naver.com/p/search/${encodeURIComponent(q)}`
    },
    paymentOptions: ['信用卡', '現金', 'WOWPASS / T-money'],
    travelTips: {
      voltage: '220V 雙圓孔插座（需帶韓規／歐規圓頭轉接頭）',
      tipping: '無小費文化；多數店家全面支援刷卡',
      localTip: 'Google 地圖在韓國步行導航受限，建議搭配 Naver Map；滿 ₩15,000 可退稅。'
    },
    cities: {
      seoul: { name: '首爾', lat: 37.5665, lng: 126.9780, query: 'Seoul' },
      busan: { name: '釜山', lat: 35.1796, lng: 129.0756, query: 'Busan' },
      jeju: { name: '濟州島', lat: 33.4996, lng: 126.5312, query: 'Jeju' },
      daegu: { name: '大邱', lat: 35.8714, lng: 128.6014, query: 'Daegu' },
      gyeongju: { name: '慶州', lat: 35.8562, lng: 129.2247, query: 'Gyeongju' },
      incheon: { name: '仁川', lat: 37.4563, lng: 126.7052, query: 'Incheon' }
    },
    pricePlatforms: [
      { id: 'naver', name: 'Naver Shopping', desc: '韓國最大比價網，查美妝、零食、家電售價', buildUrl: (q) => `https://search.shopping.naver.com/search/all?query=${encodeURIComponent(q)}` },
      { id: 'oliveyoung', name: 'Olive Young', desc: '韓國藥妝與保養品官方定價查詢', buildUrl: (q) => `https://www.oliveyoung.co.kr/store/search/getSearchMain.do?query=${encodeURIComponent(q)}` },
      { id: 'coupang', name: 'Coupang 酷澎韓國', desc: '韓國網購基準價格查詢', buildUrl: (q) => `https://www.coupang.com/np/search?q=${encodeURIComponent(q)}` },
      { id: 'google', name: 'Google 購物 (韓國)', desc: '快速比對各通路韓元價格', buildUrl: (q) => `https://www.google.co.kr/search?tbm=shop&hl=ko&gl=kr&q=${encodeURIComponent(q)}` }
    ],
    quickKeywords: [
      { zh: 'Torriden 精華', local: '토리든 다이브인 세럼', category: '美妝', refPrice: 22000 },
      { zh: '正官庄高麗蔘', local: '정관장 홍삼정 에브리타임', category: '保健', refPrice: 85000 },
      { zh: 'HBAF 杏仁果', local: '바프 아몬드', category: '零食', refPrice: 7500 },
      { zh: 'Mediheal 面膜', local: '메디힐 마스크팩', category: '美妝', refPrice: 15000 },
      { zh: 'Tamburins 護手霜', local: '탬버린즈 핸드크림', category: '美妝', refPrice: 32000 },
      { zh: '韓式海苔', local: '광천김', category: '伴手禮', refPrice: 12000 }
    ],
    phrases: [
      { id: 'kr-1', category: '購物結帳', zh: '請問可以退稅嗎？', local: '택스 리펀드 되나요?', reading: 'Taek-seu Ri-peon-deu doe-na-yo?' },
      { id: 'kr-2', category: '購物結帳', zh: '請給我購物袋', local: '봉투 주세요', reading: 'Bong-tu ju-se-yo' },
      { id: 'kr-3', category: '購物結帳', zh: '可以用信用卡嗎？', local: '카드 결제 되나요?', reading: 'Ka-deu gyeol-je doe-na-yo?' },
      { id: 'kr-4', category: '餐廳點餐', zh: '請幫我結帳', local: '계산해 주세요', reading: 'Gye-san-hae ju-se-yo' },
      { id: 'kr-5', category: '餐廳點餐', zh: '請不要辣', local: '안 맵게 해주세요', reading: 'An maep-ge hae-ju-se-yo' },
      { id: 'kr-6', category: '餐廳點餐', zh: '飲料請去冰', local: '얼음 빼주세요', reading: 'Eo-reum ppae-ju-se-yo' },
      { id: 'kr-7', category: '交通問路', zh: '請問廁所在哪裡？', local: '화장실이 어디예요?', reading: 'Hwa-jang-sil-i eo-di-ye-yo?' },
      { id: 'kr-8', category: '交通問路', zh: '請載我到這個地址', local: '이 주소로 가주세요', reading: 'I ju-so-ro ga-ju-se-yo' },
      { id: 'kr-9', category: '緊急求助', zh: '不好意思，請幫幫我', local: '죄송한데, 도와주세요', reading: 'Joe-song-han-de, do-wa-ju-se-yo' },
      { id: 'kr-10', category: '緊急求助', zh: '我和家人走散了', local: '가족을 잃어버렸어요', reading: 'Ga-jog-eul il-eo-beo-ryeo-sseo-yo' }
    ],
    emergencyNumbers: [
      { icon: '🚔', label: '韓國報警電話', num: '112', desc: '治安求助、遺失護照' },
      { icon: '🚑', label: '韓國救護車／火警', num: '119', desc: '緊急就醫（支援翻譯）' },
      { icon: '📞', label: '韓國旅遊諮詢熱線（中文）', num: '1330', desc: '24 小時免費中文旅遊與翻譯協助' },
      { icon: '🇹🇼', label: '駐韓國代表處急難救助', num: '010-9080-2761', desc: '24 小時旅外國人急難專線' }
    ],
    defaultTickets: [
      { id: 'tk-kr-1', title: '韓國入境卡 / 電子申報截圖', category: '入境通關', note: '入境審查時備查', image: '' },
      { id: 'tk-kr-2', title: '機場快線 AREX / 網卡資訊', category: '交通票券', note: '仁川機場直達首爾站 QR Code', image: '' }
    ],
    defaultHotel: { name: '首爾明洞樂天飯店', jpName: '롯데호텔 서울', address: '서울특별시 중구 을지로 30', phone: '02-771-1000' },
    defaultArrAirport: 'ICN 首爾仁川',
    nearbyQuickSearches: [
      { label: '🍲 找附近韓式料理', q: '韓式料理 餐廳' },
      { label: '💄 找附近 Olive Young', q: 'Olive Young' },
      { label: '☕ 找附近咖啡廳', q: '咖啡廳' },
      { label: '🏪 找附近超商 CU/GS25', q: '便利商店' }
    ],
    nearbyPresets: {
      seoul: [
        { id: 'kr-n1', name: '明洞餃子 本店', type: '餐廳', distance: '260m', walkMin: 4, rating: 4.3, price: '₩11,000', openNow: true, tag: '米其林必比登' },
        { id: 'kr-n2', name: 'Olive Young 明洞旗艦店', type: '藥妝', distance: '190m', walkMin: 3, rating: 4.4, price: '滿 ₩15,000 退稅', openNow: true, tag: '現場退稅' },
        { id: 'kr-n3', name: '景福宮', type: '景點', distance: '900m', walkMin: 12, rating: 4.6, price: '門票 ₩3,000', openNow: true, tag: '首爾必去' }
      ],
      busan: [
        { id: 'kr-n4', name: '海雲台海水浴場', type: '景點', distance: '300m', walkMin: 4, rating: 4.6, price: '免費', openNow: true, tag: '釜山海景' },
        { id: 'kr-n5', name: '雙胞胎豬肉湯飯', type: '餐廳', distance: '450m', walkMin: 6, rating: 4.4, price: '₩10,000', openNow: true, tag: '釜山必吃' }
      ]
    }
  },

  TH: {
    code: 'TH',
    flag: '🇹🇭',
    name: '泰國',
    mapQuery: 'Thailand',
    timezone: 'Asia/Bangkok',
    currencyCode: 'THB',
    currencySymbol: '฿',
    currencyName: '泰銖',
    defaultRateTwd: 0.94,
    defaultBudget: 35000,
    defaultConvAmount: 1000,
    taxFreeThreshold: 2000,
    taxFreeRate: 7,
    speechLang: 'th-TH',
    phraseLabel: '泰語卡',
    phraseTitle: '手指泰語溝通卡',
    taxiHeaderLocal: 'ช่วยพาไปโรงแรมนี้หน่อยครับ/ค่ะ',
    taxiHeaderZh: '請載我到這間飯店',
    taxiSpoken: (name, addr) => `ช่วยพาไปโรงแรม ${name} หน่อยครับ ที่อยู่ ${addr}`,
    isTropical: true,
    extraNavEngine: null,
    paymentOptions: ['現金', '信用卡', 'PromptPay / 行動支付'],
    travelTips: {
      voltage: '220V 兩孔扁插／圓插通用（台灣插頭多數可直接用，注意高功率吹風機電壓）',
      tipping: '按摩與搬運行李可給 ฿20–100 紙鈔小費（勿給硬幣）',
      localTip: '終年炎熱建議防曬與防蚊；市區叫車推薦 Grab / Bolt，單店滿 ฿2,000 可申請退稅。'
    },
    cities: {
      bangkok: { name: '曼谷', lat: 13.7563, lng: 100.5018, query: 'Bangkok' },
      chiangmai: { name: '清邁', lat: 18.7883, lng: 98.9853, query: 'Chiang Mai' },
      phuket: { name: '普吉島', lat: 7.8804, lng: 98.3923, query: 'Phuket' },
      pattaya: { name: '芭達雅', lat: 12.9236, lng: 100.8825, query: 'Pattaya' },
      huahin: { name: '華欣', lat: 12.5684, lng: 99.9577, query: 'Hua Hin' }
    },
    pricePlatforms: [
      { id: 'shopee', name: 'Shopee 泰國', desc: '查詢泰國零食、藥妝、香氛當地售價', buildUrl: (q) => `https://shopee.co.th/search?keyword=${encodeURIComponent(q)}` },
      { id: 'lazada', name: 'Lazada 泰國', desc: '泰國電商基準售價查詢', buildUrl: (q) => `https://www.lazada.co.th/catalog/?q=${encodeURIComponent(q)}` },
      { id: 'google', name: 'Google 購物 (泰國)', desc: '快速比對 Big C、Boots 等通路價格', buildUrl: (q) => `https://www.google.co.th/search?tbm=shop&hl=th&gl=th&q=${encodeURIComponent(q)}` }
    ],
    quickKeywords: [
      { zh: '手標泰式紅茶', local: 'ChaTraMue Thai Tea', category: '伴手禮', refPrice: 150 },
      { zh: '薄荷鼻通', local: 'Poy-Sian Inhaler', category: '藥妝', refPrice: 130 },
      { zh: '小老闆海苔', local: 'Tao Kae Noi', category: '零食', refPrice: 89 },
      { zh: 'Counterpain 痠痛膏', local: 'Counterpain', category: '藥妝', refPrice: 165 },
      { zh: 'Bento 魷魚片', local: 'Bento Squid', category: '零食', refPrice: 45 },
      { zh: '興太太香皂', local: 'Madame Heng Soap', category: '伴手禮', refPrice: 40 }
    ],
    phrases: [
      { id: 'th-1', category: '購物結帳', zh: '請問可以退稅嗎？', local: 'ขอ VAT Refund ได้ไหมครับ/ค่ะ?', reading: 'Kho VAT Refund dai mai?' },
      { id: 'th-2', category: '購物結帳', zh: '請問多少錢？', local: 'อันนี้เท่าไหร่ครับ/ค่ะ?', reading: 'An-ni thao-rai?' },
      { id: 'th-3', category: '餐廳點餐', zh: '請不要辣', local: 'ไม่เผ็ดครับ/ค่ะ', reading: 'Mai phet' },
      { id: 'th-4', category: '餐廳點餐', zh: '飲料少冰／少糖', local: 'หวานน้อย น้ำแข็งน้อย', reading: 'Wan noi, nam-khaeng noi' },
      { id: 'th-5', category: '餐廳點餐', zh: '請幫我結帳', local: 'เก็บเงินด้วยครับ/ค่ะ', reading: 'Kep ngoen duai' },
      { id: 'th-6', category: '交通問路', zh: '請問廁所在哪裡？', local: 'ห้องน้ำอยู่ที่ไหนครับ/ค่ะ?', reading: 'Hong-nam yu thi-nai?' },
      { id: 'th-7', category: '交通問路', zh: '請載我到這個地址', local: 'ช่วยพาไปตามที่อยู่นี้หน่อย', reading: 'Chuai pha pai tam thi-yu ni' },
      { id: 'th-8', category: '緊急求助', zh: '不好意思，請幫幫我', local: 'ช่วยด้วยครับ/ค่ะ', reading: 'Chuai duai' }
    ],
    emergencyNumbers: [
      { icon: '🚔', label: '泰國觀光警察（英／中文）', num: '1155', desc: '外國旅客專屬求助專線' },
      { icon: '🚔', label: '泰國報警電話', num: '191', desc: '緊急治安求助' },
      { icon: '🚑', label: '泰國緊急救護車', num: '1669', desc: '醫療急救專線' },
      { icon: '🇹🇼', label: '駐泰國代表處急難救助', num: '081-666-4006', desc: '24 小時旅外國人急難專線' }
    ],
    defaultTickets: [
      { id: 'tk-th-1', title: '護照／飯店訂房確認單截圖', category: '入境通關', note: '海關抽查住宿與回程機票備用', image: '' }
    ],
    defaultHotel: { name: '曼谷暹羅凱賓斯基飯店', jpName: 'Siam Kempinski Hotel Bangkok', address: '991/9 Rama I Rd, Pathum Wan, Bangkok 10330', phone: '+66 2 162 9000' },
    defaultArrAirport: 'BKK 曼谷蘇凡納布',
    nearbyQuickSearches: [
      { label: '🍜 找附近泰式餐廳', q: 'Thai restaurant' },
      { label: '💆 找附近泰式按摩', q: 'Thai massage' },
      { label: '🛒 找附近 Big C / 7-11', q: 'Big C 7-Eleven' },
      { label: '☕ 找附近咖啡廳', q: 'Cafe' }
    ],
    nearbyPresets: {
      bangkok: [
        { id: 'th-n1', name: 'ICONSIAM 暹羅天地', type: '景點', distance: '450m', walkMin: 6, rating: 4.7, price: '室內水上市場', openNow: true, tag: '冷氣吹到飽' },
        { id: 'th-n2', name: 'Big C Supercenter 拉差丹利店', type: '藥妝', distance: '300m', walkMin: 4, rating: 4.3, price: '滿 ฿2,000 退稅', openNow: true, tag: '必買伴手禮' },
        { id: 'th-n3', name: '紅大哥海南雞飯 水門總店', type: '餐廳', distance: '500m', walkMin: 7, rating: 4.3, price: '฿60–150', openNow: true, tag: '米其林必比登' }
      ]
    }
  },

  SG: {
    code: 'SG',
    flag: '🇸🇬',
    name: '新加坡',
    mapQuery: 'Singapore',
    timezone: 'Asia/Singapore',
    currencyCode: 'SGD',
    currencySymbol: 'S$',
    currencyName: '新幣',
    defaultRateTwd: 24.1,
    defaultBudget: 1500,
    defaultConvAmount: 50,
    taxFreeThreshold: 100,
    taxFreeRate: 9,
    speechLang: 'en-US',
    phraseLabel: '英語卡',
    phraseTitle: '手指英語溝通卡',
    taxiHeaderLocal: 'Please take me to this hotel',
    taxiHeaderZh: '司機先生，請載我到這間飯店',
    taxiSpoken: (name, addr) => `Please take me to ${name}, ${addr}.`,
    isTropical: true,
    extraNavEngine: null,
    paymentOptions: ['信用卡', '現金', 'SimplyGo 感應卡'],
    travelTips: {
      voltage: '230V 英規三孔方插（需帶英規轉接頭）',
      tipping: '無小費文化（餐廳多已含 10% 服務費）；中文普遍可通',
      localTip: '出發前 3 天內需填寫 SG Arrival Card；搭地鐵直接刷海外感應信用卡即可。'
    },
    cities: {
      singapore: { name: '新加坡市區', lat: 1.3521, lng: 103.8198, query: 'Singapore' },
      sentosa: { name: '聖淘沙', lat: 1.2494, lng: 103.8303, query: 'Sentosa Singapore' }
    },
    pricePlatforms: [
      { id: 'shopee-sg', name: 'Shopee 新加坡', desc: '查詢肉乾、斑蘭蛋糕、藥油等當地售價', buildUrl: (q) => `https://shopee.sg/search?keyword=${encodeURIComponent(q)}` },
      { id: 'amazon-sg', name: 'Amazon SG', desc: '新加坡電商參考價格', buildUrl: (q) => `https://www.amazon.sg/s?k=${encodeURIComponent(q)}` },
      { id: 'google-sg', name: 'Google 購物 (新加坡)', desc: '跨通路查詢新幣售價', buildUrl: (q) => `https://www.google.com.sg/search?tbm=shop&q=${encodeURIComponent(q)}` }
    ],
    quickKeywords: [
      { zh: 'TWG 茶葉', local: 'TWG Tea', category: '伴手禮', refPrice: 45 },
      { zh: 'Bengawan Solo 斑蘭蛋糕', local: 'Bengawan Solo Pandan Cake', category: '伴手禮', refPrice: 22 },
      { zh: '鹹蛋魚皮', local: 'Irvins Salted Egg', category: '零食', refPrice: 12 },
      { zh: '林志源肉乾', local: 'Lim Chee Guan Bak Kwa', category: '伴手禮', refPrice: 38 }
    ],
    phrases: EN_PHRASE_CARDS,
    emergencyNumbers: [
      { icon: '🚔', label: '新加坡報警電話', num: '999', desc: '緊急治安求助' },
      { icon: '🚑', label: '新加坡救護車／火警', num: '995', desc: '醫療急救專線' },
      { icon: '🇹🇼', label: '駐新加坡代表處急難救助', num: '9638-9436', desc: '24 小時旅外國人急難專線' }
    ],
    defaultTickets: [
      { id: 'tk-sg-1', title: 'SG Arrival Card 電子入境卡', category: '入境通關', note: '出發前 3 天內線上免費填寫', image: '' }
    ],
    defaultHotel: { name: '濱海灣金沙酒店', jpName: 'Marina Bay Sands', address: '10 Bayfront Ave, Singapore 018956', phone: '+65 6688 8868' },
    defaultArrAirport: 'SIN 新加坡樟宜',
    nearbyQuickSearches: [
      { label: '🍜 找附近熟食中心', q: 'Hawker centre' },
      { label: '☕ 找附近亞坤／咖啡', q: 'Ya Kun Kaya Toast cafe' },
      { label: '💊 找附近屈臣氏／藥妝', q: 'Guardian Watsons' },
      { label: '🏛️ 找附近室內景點', q: 'Attraction mall' }
    ],
    nearbyPresets: {
      singapore: [
        { id: 'sg-n1', name: '麥士威熟食中心 (天天海南雞飯)', type: '餐廳', distance: '320m', walkMin: 4, rating: 4.4, price: 'S$6–12', openNow: true, tag: '必吃美食' },
        { id: 'sg-n2', name: '濱海灣花園 Gardens by the Bay', type: '景點', distance: '600m', walkMin: 8, rating: 4.7, price: '冷室花穹', openNow: true, tag: '夜間燈光秀' }
      ]
    }
  },

  EU: {
    code: 'EU',
    flag: '🇪🇺',
    name: '歐洲（歐元區）',
    mapQuery: 'Europe',
    timezone: 'Europe/Paris',
    currencyCode: 'EUR',
    currencySymbol: '€',
    currencyName: '歐元',
    defaultRateTwd: 35.0,
    defaultBudget: 2500,
    defaultConvAmount: 100,
    taxFreeThreshold: 100,
    taxFreeRate: 12,
    speechLang: 'en-US',
    phraseLabel: '英語卡',
    phraseTitle: '手指英語溝通卡',
    taxiHeaderLocal: 'Please take me to this hotel',
    taxiHeaderZh: '司機先生，請載我到這間飯店',
    taxiSpoken: (name, addr) => `Please take me to ${name}, ${addr}.`,
    isTropical: false,
    extraNavEngine: null,
    paymentOptions: ['信用卡', '現金', 'Apple Pay'],
    travelTips: {
      voltage: '230V 歐規雙圓頭（必帶歐規轉接頭；瑞士／義大利部分為三圓孔）',
      tipping: '餐廳通常不強制，滿意可湊整數或給 5–10% 小費',
      localTip: '熱門景點與地鐵留意隨身防盜；精品購物滿額記得請店員開 Global Blue / Planet 退稅單。'
    },
    cities: {
      paris: { name: '巴黎', lat: 48.8566, lng: 2.3522, query: 'Paris France' },
      rome: { name: '羅馬', lat: 41.9028, lng: 12.4964, query: 'Rome Italy' },
      milan: { name: '米蘭', lat: 45.4642, lng: 9.1900, query: 'Milan Italy' },
      venice: { name: '威尼斯', lat: 45.4408, lng: 12.3155, query: 'Venice Italy' },
      barcelona: { name: '巴塞隆納', lat: 41.3874, lng: 2.1686, query: 'Barcelona Spain' },
      amsterdam: { name: '阿姆斯特丹', lat: 52.3676, lng: 4.9041, query: 'Amsterdam Netherlands' },
      munich: { name: '慕尼黑', lat: 48.1351, lng: 11.5820, query: 'Munich Germany' },
      vienna: { name: '維也納', lat: 48.2082, lng: 16.3738, query: 'Vienna Austria' }
    },
    pricePlatforms: [
      { id: 'amazon-de', name: 'Amazon 歐洲', desc: '查詢歐洲精品、廚具、保健品參考價', buildUrl: (q) => `https://www.amazon.de/s?k=${encodeURIComponent(q)}` },
      { id: 'google-eu', name: 'Google 購物 (歐洲)', desc: '跨百貨與藥妝通路查詢歐元價格', buildUrl: (q) => `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(q + ' EUR')}` }
    ],
    quickKeywords: [
      { zh: '理膚寶水', local: 'La Roche-Posay', category: '藥妝', refPrice: 18 },
      { zh: 'Rimowa 行李箱', local: 'Rimowa Original', category: '精品', refPrice: 1150 },
      { zh: '百靈油', local: 'China Oel', category: '藥妝', refPrice: 14 },
      { zh: 'Longchamp 折疊包', local: 'Longchamp Le Pliage', category: '精品', refPrice: 120 }
    ],
    phrases: EN_PHRASE_CARDS,
    emergencyNumbers: [
      { icon: '🆘', label: '歐盟通用緊急電話（警／消／救）', num: '112', desc: '全歐盟免費撥打，支援英語' },
      { icon: '🇹🇼', label: '外交部旅外國人急難救助專線', num: '+886-800-085-095', desc: '24 小時全球中文急難專線' }
    ],
    defaultTickets: [
      { id: 'tk-eu-1', title: '申根旅平險英文保單證明', category: '入境通關', note: '海關抽查時出示', image: '' },
      { id: 'tk-eu-2', title: '歐洲火車票 / 博物館預約憑證', category: '交通票券', note: '進站與入場掃碼用', image: '' }
    ],
    defaultHotel: { name: '巴黎歌劇院飯店', jpName: 'Hotel Opera Paris', address: 'Place de l\'Opéra, 75009 Paris, France', phone: '+33 1 40 07 32 32' },
    defaultArrAirport: 'CDG 巴黎戴高樂',
    nearbyQuickSearches: [
      { label: '🍽️ 找附近餐廳', q: 'Restaurant' },
      { label: '☕ 找附近咖啡麵包店', q: 'Bakery Cafe' },
      { label: '💊 找附近歐洲藥妝', q: 'Pharmacy' },
      { label: '🛒 找附近超市', q: 'Supermarket' }
    ],
    nearbyPresets: {
      paris: [
        { id: 'eu-n1', name: 'Citypharma 巴黎蒙日藥妝', type: '藥妝', distance: '400m', walkMin: 5, rating: 4.2, price: '滿 €100 退稅', openNow: true, tag: '平價藥妝' },
        { id: 'eu-n2', name: '羅浮宮 Musée du Louvre', type: '景點', distance: '750m', walkMin: 10, rating: 4.7, price: '需提前預約', openNow: true, tag: '世界名畫' }
      ]
    }
  },

  US: {
    code: 'US',
    flag: '🇺🇸',
    name: '美國',
    mapQuery: 'USA',
    timezone: 'America/Los_Angeles',
    currencyCode: 'USD',
    currencySymbol: '$',
    currencyName: '美元',
    defaultRateTwd: 32.5,
    defaultBudget: 3000,
    defaultConvAmount: 100,
    taxFreeThreshold: 0,
    taxFreeRate: 0,
    speechLang: 'en-US',
    phraseLabel: '英語卡',
    phraseTitle: '手指英語溝通卡',
    taxiHeaderLocal: 'Please take me to this hotel',
    taxiHeaderZh: '司機先生，請載我到這間飯店',
    taxiSpoken: (name, addr) => `Please take me to ${name}, ${addr}.`,
    isTropical: false,
    extraNavEngine: null,
    paymentOptions: ['信用卡', '現金', 'Apple Pay'],
    travelTips: {
      voltage: '120V 兩孔扁插（與台灣相同，免轉接頭）',
      tipping: '餐廳內用需給 15–20% 小費；商品標價通常「未含州消費稅」',
      localTip: '出發前確認 ESTA 電子旅行授權有效；叫車推薦 Uber / Lyft。'
    },
    cities: {
      newyork: { name: '紐約', lat: 40.7128, lng: -74.0060, query: 'New York USA' },
      losangeles: { name: '洛杉磯', lat: 34.0522, lng: -118.2437, query: 'Los Angeles USA' },
      sanfrancisco: { name: '舊金山', lat: 37.7749, lng: -122.4194, query: 'San Francisco USA' },
      seattle: { name: '西雅圖', lat: 47.6062, lng: -122.3321, query: 'Seattle USA' },
      honolulu: { name: '夏威夷檀香山', lat: 21.3069, lng: -157.8583, query: 'Honolulu Hawaii' },
      lasvegas: { name: '拉斯維加斯', lat: 36.1699, lng: -115.1398, query: 'Las Vegas USA' }
    },
    pricePlatforms: [
      { id: 'amazon-us', name: 'Amazon US', desc: '美國最大電商基準售價查詢', buildUrl: (q) => `https://www.amazon.com/s?k=${encodeURIComponent(q)}` },
      { id: 'target', name: 'Target 美國', desc: '日用品、維他命與伴手禮超市售價', buildUrl: (q) => `https://www.target.com/s?searchTerm=${encodeURIComponent(q)}` },
      { id: 'google-us', name: 'Google 購物 (美國)', desc: '快速比對各通路美元售價', buildUrl: (q) => `https://www.google.com/search?tbm=shop&gl=us&q=${encodeURIComponent(q)}` }
    ],
    quickKeywords: [
      { zh: '善存維他命', local: 'Centrum Multivitamin', category: '保健', refPrice: 22 },
      { zh: 'Coach 包包', local: 'Coach Outlet Bag', category: '精品', refPrice: 180 },
      { zh: 'Trader Joe\'s 購物袋', local: 'Trader Joes Tote Bag', category: '伴手禮', refPrice: 4 },
      { zh: 'Move Free 益節', local: 'Move Free Joint Health', category: '保健', refPrice: 28 }
    ],
    phrases: EN_PHRASE_CARDS,
    emergencyNumbers: [
      { icon: '🆘', label: '美國緊急救援（警／消／救）', num: '911', desc: '緊急治安與醫療求助（可說 Mandarin 要求中文翻譯）' },
      { icon: '🇹🇼', label: '外交部旅外國人急難救助專線', num: '+886-800-085-095', desc: '24 小時全球中文急難專線' }
    ],
    defaultTickets: [
      { id: 'tk-us-1', title: 'ESTA 美國電子旅行授權確認單', category: '入境通關', note: '登機與美國海關備查', image: '' }
    ],
    defaultHotel: { name: '洛杉磯市中心飯店', jpName: 'InterContinental Los Angeles Downtown', address: '900 Wilshire Blvd, Los Angeles, CA 90017', phone: '+1 213-688-7777' },
    defaultArrAirport: 'LAX 洛杉磯機場',
    nearbyQuickSearches: [
      { label: '🍔 找附近美式餐廳', q: 'Restaurant' },
      { label: '🛒 找附近超市 Target/Trader Joe\'s', q: 'Supermarket' },
      { label: '💊 找附近藥局 CVS/Walgreens', q: 'CVS Walgreens pharmacy' },
      { label: '☕ 找附近咖啡廳', q: 'Coffee shop' }
    ],
    nearbyPresets: {
      losangeles: [
        { id: 'us-n1', name: 'In-N-Out Burger', type: '餐廳', distance: '450m', walkMin: 6, rating: 4.6, price: '$8–14', openNow: true, tag: '美西必吃' },
        { id: 'us-n2', name: 'Trader Joe\'s 超市', type: '藥妝', distance: '520m', walkMin: 7, rating: 4.6, price: '伴手禮天堂', openNow: true, tag: '平價好買' }
      ],
      newyork: [
        { id: 'us-n3', name: '中央公園 Central Park', type: '景點', distance: '400m', walkMin: 5, rating: 4.8, price: '免費', openNow: true, tag: '經典地標' }
      ]
    }
  },

  OTHER: {
    code: 'OTHER',
    flag: '🌍',
    name: '其他國家（自訂）',
    mapQuery: '',
    timezone: 'UTC',
    currencyCode: 'USD',
    currencySymbol: '$',
    currencyName: '當地貨幣',
    defaultRateTwd: 32.5,
    defaultBudget: 2000,
    defaultConvAmount: 100,
    taxFreeThreshold: 0,
    taxFreeRate: 0,
    speechLang: 'en-US',
    phraseLabel: '英語卡',
    phraseTitle: '手指英語溝通卡',
    taxiHeaderLocal: 'Please take me to this hotel',
    taxiHeaderZh: '司機先生，請載我到這間飯店',
    taxiSpoken: (name, addr) => `Please take me to ${name}, ${addr}.`,
    isTropical: false,
    extraNavEngine: null,
    paymentOptions: ['信用卡', '現金', '交通卡'],
    travelTips: {
      voltage: '出發前請確認目的地電壓與是否需帶萬用轉接頭',
      tipping: '依當地習慣確認是否需給小費',
      localTip: '可在「當日城市 → 自行新增」輸入全球任意城市名稱，自動抓當地天氣與時區。'
    },
    cities: {
      london: { name: '倫敦', lat: 51.5072, lng: -0.1276, query: 'London UK' },
      sydney: { name: '雪梨', lat: -33.8688, lng: 151.2093, query: 'Sydney Australia' },
      vancouver: { name: '溫哥華', lat: 49.2827, lng: -123.1207, query: 'Vancouver Canada' },
      hongkong: { name: '香港', lat: 22.3193, lng: 114.1694, query: 'Hong Kong' },
      macau: { name: '澳門', lat: 22.1987, lng: 113.5439, query: 'Macau' }
    },
    pricePlatforms: [
      { id: 'amazon-global', name: 'Amazon 全球', desc: '查詢國際標準參考售價', buildUrl: (q) => `https://www.amazon.com/s?k=${encodeURIComponent(q)}` },
      { id: 'google-global', name: 'Google 購物', desc: '快速搜尋各地通路價格', buildUrl: (q) => `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(q)}` }
    ],
    quickKeywords: [
      { zh: '當地伴手禮', local: 'souvenir', category: '伴手禮', refPrice: 20 },
      { zh: '巧克力禮盒', local: 'chocolate gift box', category: '伴手禮', refPrice: 15 }
    ],
    phrases: EN_PHRASE_CARDS,
    emergencyNumbers: [
      { icon: '🆘', label: '國際通用緊急電話', num: '112', desc: '多數國家手機皆可撥打' },
      { icon: '🇹🇼', label: '外交部旅外國人急難救助專線', num: '+886-800-085-095', desc: '24 小時全球中文急難專線' }
    ],
    defaultTickets: [
      { id: 'tk-other-1', title: '電子機票／簽證與訂房確認單', category: '入境通關', note: '登機與入境備查', image: '' }
    ],
    defaultHotel: { name: '當地住宿飯店（請編輯）', jpName: '', address: '請輸入飯店完整地址', phone: '' },
    defaultArrAirport: '目的地機場',
    nearbyQuickSearches: [
      { label: '🍽️ 找附近餐廳', q: 'Restaurant' },
      { label: '☕ 找附近咖啡廳', q: 'Cafe' },
      { label: '💊 找附近藥局', q: 'Pharmacy' },
      { label: '🛒 找附近超市', q: 'Supermarket' }
    ],
    nearbyPresets: {}
  }
};

export function getCountryProfile(countryCode = 'JP') {
  return COUNTRY_PROFILES[countryCode] || COUNTRY_PROFILES.JP;
}

// Country x Time-of-Day (Day 06:00-17:59 / Night 18:00-05:59) High-Contrast Theme Palettes
export const COUNTRY_THEMES = {
  JP: {
    day: {
      name: '京都和紙・日間',
      scheme: 'light',
      outerBg: '#DFDAD0', bg: '#ECE8E0', card: '#FFFFFF',
      glassTop: 'rgba(236, 232, 224, 0.90)', floatingBar: 'rgba(255, 255, 255, 0.90)',
      primary: '#3E7043', deep: '#245937', tint: '#E6F0E7', tintText: '#245937',
      accentBg: '#FAF2DE', accentText: '#4A3810', accentBorder: 'rgba(196, 147, 50, 0.42)',
      danger: '#9E2E22', dangerBg: '#FBEAE8',
      ink: '#1A1A18', muted: '#57544E', inputBg: '#F5F2EC', sep: 'rgba(26, 26, 24, 0.12)'
    },
    night: {
      name: '京都夜燈・夜間',
      scheme: 'dark',
      outerBg: '#101311', bg: '#171B18', card: '#222823',
      glassTop: 'rgba(23, 27, 24, 0.90)', floatingBar: 'rgba(34, 40, 35, 0.92)',
      primary: '#5B9A62', deep: '#35663C', tint: '#283A2B', tintText: '#CBEAD0',
      accentBg: '#332B1D', accentText: '#F6DBA2', accentBorder: 'rgba(207, 160, 62, 0.45)',
      danger: '#F07B70', dangerBg: '#3A2220',
      ink: '#F5F2EB', muted: '#B8B4A9', inputBg: '#1B201C', sep: 'rgba(245, 242, 235, 0.14)'
    }
  },
  TW: {
    day: {
      name: '玉山茶青・日間',
      scheme: 'light',
      outerBg: '#DCE3DE', bg: '#EBF0EC', card: '#FFFFFF',
      glassTop: 'rgba(235, 240, 236, 0.90)', floatingBar: 'rgba(255, 255, 255, 0.90)',
      primary: '#2B6E63', deep: '#1C4E46', tint: '#E2F1EE', tintText: '#1C4E46',
      accentBg: '#FCF2DC', accentText: '#573D0B', accentBorder: 'rgba(199, 145, 42, 0.45)',
      danger: '#A62D24', dangerBg: '#FCEBEA',
      ink: '#161C1A', muted: '#4F5D59', inputBg: '#F4F7F5', sep: 'rgba(22, 28, 26, 0.12)'
    },
    night: {
      name: '九份燈火・夜間',
      scheme: 'dark',
      outerBg: '#0E1312', bg: '#151C1B', card: '#1E2827',
      glassTop: 'rgba(21, 28, 27, 0.90)', floatingBar: 'rgba(30, 40, 39, 0.92)',
      primary: '#4FB0A0', deep: '#2B6E63', tint: '#213B37', tintText: '#BCECE3',
      accentBg: '#362A18', accentText: '#F7D89C', accentBorder: 'rgba(227, 169, 64, 0.45)',
      danger: '#F27C75', dangerBg: '#3B2020',
      ink: '#EFF5F3', muted: '#A9BDB8', inputBg: '#192221', sep: 'rgba(239, 245, 243, 0.14)'
    }
  },
  KR: {
    day: {
      name: '韓紙青瓷・日間',
      scheme: 'light',
      outerBg: '#DCE4E9', bg: '#EAEFF2', card: '#FFFFFF',
      glassTop: 'rgba(234, 239, 242, 0.90)', floatingBar: 'rgba(255, 255, 255, 0.90)',
      primary: '#2B5B84', deep: '#1D3F5E', tint: '#E3EEF7', tintText: '#1D3F5E',
      accentBg: '#FDF0E6', accentText: '#6B3410', accentBorder: 'rgba(212, 122, 66, 0.42)',
      danger: '#B23A48', dangerBg: '#FCECEF',
      ink: '#182026', muted: '#4E5D69', inputBg: '#F2F6F8', sep: 'rgba(24, 32, 38, 0.12)'
    },
    night: {
      name: '首爾漢江・夜間',
      scheme: 'dark',
      outerBg: '#0D1218', bg: '#131A22', card: '#1D2733',
      glassTop: 'rgba(19, 26, 34, 0.90)', floatingBar: 'rgba(29, 39, 51, 0.92)',
      primary: '#5594C9', deep: '#2B5B84', tint: '#22364A', tintText: '#C8E4FB',
      accentBg: '#35281E', accentText: '#F8CBA8', accentBorder: 'rgba(224, 142, 85, 0.45)',
      danger: '#F2848E', dangerBg: '#3B2125',
      ink: '#F2F6FA', muted: '#AEBDCB', inputBg: '#17202A', sep: 'rgba(242, 246, 250, 0.14)'
    }
  },
  TH: {
    day: {
      name: '暹羅翡翠・日間',
      scheme: 'light',
      outerBg: '#E6DFCE', bg: '#F3EFE4', card: '#FFFFFF',
      glassTop: 'rgba(243, 239, 228, 0.90)', floatingBar: 'rgba(255, 255, 255, 0.90)',
      primary: '#1F6E5C', deep: '#144D40', tint: '#E0F2EE', tintText: '#144D40',
      accentBg: '#FDF3D7', accentText: '#5E4208', accentBorder: 'rgba(212, 155, 39, 0.45)',
      danger: '#A83232', dangerBg: '#FCEAEA',
      ink: '#1E1B16', muted: '#5D5548', inputBg: '#F8F5EC', sep: 'rgba(30, 27, 22, 0.12)'
    },
    night: {
      name: '曼谷夜市・夜間',
      scheme: 'dark',
      outerBg: '#0E1413', bg: '#141D1B', card: '#1E2B28',
      glassTop: 'rgba(20, 29, 27, 0.90)', floatingBar: 'rgba(30, 43, 40, 0.92)',
      primary: '#3FA38B', deep: '#1F6E5C', tint: '#213D36', tintText: '#C2F0E5',
      accentBg: '#342B18', accentText: '#F8DF9D', accentBorder: 'rgba(224, 172, 58, 0.45)',
      danger: '#F08080', dangerBg: '#3B2222',
      ink: '#F5F2EA', muted: '#B4BEB9', inputBg: '#182320', sep: 'rgba(245, 242, 234, 0.14)'
    }
  },
  SG: {
    day: {
      name: '獅城翠綠・日間',
      scheme: 'light',
      outerBg: '#DCE8E3', bg: '#EAF2EF', card: '#FFFFFF',
      glassTop: 'rgba(234, 242, 239, 0.90)', floatingBar: 'rgba(255, 255, 255, 0.90)',
      primary: '#0F766E', deep: '#115E59', tint: '#DCF2EF', tintText: '#115E59',
      accentBg: '#FEF3DC', accentText: '#62400A', accentBorder: 'rgba(217, 138, 43, 0.45)',
      danger: '#B43434', dangerBg: '#FDECEC',
      ink: '#142220', muted: '#49615D', inputBg: '#F2F8F6', sep: 'rgba(20, 34, 32, 0.12)'
    },
    night: {
      name: '濱海灣夜・夜間',
      scheme: 'dark',
      outerBg: '#0C1313', bg: '#121C1C', card: '#1B2A2A',
      glassTop: 'rgba(18, 28, 28, 0.90)', floatingBar: 'rgba(27, 42, 42, 0.92)',
      primary: '#35A79C', deep: '#0F766E', tint: '#1E3B39', tintText: '#C2F2EC',
      accentBg: '#342A1B', accentText: '#F8DCA4', accentBorder: 'rgba(226, 157, 66, 0.45)',
      danger: '#F08080', dangerBg: '#3B2222',
      ink: '#F1F7F6', muted: '#A8BFBC', inputBg: '#162323', sep: 'rgba(241, 247, 246, 0.14)'
    }
  },
  EU: {
    day: {
      name: '歐陸羊皮・日間',
      scheme: 'light',
      outerBg: '#E2DDD4', bg: '#EFECE6', card: '#FFFFFF',
      glassTop: 'rgba(239, 236, 230, 0.90)', floatingBar: 'rgba(255, 255, 255, 0.90)',
      primary: '#2F4875', deep: '#1E3256', tint: '#E5ECF7', tintText: '#1E3256',
      accentBg: '#FBF1DC', accentText: '#593E0D', accentBorder: 'rgba(196, 143, 45, 0.45)',
      danger: '#9E2A2B', dangerBg: '#FBEAEC',
      ink: '#1A1D24', muted: '#545A68', inputBg: '#F6F4EF', sep: 'rgba(26, 29, 36, 0.12)'
    },
    night: {
      name: '巴黎星夜・夜間',
      scheme: 'dark',
      outerBg: '#0E1018', bg: '#151822', card: '#202534',
      glassTop: 'rgba(21, 24, 34, 0.90)', floatingBar: 'rgba(32, 37, 52, 0.92)',
      primary: '#6386C4', deep: '#2F4875', tint: '#26334D', tintText: '#D0E0FA',
      accentBg: '#332B1D', accentText: '#F5DBA3', accentBorder: 'rgba(214, 161, 62, 0.45)',
      danger: '#F07C80', dangerBg: '#3A2124',
      ink: '#F3F4F8', muted: '#B2B8C8', inputBg: '#1A1E2B', sep: 'rgba(243, 244, 248, 0.14)'
    }
  },
  US: {
    day: {
      name: '美式丹寧・日間',
      scheme: 'light',
      outerBg: '#DEE4EC', bg: '#ECEFF3', card: '#FFFFFF',
      glassTop: 'rgba(236, 239, 243, 0.90)', floatingBar: 'rgba(255, 255, 255, 0.90)',
      primary: '#2B5082', deep: '#1D375C', tint: '#E4ECF7', tintText: '#1D375C',
      accentBg: '#FBF2DF', accentText: '#5A3E0C', accentBorder: 'rgba(201, 139, 43, 0.45)',
      danger: '#A82C2C', dangerBg: '#FCEAEA',
      ink: '#171C24', muted: '#505A69', inputBg: '#F4F6F9', sep: 'rgba(23, 28, 36, 0.12)'
    },
    night: {
      name: '都會星夜・夜間',
      scheme: 'dark',
      outerBg: '#0D1119', bg: '#141923', card: '#1E2635',
      glassTop: 'rgba(20, 25, 35, 0.90)', floatingBar: 'rgba(30, 38, 53, 0.92)',
      primary: '#5D8AD1', deep: '#2B5082', tint: '#24344E', tintText: '#CEE1FC',
      accentBg: '#342B1D', accentText: '#F6DCA3', accentBorder: 'rgba(217, 158, 61, 0.45)',
      danger: '#F07D7D', dangerBg: '#3A2222',
      ink: '#F2F5FA', muted: '#B0BACB', inputBg: '#181F2C', sep: 'rgba(242, 245, 250, 0.14)'
    }
  }
};

export function getThemePalette(countryCode = 'JP', isNight = false) {
  const entry = COUNTRY_THEMES[countryCode] || COUNTRY_THEMES.JP;
  return isNight ? entry.night : entry.day;
}

export function getLocalGreeting(countryCode = 'JP', phase = 'day', cityName = '') {
  const c = cityName ? ` ${cityName}` : '';
  const map = {
    JP: { morning: `おはよう${c}`, day: `こんにちは${c}`, sunset: `もうすぐ夕方${c}`, night: `こんばんは${c}` },
    TW: { morning: `早安${c}`, day: `午安${c}`, sunset: `黃昏時分${c}`, night: `晚安${c}` },
    KR: { morning: `좋은 아침${c}`, day: `안녕하세요${c}`, sunset: `노을 시간${c}`, night: `편안한 밤${c}` },
    TH: { morning: `สวัสดีตอนเช้า${c}`, day: `สวัสดี${c}`, sunset: `ยามเย็น${c}`, night: `ราตรีสวัสดิ์${c}` },
    SG: { morning: `Good morning${c}`, day: `Hello${c}`, sunset: `Golden hour${c}`, night: `Good evening${c}` },
    EU: { morning: `Bonjour${c}`, day: `Bon après-midi${c}`, sunset: `Heure dorée${c}`, night: `Bonsoir${c}` },
    US: { morning: `Good morning${c}`, day: `Good afternoon${c}`, sunset: `Golden hour${c}`, night: `Good evening${c}` },
    OTHER: { morning: `早安${c}`, day: `午安${c}`, sunset: `黃昏時分${c}`, night: `晚安${c}` }
  };
  const group = map[countryCode] || map.OTHER;
  return group[phase] || group.day;
}

export function getLandmarkWatermarkSvg(countryCode = 'JP') {
  const svgs = {
    JP: `<svg viewBox="0 0 210 112" class="w-full h-full" aria-hidden="true">
      <path fill="currentColor" opacity="0.72" d="M8 112 C34 102 58 68 72 34 L94 34 C108 68 132 102 158 112 Z"/>
      <path fill="var(--t-card)" opacity="0.92" d="M72 34 L94 34 L103 54 L94 49 L87 56 L80 48 L72 54 L65 50 Z"/>
      <g fill="currentColor">
        <path d="M132 42 Q165 34 198 42 L196 48 Q165 42 134 48 Z"/>
        <rect x="139" y="53" width="52" height="5" rx="2"/>
        <rect x="145" y="45" width="7" height="67" rx="1.5"/>
        <rect x="178" y="45" width="7" height="67" rx="1.5"/>
        <rect x="162.5" y="43" width="5" height="12" rx="1"/>
      </g>
    </svg>`,
    TW: `<svg viewBox="0 0 210 112" class="w-full h-full" aria-hidden="true">
      <path fill="currentColor" opacity="0.35" d="M0 112 L42 66 L76 86 L122 50 L162 82 L210 64 L210 112 Z"/>
      <g fill="currentColor">
        <rect x="155" y="8" width="2.6" height="16"/>
        <rect x="151" y="22" width="10.6" height="8" rx="1.5"/>
        <path d="M148 31 h16.6 l2.4 9 h-21.4 Z"/>
        <path d="M147 41 h18.6 l2.6 9 h-23.8 Z"/>
        <path d="M146 51 h20.6 l2.6 9 h-25.8 Z"/>
        <path d="M145 61 h22.6 l2.6 9 h-27.8 Z"/>
        <path d="M144 71 h24.6 l2.6 9 h-29.8 Z"/>
        <path d="M142 81 h28.6 l4 31 h-36.6 Z"/>
      </g>
      <g fill="currentColor" opacity="0.8">
        <line x1="88" y1="0" x2="88" y2="26" stroke="currentColor" stroke-width="2"/>
        <rect x="81" y="25" width="14" height="3.5" rx="1"/>
        <ellipse cx="88" cy="40" rx="12" ry="13"/>
        <rect x="82" y="51" width="12" height="3" rx="1"/>
        <path d="M88 54 v12" stroke="currentColor" stroke-width="2"/>
      </g>
    </svg>`,
    KR: `<svg viewBox="0 0 210 112" class="w-full h-full" aria-hidden="true">
      <g fill="currentColor" opacity="0.82">
        <path d="M22 68 Q68 58 92 42 Q116 58 162 68 L154 74 Q92 64 30 74 Z"/>
        <path d="M40 73 h104 v39 h-104 Z" opacity="0.28"/>
        <rect x="44" y="73" width="7" height="39"/>
        <rect x="70" y="73" width="7" height="39"/>
        <rect x="107" y="73" width="7" height="39"/>
        <rect x="133" y="73" width="7" height="39"/>
        <path d="M84 112 v-22 a8 8 0 0 1 16 0 v22 Z" opacity="0.5"/>
      </g>
      <g fill="currentColor">
        <rect x="176" y="6" width="2.4" height="22"/>
        <path d="M167 34 h20 l-2 11 h-16 Z"/>
        <rect x="173" y="45" width="8" height="67"/>
      </g>
    </svg>`,
    TH: `<svg viewBox="0 0 210 112" class="w-full h-full" aria-hidden="true">
      <g fill="currentColor" opacity="0.78">
        <path d="M72 112 L78 72 L86 58 L90 22 L94 58 L102 72 L108 112 Z"/>
        <path d="M134 112 L140 62 L148 44 L152 10 L156 44 L164 62 L170 112 Z"/>
        <rect x="112" y="84" width="18" height="28" opacity="0.45"/>
        <path d="M36 112 L48 80 L60 112 Z" opacity="0.5"/>
      </g>
    </svg>`,
    SG: `<svg viewBox="0 0 210 112" class="w-full h-full" aria-hidden="true">
      <g fill="currentColor">
        <path d="M22 38 Q92 26 172 34 L168 44 Q92 38 26 48 Z"/>
        <rect x="38" y="45" width="18" height="67" opacity="0.82"/>
        <rect x="78" y="41" width="18" height="71" opacity="0.82"/>
        <rect x="118" y="41" width="18" height="71" opacity="0.82"/>
        <path d="M156 112 v-34 a16 16 0 0 1 32 0 v34 Z" opacity="0.45"/>
      </g>
    </svg>`,
    EU: `<svg viewBox="0 0 210 112" class="w-full h-full" aria-hidden="true">
      <g fill="currentColor" opacity="0.65">
        <rect x="30" y="54" width="74" height="9" rx="1"/>
        <path d="M35 63 h64 v49 h-18 v-24 a14 14 0 0 0 -28 0 v24 h-18 Z"/>
      </g>
      <g fill="currentColor">
        <path d="M161 6 L163 6 L166 42 L176 76 L191 112 L178 112 Q162 84 146 112 L133 112 L148 76 L158 42 Z"/>
        <rect x="148" y="66" width="28" height="4" rx="1"/>
        <rect x="154" y="42" width="16" height="3.5" rx="1"/>
      </g>
    </svg>`,
    US: `<svg viewBox="0 0 210 112" class="w-full h-full" aria-hidden="true">
      <g fill="currentColor">
        <rect x="28" y="64" width="24" height="48" opacity="0.45"/>
        <rect x="58" y="48" width="26" height="64" opacity="0.65"/>
        <rect x="130" y="34" width="24" height="78"/>
        <rect x="136" y="20" width="12" height="14"/>
        <rect x="140.5" y="4" width="3" height="17"/>
        <rect x="162" y="56" width="32" height="56" opacity="0.55"/>
        <path d="M0 96 Q50 74 102 96 T210 96" fill="none" stroke="currentColor" stroke-width="3" opacity="0.45"/>
      </g>
    </svg>`,
    OTHER: `<svg viewBox="0 0 210 112" class="w-full h-full" aria-hidden="true">
      <path fill="currentColor" opacity="0.45" d="M0 112 L52 56 L92 86 L138 38 L184 82 L210 66 L210 112 Z"/>
      <circle cx="164" cy="30" r="14" fill="currentColor" opacity="0.65"/>
    </svg>`
  };
  return svgs[countryCode] || svgs.OTHER;
}

// Season & Country-aware Packing Checklist
export function createPackingListForTrip(countryCode = 'JP', startDate = '2026-12-15') {
  const profile = getCountryProfile(countryCode);
  const month = startDate ? Number(startDate.split('-')[1]) : 12;
  const isWarmSeason = profile.isTropical || (month >= 5 && month <= 9);

  const items = countryCode === 'TW'
    ? [
        { id: 'pk-1', category: '證件與金錢', name: '身分證、健保卡（及敬老／愛心卡）', packed: false },
        { id: 'pk-2', category: '證件與金錢', name: '高鐵／台鐵車票與訂房確認截圖', packed: false },
        { id: 'pk-3', category: '證件與金錢', name: '台幣現金、信用卡＆悠遊卡／一卡通', packed: false },
        { id: 'pk-5', category: '網路與 3C', name: '行動電源', packed: false },
        { id: 'pk-6', category: '網路與 3C', name: '手機充電線＆充電器', packed: false }
      ]
    : [
        { id: 'pk-1', category: '證件與金錢', name: '護照（確認效期滿 6 個月）', packed: false },
        {
          id: 'pk-2',
          category: '證件與金錢',
          name: countryCode === 'JP' ? 'Visit Japan Web 入境 QR Code 截圖' : countryCode === 'US' ? 'ESTA 電子授權與飯店確認單' : '入境電子申報／簽證與訂房截圖',
          packed: false
        },
        { id: 'pk-3', category: '證件與金錢', name: `${profile.currencyName}現金＆信用卡（開通海外刷卡）`, packed: false },
        { id: 'pk-4', category: '網路與 3C', name: `${profile.name}網卡／eSIM 設定資訊`, packed: false },
        { id: 'pk-5', category: '網路與 3C', name: '行動電源（放隨身行李，不可託運）', packed: false },
        { id: 'pk-6', category: '網路與 3C', name: '手機充電線＆充電器', packed: false }
      ];

  if (['KR', 'SG', 'EU', 'OTHER'].includes(countryCode)) {
    items.push({ id: 'pk-plug', category: '網路與 3C', name: `轉接頭（${profile.travelTips.voltage.split('（')[0]}）`, packed: false });
  }

  if (isWarmSeason) {
    items.push(
      { id: 'pk-w1', category: '衣物與防曬雨具', name: '透氣短袖＆薄長袖防曬外套', packed: false },
      { id: 'pk-w2', category: '衣物與防曬雨具', name: '太陽眼鏡＆遮陽帽', packed: false },
      { id: 'pk-w3', category: '衣物與防曬雨具', name: '防曬乳＆防蚊液', packed: false },
      { id: 'pk-w4', category: '衣物與防曬雨具', name: '輕量晴雨兩用折疊傘', packed: false }
    );
  } else {
    items.push(
      { id: 'pk-c1', category: '冬季衣物與雨具', name: '發熱衣＆保暖長袖', packed: false },
      { id: 'pk-c2', category: '冬季衣物與雨具', name: '防風羽絨外套', packed: false },
      { id: 'pk-c3', category: '冬季衣物與雨具', name: '手套、圍巾＆毛帽', packed: false },
      { id: 'pk-c4', category: '冬季衣物與雨具', name: '輕量摺疊傘', packed: false }
    );
  }

  items.push(
    { id: 'pk-m1', category: '藥品與小物', name: '個人常備藥（處方藥／感冒／腸胃）', packed: false },
    { id: 'pk-m2', category: '藥品與小物', name: isWarmSeason ? '濕紙巾＆電解質粉' : '護唇膏＆乳液（冬季乾燥）', packed: false },
    { id: 'pk-m3', category: '藥品與小物', name: '折疊環保購物袋', packed: false }
  );

  return items;
}
