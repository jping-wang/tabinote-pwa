const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const { initializeApp } = require('firebase-admin/app');
const { GoogleGenAI, Type } = require('@google/genai');

initializeApp();

const geminiApiKey = defineSecret('GEMINI_API_KEY');

const COMMON_OPTS = {
  region: 'asia-east1',
  secrets: [geminiApiKey],
  cors: true
};

function requireAuth(request) {
  if (!request.auth?.uid) {
    throw new HttpsError('unauthenticated', '請先登入帳號後再使用 AI 助手。');
  }
}

function getAiClient() {
  const key = geminiApiKey.value();
  if (!key) {
    throw new HttpsError('failed-precondition', '尚未設定 GEMINI_API_KEY Secret。');
  }
  return new GoogleGenAI({ apiKey: key });
}

exports.parseBookingEmail = onCall(COMMON_OPTS, async (request) => {
  requireAuth(request);
  const text = String(request.data?.text || '').trim();
  if (!text) {
    throw new HttpsError('invalid-argument', '請貼上訂房信或機票確認信內容。');
  }
  if (text.length > 15000) {
    throw new HttpsError('invalid-argument', '文字過長（上限 15,000 字），請只貼上主要訂位資訊。');
  }

  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: `請從以下旅遊確認信文字中萃取出結構化資訊（以繁體中文回覆）。若為機票請回傳 type="flight"；飯店住宿請回傳 type="hotel"；一般餐廳/活動/景點預約請回傳 type="spot"。\n\n確認信內容：\n${text}`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          type: { type: Type.STRING, description: 'flight, hotel, or spot' },
          title: { type: Type.STRING, description: '簡短標題（例：BR198 長榮航空 或 新宿王子大飯店）' },
          date: { type: Type.STRING, description: '日期 YYYY-MM-DD（找不到則空字串）' },
          endDate: { type: Type.STRING, description: '退房日期 YYYY-MM-DD（僅飯店需要，找不到則空字串）' },
          time: { type: Type.STRING, description: '開始時間 HH:MM（找不到則空字串）' },
          address: { type: Type.STRING, description: '完整地址（找不到則空字串）' },
          localName: { type: Type.STRING, description: '當地語言飯店/地點名稱（找不到則空字串）' },
          phone: { type: Type.STRING, description: '電話（找不到則空字串）' },
          bookingRef: { type: Type.STRING, description: '訂位代號/訂單編號（找不到則空字串）' },
          airline: { type: Type.STRING, description: '航空公司（僅航班）' },
          flightNo: { type: Type.STRING, description: '航班號碼（僅航班）' },
          depAirport: { type: Type.STRING, description: '出發機場（僅航班）' },
          arrAirport: { type: Type.STRING, description: '抵達機場（僅航班）' },
          arrTime: { type: Type.STRING, description: '抵達時間 HH:MM（僅航班）' },
          note: { type: Type.STRING, description: '其他重要提醒（行李額度、取消期限等）' }
        },
        required: ['type', 'title']
      }
    }
  });

  try {
    return JSON.parse(response.text || '{}');
  } catch (_) {
    throw new HttpsError('internal', 'AI 回傳格式無法解析，請稍後再試。');
  }
});

exports.checkRouteOrder = onCall(COMMON_OPTS, async (request) => {
  requireAuth(request);
  const dayLabel = String(request.data?.dayLabel || '今日行程').slice(0, 80);
  const cities = Array.isArray(request.data?.cities) ? request.data.cities.slice(0, 10).join('、') : '';
  const items = Array.isArray(request.data?.items) ? request.data.items.slice(0, 25) : [];

  if (items.length < 2) {
    throw new HttpsError('invalid-argument', '至少需要 2 個景點才能檢查順路度。');
  }

  const lines = items.map((it, idx) =>
    `${idx + 1}. [${it.time || '--:--'}] ${it.category || ''}｜${String(it.title || '').slice(0, 80)}${it.transport ? `（${String(it.transport).slice(0, 40)}）` : ''}`
  ).join('\n');

  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: `你是一位熟悉自由行路線規劃的旅遊助手。請檢查以下「${dayLabel}」（城市：${cities || '未指定'}）的行程順序是否順路、有沒有來回繞路或時間過緊的問題。\n\n行程：\n${lines}\n\n請用簡潔好讀的繁體中文條列回覆：\n1. 順路度評分（1-10）與一句總評\n2. 是否有明顯繞路或趕時間的地方\n3. 建議的調整順序（若已經很順路就鼓勵保持原順序）`,
    config: {
      temperature: 0.3
    }
  });

  return {
    advice: String(response.text || '').trim() || '暫時無法產生建議，請稍後再試。'
  };
});
