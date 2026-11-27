// Live free APIs (Open-Meteo weather + geocoding + JPY/TWD exchange rate)
import { JAPAN_CITIES } from './data.js';

const WEATHER_CACHE_KEY = 'tabinote_weather_cache_v2';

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
  } else if (feelsLike <= 16) {
    parts.push(`體感 ${Math.round(feelsLike)}°C 微涼，薄長袖搭針織或輕外套即可`);
  } else {
    parts.push(`體感 ${Math.round(feelsLike)}°C 舒適，輕便穿著即可`);
  }
  return parts.join('；') + '。';
}

export async function fetchCityWeather(cityKey, customCities = {}) {
  const city = customCities[cityKey] || JAPAN_CITIES[cityKey] || JAPAN_CITIES.tokyo;
  let cache = {};
  try {
    cache = JSON.parse(localStorage.getItem(WEATHER_CACHE_KEY) || '{}');
  } catch (_) {}

  const cached = cache[cityKey];
  if (cached && Date.now() - cached.fetchedAt < 30 * 60 * 1000) {
    return cached.data;
  }

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lng}&current=temperature_2m,apparent_temperature,weather_code&daily=precipitation_probability_max,temperature_2m_max,temperature_2m_min&timezone=Asia%2FTokyo&forecast_days=1`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Weather API failed');
    const json = await res.json();

    const temp = json.current?.temperature_2m ?? 8;
    const feelsLike = json.current?.apparent_temperature ?? 5;
    const rainProb = json.daily?.precipitation_probability_max?.[0] ?? 20;
    const minT = json.daily?.temperature_2m_min?.[0] ?? 3;
    const maxT = json.daily?.temperature_2m_max?.[0] ?? 11;
    const meta = weatherCodeToMeta(json.current?.weather_code ?? 1);

    const data = {
      live: true,
      icon: meta.icon,
      condition: meta.label,
      temp: `${Math.round(temp)}°C`,
      range: `${Math.round(minT)}°–${Math.round(maxT)}°C`,
      feelsLike: `${Math.round(feelsLike)}°C`,
      rainProb,
      advice: buildOutfitAdvice(temp, feelsLike, rainProb)
    };

    cache[cityKey] = { fetchedAt: Date.now(), data };
    localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(cache));
    return data;
  } catch (_) {
    if (cached?.data) return { ...cached.data, live: false };
    const fallbackRain = cityKey === 'kyoto' ? 45 : 20;
    const fallbackFeels = cityKey === 'kawaguchiko' ? 2 : 6;
    return {
      live: false,
      icon: fallbackRain >= 40 ? '🌧️' : '⛅',
      condition: '離線預估',
      temp: cityKey === 'kawaguchiko' ? '5°C' : '9°C',
      range: cityKey === 'kawaguchiko' ? '0°–7°C' : '4°–11°C',
      feelsLike: `${fallbackFeels}°C`,
      rainProb: fallbackRain,
      advice: buildOutfitAdvice(8, fallbackFeels, fallbackRain)
    };
  }
}

// Look up coordinates for a user-added custom Japanese city via free Open-Meteo Geocoding
export async function geocodeJapanCity(cityName) {
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=5&language=zh&format=json`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Geocode failed');
    const json = await res.json();
    const results = json.results || [];
    const jpHit = results.find((r) => r.country_code === 'JP') || results[0];
    if (jpHit) {
      return { lat: jpHit.latitude, lng: jpHit.longitude, query: jpHit.name || cityName };
    }
  } catch (_) {}
  // Fallback to Tokyo coordinates if offline
  return { lat: 35.6762, lng: 139.6503, query: cityName };
}

export async function fetchLiveJpyToTwdRate() {
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/JPY');
    if (!res.ok) throw new Error('Rate API error');
    const json = await res.json();
    const twd = json?.rates?.TWD;
    if (typeof twd === 'number' && twd > 0) {
      return {
        rate: Number(twd.toFixed(4)),
        updatedAt: new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })
      };
    }
  } catch (_) {}
  return null;
}
