// Global free APIs (Open-Meteo weather with auto timezone + global geocoding + multi-currency exchange rate)
import { getCountryProfile } from './countries.js';

const WEATHER_CACHE_KEY = 'tabinote_weather_cache_v4';

function savePrunedCache(storageKey, cacheObj, maxAgeMs, maxEntries = 20) {
  const now = Date.now();
  const entries = Object.entries(cacheObj || {})
    .filter(([, v]) => v && typeof v.fetchedAt === 'number' && now - v.fetchedAt <= maxAgeMs)
    .sort((a, b) => b[1].fetchedAt - a[1].fetchedAt)
    .slice(0, maxEntries);
  const pruned = Object.fromEntries(entries);
  try {
    localStorage.setItem(storageKey, JSON.stringify(pruned));
  } catch (_) {
    try { localStorage.removeItem(storageKey); } catch (_) {}
  }
}

function shiftIsoYearBack(isoDate, yearsBack = 1) {
  const [y, m, d] = String(isoDate).split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const targetYear = y - yearsBack;
  const safeDay = (m === 2 && d === 29) ? 28 : d;
  return `${targetYear}-${String(m).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

function weatherCodeToMeta(code) {
  if (code === 0) return { icon: '☀️', label: '晴朗無雲' };
  if (code <= 3) return { icon: '⛅', label: '多雲時晴' };
  if (code <= 48) return { icon: '🌫️', label: '起霧陰天' };
  if (code <= 67) return { icon: '🌧️', label: '有雨' };
  if (code <= 77) return { icon: '❄️', label: '降雪' };
  if (code <= 82) return { icon: '🌦️', label: '陣雨' };
  return { icon: '⛈️', label: '雷雨' };
}

export function buildOutfitAdvice(temp, feelsLike, rainProb) {
  const parts = [];
  if (rainProb >= 50) {
    parts.push(`降雨機率 ${rainProb}%，出門請務必攜帶摺疊傘與防滑鞋`);
  } else if (rainProb >= 30) {
    parts.push(`降雨機率 ${rainProb}%，建議包裡備一把輕量摺疊傘`);
  } else {
    parts.push('降雨機率低，可免帶雨具');
  }

  if (feelsLike <= 4) {
    parts.push(`體感僅 ${Math.round(feelsLike)}°C，建議發熱衣＋厚羽絨外套＋圍巾手套`);
  } else if (feelsLike <= 10) {
    parts.push(`體感 ${Math.round(feelsLike)}°C 偏冷，建議洋蔥式穿搭加防風外套`);
  } else if (feelsLike <= 18) {
    parts.push(`體感 ${Math.round(feelsLike)}°C 微涼，薄長袖搭針織或輕外套即可`);
  } else if (feelsLike <= 27) {
    parts.push(`體感 ${Math.round(feelsLike)}°C 舒適微暖，透氣輕便穿著即可`);
  } else {
    parts.push(`體感 ${Math.round(feelsLike)}°C 炎熱，注意防曬、遮陽與補充水分`);
  }
  return parts.join('；') + '。';
}

export async function fetchCityWeather(cityKey, customCities = {}, countryCode = 'JP', isoDate = null) {
  const profile = getCountryProfile(countryCode);
  const allCities = { ...profile.cities, ...customCities };
  const fallbackCity = Object.values(profile.cities)[0] || { lat: 35.6762, lng: 139.6503 };
  const city = allCities[cityKey] || fallbackCity;

  let cache = {};
  try {
    cache = JSON.parse(localStorage.getItem(WEATHER_CACHE_KEY) || '{}');
  } catch (_) {}

  const dateKey = isoDate || 'today';
  const cacheId = `${countryCode}_${cityKey}_${dateKey}`;
  const cached = cache[cacheId];
  if (cached && Date.now() - cached.fetchedAt < 30 * 60 * 1000) {
    return cached.data;
  }

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lng}&current=temperature_2m,apparent_temperature,weather_code&daily=weather_code,precipitation_probability_max,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=16`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Weather API failed');
    const json = await res.json();

    const todayIso = json.current?.time?.slice(0, 10) || new Date().toISOString().slice(0, 10);
    const dailyTimes = json.daily?.time || [];
    const targetIdx = isoDate ? dailyTimes.indexOf(isoDate) : 0;

    let data;
    if (!isoDate || isoDate === todayIso) {
      const temp = json.current?.temperature_2m ?? 18;
      const feelsLike = json.current?.apparent_temperature ?? temp;
      const rainProb = json.daily?.precipitation_probability_max?.[0] ?? 20;
      const minT = json.daily?.temperature_2m_min?.[0] ?? temp - 3;
      const maxT = json.daily?.temperature_2m_max?.[0] ?? temp + 3;
      const meta = weatherCodeToMeta(json.current?.weather_code ?? 1);
      data = {
        live: true,
        sourceLabel: '即時',
        timezone: json.timezone || profile.timezone,
        icon: meta.icon,
        condition: meta.label,
        temp: `${Math.round(temp)}°C`,
        range: `${Math.round(minT)}°–${Math.round(maxT)}°C`,
        feelsLike: `${Math.round(feelsLike)}°C`,
        rainProb,
        advice: buildOutfitAdvice(temp, feelsLike, rainProb)
      };
    } else if (targetIdx >= 0) {
      const minT = json.daily.temperature_2m_min?.[targetIdx] ?? 15;
      const maxT = json.daily.temperature_2m_max?.[targetIdx] ?? 22;
      const avgT = (minT + maxT) / 2;
      const rainProb = json.daily.precipitation_probability_max?.[targetIdx] ?? 20;
      const meta = weatherCodeToMeta(json.daily.weather_code?.[targetIdx] ?? 1);
      data = {
        live: true,
        sourceLabel: '預報',
        timezone: json.timezone || profile.timezone,
        icon: meta.icon,
        condition: meta.label,
        temp: `${Math.round(minT)}°–${Math.round(maxT)}°C`,
        range: `${Math.round(minT)}°–${Math.round(maxT)}°C`,
        feelsLike: `${Math.round(avgT)}°C`,
        rainProb,
        advice: buildOutfitAdvice(avgT, minT, rainProb)
      };
    } else {
      // Outside 16-day forecast window: fetch exact historical date or last year's same date
      let queryDate = isoDate;
      const isFutureBeyondWindow = isoDate > todayIso;
      if (isFutureBeyondWindow) {
        queryDate = shiftIsoYearBack(isoDate, 1);
        if (queryDate >= todayIso) queryDate = shiftIsoYearBack(isoDate, 2);
      }
      const archUrl = `https://archive-api.open-meteo.com/v1/archive?latitude=${city.lat}&longitude=${city.lng}&start_date=${queryDate}&end_date=${queryDate}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto`;
      const archRes = await fetch(archUrl);
      if (!archRes.ok) throw new Error('Archive API failed');
      const archJson = await archRes.json();
      const minT = archJson.daily?.temperature_2m_min?.[0];
      const maxT = archJson.daily?.temperature_2m_max?.[0];
      if (minT === undefined || maxT === undefined) throw new Error('No archive weather');
      const avgT = (minT + maxT) / 2;
      const precip = archJson.daily?.precipitation_sum?.[0] ?? 0;
      const rainProb = precip > 5 ? 70 : precip > 0.5 ? 45 : 15;
      const meta = weatherCodeToMeta(archJson.daily?.weather_code?.[0] ?? 1);
      data = {
        live: true,
        sourceLabel: isFutureBeyondWindow ? '往年同期' : '歷史',
        timezone: archJson.timezone || json.timezone || profile.timezone,
        icon: meta.icon,
        condition: meta.label,
        temp: `${Math.round(minT)}°–${Math.round(maxT)}°C`,
        range: `${Math.round(minT)}°–${Math.round(maxT)}°C`,
        feelsLike: `${Math.round(avgT)}°C`,
        rainProb,
        advice: buildOutfitAdvice(avgT, minT, rainProb)
      };
    }

    cache[cacheId] = { fetchedAt: Date.now(), data };
    savePrunedCache(WEATHER_CACHE_KEY, cache, 6 * 60 * 60 * 1000, 48);
    return data;
  } catch (_) {
    if (cached?.data) return { ...cached.data, live: false };
    const isWarm = profile.isTropical;
    const fallbackFeels = isWarm ? 30 : 8;
    const fallbackRain = isWarm ? 40 : 20;
    return {
      live: false,
      sourceLabel: '預估',
      timezone: profile.timezone,
      icon: isWarm ? '🌤️' : '⛅',
      condition: '離線預估',
      temp: isWarm ? '30°C' : '10°C',
      range: isWarm ? '26°–33°C' : '5°–13°C',
      feelsLike: `${fallbackFeels}°C`,
      rainProb: fallbackRain,
      advice: buildOutfitAdvice(fallbackFeels, fallbackFeels, fallbackRain)
    };
  }
}

// Look up coordinates for any city worldwide, prioritizing the trip's countryCode when applicable
export async function geocodeCity(cityName, preferredCountryCode = 'JP') {
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=6&language=zh&format=json`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Geocode failed');
    const json = await res.json();
    const results = json.results || [];
    const countryHit = preferredCountryCode && preferredCountryCode !== 'EU' && preferredCountryCode !== 'OTHER'
      ? results.find((r) => r.country_code === preferredCountryCode)
      : null;
    const hit = countryHit || results[0];
    if (hit) {
      return {
        lat: hit.latitude,
        lng: hit.longitude,
        query: hit.name || cityName,
        timezone: hit.timezone || null
      };
    }
  } catch (_) {}
  const profile = getCountryProfile(preferredCountryCode);
  const first = Object.values(profile.cities)[0] || { lat: 35.6762, lng: 139.6503 };
  return { lat: first.lat, lng: first.lng, query: cityName, timezone: profile.timezone };
}

// Backward-compatible alias
export const geocodeJapanCity = (name) => geocodeCity(name, 'JP');

export async function fetchLiveRateToTwd(currencyCode = 'JPY') {
  const code = (currencyCode || 'JPY').toUpperCase();
  if (code === 'TWD') {
    return { rate: 1, updatedAt: new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' }) };
  }
  try {
    const res = await fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(code)}`);
    if (!res.ok) throw new Error('Rate API error');
    const json = await res.json();
    const twd = json?.rates?.TWD;
    if (typeof twd === 'number' && twd > 0) {
      const decimals = twd < 0.1 ? 5 : twd < 5 ? 4 : 2;
      return {
        rate: Number(twd.toFixed(decimals)),
        updatedAt: new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })
      };
    }
  } catch (_) {}
  return null;
}

export const fetchLiveJpyToTwdRate = () => fetchLiveRateToTwd('JPY');

const NEARBY_CACHE_KEY = 'tabinote_nearby_cache_v1';

function calcDistanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function mapOsmTagsToNearbyItem(el, originLat, originLng) {
  const tags = el.tags || {};
  const elLat = el.lat ?? el.center?.lat;
  const elLng = el.lon ?? el.center?.lon;
  if (elLat == null || elLng == null) return null;
  const name = tags['name:zh-Hant'] || tags['name:zh'] || tags.name || tags['name:en'] || '';
  if (!name) return null;

  let type = '景點';
  if (tags.amenity === 'cafe') type = '咖啡';
  else if (tags.amenity === 'restaurant' || tags.amenity === 'fast_food') type = '餐廳';
  else if (tags.shop === 'chemist' || tags.shop === 'convenience' || tags.shop === 'supermarket' || tags.shop === 'mall') type = '藥妝';
  else if (tags.tourism) type = '景點';

  const distM = calcDistanceMeters(originLat, originLng, elLat, elLng);
  const walkMin = Math.max(1, Math.round(distM / 75));
  const subParts = [];
  if (tags.cuisine) subParts.push(tags.cuisine.split(';')[0]);
  else if (tags.shop === 'chemist') subParts.push('藥妝');
  else if (tags.shop === 'convenience') subParts.push('超商');
  else if (tags.tourism) subParts.push('觀光景點');

  return {
    id: `osm-${el.type || 'n'}-${el.id}`,
    name,
    type,
    walkMin,
    distM: Math.round(distM),
    lat: elLat,
    lng: elLng,
    rating: '',
    price: subParts.join(' · ') || type,
    openNow: null,
    mapsUrl: ''
  };
}

export async function fetchNearbyPlaces(lat, lng) {
  if (lat == null || lng == null || isNaN(lat) || isNaN(lng)) return [];
  const cacheId = `${Number(lat).toFixed(2)}_${Number(lng).toFixed(2)}_v2`;
  let cache = {};
  try {
    cache = JSON.parse(localStorage.getItem(NEARBY_CACHE_KEY) || '{}');
  } catch (_) {}
  const cached = cache[cacheId];
  if (cached && Date.now() - cached.fetchedAt < 30 * 60 * 1000 && Array.isArray(cached.items)) {
    return cached.items;
  }

  const query = `[out:json][timeout:10];(
    nwr["amenity"~"^(restaurant|cafe|fast_food)$"](around:1200,${lat},${lng});
    nwr["shop"~"^(chemist|convenience|supermarket|mall)$"](around:1200,${lat},${lng});
    nwr["tourism"~"^(attraction|museum|viewpoint)$"](around:1200,${lat},${lng});
  );out center 45;`;

  const endpoints = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter'
  ];

  for (const endpoint of endpoints) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 9000);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const json = await res.json();
      const seen = new Set();
      const items = (json.elements || [])
        .map((el) => mapOsmTagsToNearbyItem(el, lat, lng))
        .filter((it) => {
          if (!it) return false;
          if (seen.has(it.name)) return false;
          seen.add(it.name);
          return true;
        })
        .sort((a, b) => a.distM - b.distM)
        .slice(0, 30);

      cache[cacheId] = { fetchedAt: Date.now(), items };
      savePrunedCache(NEARBY_CACHE_KEY, cache, 30 * 60 * 1000, 12);
      return items;
    } catch (_) {}
  }

  return cached?.items || null;
}

const GPLACES_CACHE_KEY = 'tabinote_gplaces_cache_v1';

function mapGooglePlaceToNearbyItem(place, originLat, originLng) {
  const name = place.displayName?.text || '';
  const pLat = place.location?.latitude;
  const pLng = place.location?.longitude;
  if (!name || pLat == null || pLng == null) return null;

  const types = place.types || [];
  let type = '景點';
  if (types.some((t) => t === 'cafe' || t === 'coffee_shop' || t === 'bakery')) type = '咖啡';
  else if (types.some((t) => t.includes('restaurant') || t === 'meal_takeaway')) type = '餐廳';
  else if (types.some((t) => ['drugstore', 'pharmacy', 'convenience_store', 'supermarket', 'department_store', 'shopping_mall'].includes(t))) type = '藥妝';

  const distM = calcDistanceMeters(originLat, originLng, pLat, pLng);
  const walkMin = Math.max(1, Math.round(distM / 75));
  const rating = place.rating
    ? `${place.rating} ★${place.userRatingCount ? ` (${place.userRatingCount})` : ''}`
    : '';
  const openNow = typeof place.currentOpeningHours?.openNow === 'boolean'
    ? place.currentOpeningHours.openNow
    : null;

  return {
    id: `gp-${place.id || name}`,
    name,
    type,
    walkMin,
    distM: Math.round(distM),
    lat: pLat,
    lng: pLng,
    rating,
    price: [place.primaryTypeDisplayName?.text, place.shortFormattedAddress].filter(Boolean).join(' · ') || type,
    openNow,
    mapsUrl: place.googleMapsUri || ''
  };
}

export async function fetchGoogleNearbyPlaces(lat, lng, apiKey, category = '全部') {
  const key = String(apiKey || '').trim();
  if (!key || lat == null || lng == null || isNaN(lat) || isNaN(lng)) {
    return { ok: false, error: '缺少 API 金鑰或座標', items: [] };
  }

  const cacheId = `${Number(lat).toFixed(2)}_${Number(lng).toFixed(2)}_${category}`;
  let cache = {};
  try {
    cache = JSON.parse(localStorage.getItem(GPLACES_CACHE_KEY) || '{}');
  } catch (_) {}
  const cached = cache[cacheId];
  if (cached && Date.now() - cached.fetchedAt < 20 * 60 * 1000 && Array.isArray(cached.items)) {
    return { ok: true, items: cached.items };
  }

  const includedTypesMap = {
    '餐廳': ['restaurant'],
    '咖啡': ['cafe', 'coffee_shop'],
    '藥妝': ['drugstore', 'pharmacy', 'convenience_store', 'department_store'],
    '景點': ['tourist_attraction', 'museum', 'park'],
    '全部': ['restaurant', 'cafe', 'drugstore', 'convenience_store', 'tourist_attraction']
  };

  try {
    const res = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': 'places.id,places.displayName,places.shortFormattedAddress,places.location,places.rating,places.userRatingCount,places.currentOpeningHours.openNow,places.primaryTypeDisplayName,places.types,places.googleMapsUri'
      },
      body: JSON.stringify({
        includedTypes: includedTypesMap[category] || includedTypesMap['全部'],
        maxResultCount: 20,
        languageCode: 'zh-TW',
        rankPreference: 'DISTANCE',
        locationRestriction: {
          circle: {
            center: { latitude: Number(lat), longitude: Number(lng) },
            radius: 1200.0
          }
        }
      })
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg = errJson?.error?.message || `HTTP ${res.status}`;
      return { ok: false, error: msg, items: cached?.items || [] };
    }

    const json = await res.json();
    const items = (json.places || [])
      .map((p) => mapGooglePlaceToNearbyItem(p, lat, lng))
      .filter(Boolean)
      .sort((a, b) => a.distM - b.distM);

    cache[cacheId] = { fetchedAt: Date.now(), items };
    savePrunedCache(GPLACES_CACHE_KEY, cache, 20 * 60 * 1000, 16);
    return { ok: true, items };
  } catch (err) {
    return { ok: false, error: err?.message || 'Google Places 連線失敗', items: cached?.items || [] };
  }
}
