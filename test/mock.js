// Генератор синтетичних відповідей Open-Meteo для тестів і скриншотів (НЕ реальні дані).
const H = 3600e3;

function localIso(t, off) {
  return new Date(t + off * 1000).toISOString().slice(0, 16);
}

export function mockResponses(spots, { start, hours = 240, stormDay = 2 } = {}) {
  const off = 3600; // CET
  const t0 = start ?? (() => { const d = new Date(); d.setUTCHours(0, 0, 0, 0); return +d - 3 * 24 * H - off * 1000; })();
  const time = Array.from({ length: hours }, (_, i) => localIso(t0 + i * H, off));
  const weather = spots.map((s, k) => ({
    utc_offset_seconds: off,
    hourly: {
      time,
      temperature_2m: time.map((_, i) => 12 + 3 * Math.sin((i % 24 - 9) / 24 * 2 * Math.PI)),
      precipitation: time.map((_, i) => (Math.floor(i / 24) === stormDay + 3 ? 1.5 : 0)),
      cloud_cover: time.map((_, i) => 40 + 40 * Math.sin(i / 17)),
      pressure_msl: time.map((_, i) => 1018 - 8 * Math.exp(-(((i / 24) - (stormDay + 3)) ** 2))),
      wind_speed_10m: time.map((_, i) => 12 + 18 * Math.exp(-(((i / 24) - (stormDay + 3)) ** 2))),
      wind_direction_10m: time.map(() => 300),
      wind_gusts_10m: time.map((_, i) => 20 + 35 * Math.exp(-(((i / 24) - (stormDay + 3)) ** 2))),
      weather_code: time.map(() => 3),
      visibility: time.map(() => 20000),
    },
  }));
  const marine = spots.map(() => ({
    utc_offset_seconds: off,
    hourly: {
      time,
      wave_height: time.map((_, i) => 1.2 + 2.2 * Math.exp(-(((i / 24) - (stormDay + 3)) ** 2) * 1.5)),
      wave_direction: time.map(() => 310),
      wave_period: time.map((_, i) => 10 + 4 * Math.exp(-(((i / 24) - (stormDay + 3)) ** 2))),
      wind_wave_height: time.map(() => 0.4),
      swell_wave_height: time.map(() => 1.0),
      swell_wave_direction: time.map(() => 310),
      swell_wave_period: time.map(() => 11),
      sea_surface_temperature: time.map(() => 13.8),
      sea_level_height_msl: time.map((_, i) => 1.5 * Math.cos(2 * Math.PI * (i - 3) / 12.42) * (1 + 0.25 * Math.cos(2 * Math.PI * i / (24 * 14.77)))),
      ocean_current_velocity: time.map(() => 0.2),
    },
  }));
  return { weather, marine };
}

export function mockFetch(spots, opts) {
  const { weather, marine } = mockResponses(spots, opts);
  return async (url) => ({
    ok: true,
    json: async () => (url.includes('marine') ? marine : weather),
  });
}
