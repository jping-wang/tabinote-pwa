const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { GoogleGenAI, Type } = require('@google/genai');

initializeApp();
const db = getFirestore();

const geminiApiKey = defineSecret('GEMINI_API_KEY');
const MAX_DAILY_AI_CALLS = 20;
const GEMINI_MODEL = 'gemini-3.5-flash-lite';

const COMMON_OPTS = {
  region: 'asia-east1',
  secrets: [geminiApiKey],
  cors: true
};

function todayTaipei() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

function requireAuth(request) {
  if (!request.auth?.uid) {
    throw new HttpsError('unauthenticated', '請先登入帳號後再使用 AI 助手。');
  }
  return request.auth.uid;
}

async function enforceAiQuota(request) {
  const uid = requireAuth(request);

  // Only allow users who belong to at least one collaborative room
  const roomSnap = await db.collection('rooms')
    .where('memberUids', 'array-contains', uid)
    .limit(1)
    .get();
  if (roomSnap.empty) {
    throw new HttpsError('permission-denied', '請先建立或加入一個旅遊群組，再使用 AI 功能。');
  }

  const today = todayTaipei();
  const usageRef = db.collection('ai_usage').doc(uid);

  const remaining = await db.runTransaction(async (tx) => {
    const snap = await tx.get(usageRef);
    const data = snap.exists ? snap.data() : {};
    const prevCount = data.date === today ? (Number(data.count) || 0) : 0;
    if (prevCount >= MAX_DAILY_AI_CALLS) {
      throw new HttpsError(
        'resource-exhausted',
        `今日 AI 使用次數已達上限（${MAX_DAILY_AI_CALLS} 次），請明天再試。`
      );
    }
    const nextCount = prevCount + 1;
    tx.set(usageRef, {
      date: today,
      count: nextCount,
      updatedAt: Date.now()
    });
    return MAX_DAILY_AI_CALLS - nextCount;
  });

  return { uid, remaining };
}

function getAiClient() {
  const key = geminiApiKey.value();
  if (!key) {
    throw new HttpsError('failed-precondition', '尚未設定 GEMINI_API_KEY Secret。');
  }
  return new GoogleGenAI({ apiKey: key });
}

async function generateWithGemini(params) {
  const ai = getAiClient();
  try {
    return await ai.models.generateContent({
      model: GEMINI_MODEL,
      ...params
    });
  } catch (err) {
    const status = Number(err?.status) || 0;
    console.error('Gemini API error:', status, err?.message || err);
    if (status === 429) {
      throw new HttpsError('resource-exhausted', 'AI 服務目前較繁忙，請稍候再試。');
    }
    if (status === 401 || status === 403) {
      throw new HttpsError('failed-precondition', 'GEMINI_API_KEY 無效或權限不足，請檢查後台設定。');
    }
    if (status === 404) {
      throw new HttpsError('failed-precondition', `AI 模型 (${GEMINI_MODEL}) 無法使用，請更新設定。`);
    }
    throw new HttpsError('internal', 'AI 服務暫時發生錯誤，請稍後再試。');
  }
}

function parseImageDataUrl(raw) {
  const str = String(raw || '').trim();
  const match = str.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    throw new HttpsError('invalid-argument', '圖片格式不支援，請上傳 JPG、PNG 或 WebP 圖片。');
  }
  const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const data = match[2].replace(/\s+/g, '');
  if (data.length > 7 * 1024 * 1024) {
    throw new HttpsError('invalid-argument', '圖片檔案過大，請重新選擇或縮小尺寸後再試。');
  }
  return { mimeType, data };
}

exports.parseBookingEmail = onCall(COMMON_OPTS, async (request) => {
  const { remaining } = await enforceAiQuota(request);
  const text = String(request.data?.text || '').trim();
  if (!text) {
    throw new HttpsError('invalid-argument', '請貼上訂房信或機票確認信內容。');
  }
  if (text.length > 15000) {
    throw new HttpsError('invalid-argument', '文字過長（上限 15,000 字），請只貼上主要訂位資訊。');
  }

  const response = await generateWithGemini({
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
    return { ...JSON.parse(response.text || '{}'), remainingQuota: remaining };
  } catch (_) {
    throw new HttpsError('internal', 'AI 回傳格式無法解析，請稍後再試。');
  }
});

exports.checkRouteOrder = onCall(COMMON_OPTS, async (request) => {
  const { remaining } = await enforceAiQuota(request);
  const dayLabel = String(request.data?.dayLabel || '今日行程').slice(0, 80);
  const cities = Array.isArray(request.data?.cities) ? request.data.cities.slice(0, 10).join('、') : '';
  const items = Array.isArray(request.data?.items) ? request.data.items.slice(0, 25) : [];

  if (items.length < 2) {
    throw new HttpsError('invalid-argument', '至少需要 2 個景點才能檢查順路度。');
  }

  const lines = items.map((it, idx) =>
    `${idx + 1}. [${it.time || '--:--'}] ${it.category || ''}｜${String(it.title || '').slice(0, 80)}${it.transport ? `（${String(it.transport).slice(0, 40)}）` : ''}`
  ).join('\n');

  const response = await generateWithGemini({
    contents: `你是一位熟悉自由行路線規劃的旅遊助手。請檢查以下「${dayLabel}」（城市：${cities || '未指定'}）的行程順序是否順路、有沒有來回繞路或時間過緊的問題。\n\n行程：\n${lines}\n\n請用簡潔好讀的繁體中文條列回覆：\n1. 順路度評分（1-10）與一句總評\n2. 是否有明顯繞路或趕時間的地方\n3. 建議的調整順序（若已經很順路就鼓勵保持原順序）`,
    config: {
      temperature: 0.3
    }
  });

  return {
    advice: String(response.text || '').trim() || '暫時無法產生建議，請稍後再試。',
    remainingQuota: remaining
  };
});

exports.translatePhoto = onCall(COMMON_OPTS, async (request) => {
  const { remaining } = await enforceAiQuota(request);
  const img = parseImageDataUrl(request.data?.imageDataUrl);
  const mode = request.data?.mode === 'medicine' ? 'medicine' : 'menu';

  const prompt = mode === 'medicine'
    ? '你是一位貼心的旅遊翻譯助手。請辨識這張藥妝／食品包裝照片，並用簡潔好讀的繁體中文回覆：\n1. 商品名稱（原文＋中文）\n2. 主要用途／功效\n3. 建議用法／用量\n4. 注意事項與禁忌提醒（如兒童、孕婦、過敏原或警語）'
    : '你是一位貼心的旅遊翻譯助手。請翻譯這張菜單照片，並用簡潔好讀的繁體中文條列回覆：\n1. 菜色名稱與價格（保留原文方便點餐指給店員看）\n2. 簡單口味／食材說明\n3. 過敏原與飲食提醒（是否含牛／豬／海鮮／花生／辣度等）';

  const response = await generateWithGemini({
    contents: [
      { inlineData: { mimeType: img.mimeType, data: img.data } },
      { text: prompt }
    ],
    config: {
      temperature: 0.2
    }
  });

  return {
    result: String(response.text || '').trim() || '無法辨識圖片文字，請拍清楚一點再試。',
    remainingQuota: remaining
  };
});

exports.parseReceipt = onCall(COMMON_OPTS, async (request) => {
  const { remaining } = await enforceAiQuota(request);
  const img = parseImageDataUrl(request.data?.imageDataUrl);
  const defaultCurrency = String(request.data?.defaultCurrency || 'JPY').slice(0, 8).toUpperCase();

  const response = await generateWithGemini({
    contents: [
      { inlineData: { mimeType: img.mimeType, data: img.data } },
      {
        text: `請辨識這張消費收據／發票照片，萃取出記帳欄位（以繁體中文回覆）。若看不出幣別請預設為 ${defaultCurrency}。category 請從「美食」「交通」「購物」「住宿」「門票」「其他」中選一個最適合的。`
      }
    ],
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: '店名與簡短消費摘要（例：松本清 藥妝）' },
          amount: { type: Type.NUMBER, description: '總金額（純數字）' },
          currency: { type: Type.STRING, description: '幣別代碼（如 JPY、TWD、KRW、USD）' },
          category: { type: Type.STRING, description: '美食、交通、購物、住宿、門票 或 其他' },
          date: { type: Type.STRING, description: '日期 YYYY-MM-DD（找不到則空字串）' },
          taxFree: { type: Type.BOOLEAN, description: '是否為免稅消費' },
          note: { type: Type.STRING, description: '主要品項簡述或備註' }
        },
        required: ['title', 'amount', 'currency', 'category']
      }
    }
  });

  try {
    return { ...JSON.parse(response.text || '{}'), remainingQuota: remaining };
  } catch (_) {
    throw new HttpsError('internal', '收據辨識結果無法解析，請稍後再試。');
  }
});
