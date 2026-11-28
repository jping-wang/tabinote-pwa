// Global free APIs (Open-Meteo weather with auto timezone + global geocoding + multi-currency exchange rate)
import { getCountryProfile } from './countries.js';

const WEATHER_CACHE_KEY = 'tabinote_weather_cache_v3';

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

export async function fetchCityWeather(cityKey, customCities = {}, countryCode = 'JP') {
  const profile = getCountryProfile(countryCode);
  const allCities = { ...profile.cities, ...customCities };
  const fallbackCity = Object.values(profile.cities)[0] || { lat: 35.6762, lng: 139.6503 };
  const city = allCities[cityKey] || fallbackCity;

  let cache = {};
  try {
    cache = JSON.parse(localStorage.getItem(WEATHER_CACHE_KEY) || '{}');
  } catch (_) {}

  const cacheId = `${countryCode}_${cityKey}`;
  const cached = cache[cacheId];
  if (cached && Date.now() - cached.fetchedAt < 30 * 60 * 1000) {
    return cached.data;
  }

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lng}&current=temperature_2m,apparent_temperature,weather_code&daily=precipitation_probability_max,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Weather API failed');
    const json = await res.json();

    const temp = json.current?.temperature_2m ?? 18;
    const feelsLike = json.current?.apparent_temperature ?? temp;
    const rainProb = json.daily?.precipitation_probability_max?.[0] ?? 20;
    const minT = json.daily?.temperature_2m_min?.[0] ?? temp - 3;
    const maxT = json.daily?.temperature_2m_max?.[0] ?? temp + 3;
    const meta = weatherCodeToMeta(json.current?.weather_code ?? 1);

    const data = {
      live: true,
      timezone: json.timezone || profile.timezone,
      icon: meta.icon,
      condition: meta.label,
      temp: `${Math.round(temp)}°C`,
      range: `${Math.round(minT)}°–${Math.round(maxT)}°C`,
      feelsLike: `${Math.round(feelsLike)}°C`,
      rainProb,
      advice: buildOutfitAdvice(temp, feelsLike, rainProb)
    };

    cache[cacheId] = { fetchedAt: Date.now(), data };
    localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(cache));
    return data;
  } catch (_) {
    if (cached?.data) return { ...cached.data, live: false };
    const isWarm = profile.isTropical;
    const fallbackFeels = isWarm ? 30 : 8;
    const fallbackRain = isWarm ? 40 : 20;
    return {
      live: false,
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
