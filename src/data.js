// Завантаження даних погоди та моря (Open-Meteo: безкоштовно, без ключа, підтримує запити з браузера).
// Працює і в браузері, і в Node (GitHub Actions для сповіщень).

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const MARINE_URL = 'https://marine-api.open-meteo.com/v1/marine';

const WEATHER_VARS = [
  'temperature_2m', 'precipitation', 'cloud_cover', 'pressure_msl',
  'wind_speed_10m', 'wind_direction_10m', 'wind_gusts_10m', 'weather_code', 'visibility',
];
const MARINE_VARS = [
  'wave_height', 'wave_direction', 'wave_period',
  'wind_wave_height', 'swell_wave_height', 'swell_wave_direction', 'swell_wave_period',
  'sea_surface_temperature', 'sea_level_height_msl', 'ocean_current_velocity',
];

export const PAST_DAYS = 3;
export const FORECAST_DAYS = 7;

function buildUrl(base, lats, lons, vars, extra = {}) {
  const p = new URLSearchParams({
    latitude: lats.join(','),
    longitude: lons.join(','),
    hourly: vars.join(','),
    timezone: 'Europe/Madrid',
    past_days: String(PAST_DAYS),
    forecast_days: String(FORECAST_DAYS),
    ...extra,
  });
  return `${base}?${p}`;
}

export function forecastUrl(spots) {
  return buildUrl(FORECAST_URL, spots.map(s => s.lat), spots.map(s => s.lon), WEATHER_VARS, { wind_speed_unit: 'kmh' });
}
export function marineUrl(spots) {
  return buildUrl(MARINE_URL, spots.map(s => s.sea.lat), spots.map(s => s.sea.lon), MARINE_VARS, { cell_selection: 'sea' });
}

async function getJson(url, fetchImpl) {
  const r = await fetchImpl(url);
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url.split('?')[0]}`);
  return r.json();
}

// Open-Meteo віддає локальний час без зсуву: "2026-12-31T06:00" + utc_offset_seconds.
function toEpoch(local, offsetSec) {
  return Date.parse(local + 'Z') - offsetSec * 1000;
}

function normalize(weather, marine) {
  const wh = weather.hourly, mh = marine?.hourly;
  const off = weather.utc_offset_seconds ?? 0;
  const moff = marine?.utc_offset_seconds ?? off;
  const marineIdx = new Map();
  if (mh) mh.time.forEach((t, i) => marineIdx.set(toEpoch(t, moff), i));
  const val = (arr, i) => (arr && i != null && arr[i] != null ? arr[i] : null);
  return wh.time.map((t, i) => {
    const ts = toEpoch(t, off);
    const j = marineIdx.get(ts);
    return {
      t: ts,
      temp: val(wh.temperature_2m, i),
      precip: val(wh.precipitation, i),
      cloud: val(wh.cloud_cover, i),
      pres: val(wh.pressure_msl, i),
      wind: val(wh.wind_speed_10m, i),
      windDir: val(wh.wind_direction_10m, i),
      gust: val(wh.wind_gusts_10m, i),
      code: val(wh.weather_code, i),
      vis: val(wh.visibility, i),
      hs: val(mh?.wave_height, j),
      waveDir: val(mh?.wave_direction, j),
      tp: val(mh?.wave_period, j),
      windWaveH: val(mh?.wind_wave_height, j),
      swellH: val(mh?.swell_wave_height, j),
      swellDir: val(mh?.swell_wave_direction, j),
      swellT: val(mh?.swell_wave_period, j),
      sst: val(mh?.sea_surface_temperature, j),
      sl: val(mh?.sea_level_height_msl, j),
      current: val(mh?.ocean_current_velocity, j),
    };
  });
}

/**
 * Завантажує дані для всіх місць двома запитами.
 * @returns {Promise<{fetchedAt:number, spots: Object<string, {hours:Array}>, errors:string[]}>}
 */
export async function fetchAll(spots, fetchImpl = fetch) {
  const errors = [];
  const [w, m] = await Promise.allSettled([
    getJson(forecastUrl(spots), fetchImpl),
    getJson(marineUrl(spots), fetchImpl),
  ]);
  if (w.status !== 'fulfilled') throw new Error('Weather: ' + w.reason?.message);
  if (m.status !== 'fulfilled') errors.push('Marine: ' + m.reason?.message);
  const wa = Array.isArray(w.value) ? w.value : [w.value];
  const ma = m.status === 'fulfilled' ? (Array.isArray(m.value) ? m.value : [m.value]) : [];
  const out = {};
  spots.forEach((s, i) => {
    out[s.id] = { hours: normalize(wa[i], ma[i]) };
  });
  return { fetchedAt: Date.now(), source: 'Open-Meteo', spots: out, errors };
}
