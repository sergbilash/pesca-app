// Модель прогнозу клювання: сарго (поплавок, скелі/порти) і лубіна (спінінг з берега).
// Кожен фактор дає значення 0..1 і код причини (тексти — у i18n.js).
// Підсумок — зважене геометричне середнє: один дуже поганий фактор сильно знижує бал.
// Ваги та криві — експертна стартова оцінка; їх калібрує журнал уловів (див. calibration у journal.js).

import { sunTimes, solunarPeriods, tideExtremes, tideStateAt, tideKindAt, moonInfo } from './astro.js';

const H = 3600e3;

export const DEFAULT_SETTINGS = {
  waveLimit: 2.0,     // м: вище — «НЕ ЇХАТИ» на скелі
  waveCaution: 1.5,   // м: обережно
  gustLimit: 55,      // км/год
  nightFishing: false,
};

export const WEIGHTS = {
  lubina: { surf: .22, light: .18, tide: .16, wind: .12, water: .10, pressure: .08, sst: .06, season: .05, solunar: .03 },
  sargo:  { surf: .20, tide: .20, light: .14, wind: .14, water: .10, pressure: .07, sst: .07, season: .05, solunar: .03 },
};

const SEASON = {
  // Січень..Грудень — сезонність для берегової риболовлі в Галісії (орієнтир)
  lubina: [0.75, 0.7, 0.8, 0.9, 0.9, 0.75, 0.65, 0.65, 0.85, 1, 1, 0.85],
  sargo:  [0.9, 0.85, 0.85, 0.8, 0.75, 0.7, 0.7, 0.75, 0.85, 1, 1, 0.95],
};

export function angDiff(a, b) {
  const d = Math.abs(((a - b) % 360 + 360) % 360);
  return d > 180 ? 360 - d : d;
}

function lerpCurve(x, pts) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
    }
  }
  return pts[pts.length - 1][1];
}

/** Ефективна висота хвилі біля місця з урахуванням напрямку і захищеності. */
export function effectiveWave(h, spot) {
  if (h.hs == null) return null;
  const dir = h.waveDir ?? h.swellDir;
  let dirF = 1;
  if (dir != null) {
    const d = angDiff(dir, spot.facing);
    dirF = d <= 90 ? 0.4 + 0.6 * Math.cos(d * Math.PI / 180) : 0.4 * Math.max(0.25, (180 - d) / 90);
  }
  const hsEff = h.hs * spot.shelter * dirF;
  const tp = h.tp ?? h.swellT ?? 9;
  // Довгий період = більше енергії і небезпечні «серії» хвиль на скелях
  const power = hsEff * (1 + Math.max(0, tp - 10) * 0.06);
  return { hsEff, power, tp };
}

function windRel(h, spot) {
  if (h.windDir == null) return 'cross';
  const d = angDiff(h.windDir, spot.facing);
  return d < 60 ? 'onshore' : d > 120 ? 'offshore' : 'cross';
}

const f = (v, code, data) => ({ v: Math.max(0.05, Math.min(1, v)), code, data });

// ---------- фактори ----------

function surfFactor(sp, spot, h, w) {
  if (!w) return f(0.6, 'surf_unknown');
  const x = w.hsEff;
  if (spot.type === 'port') {
    const off = h.hs;
    const v = off > 1 && off < 3.5 ? 0.85 : off >= 3.5 ? 0.75 : 0.65;
    return f(v, off >= 1 ? 'surf_port_moving' : 'surf_port_calm', { hs: off });
  }
  const curve = sp === 'lubina'
    ? [[0, .25], [.4, .45], [.8, .95], [1.8, 1], [2.3, .6], [3, .15]]
    : [[0, .3], [.3, .5], [.6, .95], [1.4, 1], [1.8, .55], [2.5, .1]];
  const v = lerpCurve(x, curve);
  const code = x < 0.4 ? 'surf_flat' : x < 0.7 ? 'surf_low' : v >= 0.9 ? 'surf_good' : x > (sp === 'lubina' ? 2.3 : 1.8) ? 'surf_too_big' : 'surf_big';
  return f(v, code, { hs: +x.toFixed(1), tp: Math.round(w.tp) });
}

function lightFactor(sp, h, sun, w) {
  const t = h.t;
  if (t >= sun.sunrise - H && t <= sun.sunrise + 1.5 * H) return f(1, 'light_dawn');
  if (t >= sun.sunset - 1.5 * H && t <= sun.sunset + 0.5 * H) return f(1, 'light_dusk');
  const cloud = h.cloud ?? 50;
  let v = 0.45 + cloud / 100 * 0.3;
  if (sp === 'lubina' && w && w.hsEff > 1) v += 0.1;
  return f(v, cloud >= 70 ? 'light_overcast' : 'light_bright', { cloud: Math.round(cloud) });
}

function tideFactor(sp, ts) {
  if (!ts) return f(0.6, 'tide_unknown');
  const x = ts.hoursFromHigh;
  const kind = ts.kind;
  let v;
  if (sp === 'lubina') {
    v = x >= -3 && x <= 2 ? 1 : x >= -4 && x <= 3 ? 0.7 : 0.35;
    v *= kind === 'viva' ? 1 : kind === 'media' ? 0.92 : 0.78;
  } else {
    v = x >= -2.5 && x <= 1.5 ? 1 : x >= -3.5 && x <= 2.5 ? 0.75 : 0.35;
    v *= kind === 'viva' ? 1 : kind === 'media' ? 0.95 : 0.85;
  }
  const code = Math.abs(x) <= 1 ? 'tide_high' : x < 0 && x >= -4 ? 'tide_rising' : x > 0 && x <= 3 ? 'tide_ebb_early' : 'tide_low';
  return f(v, code, { h: +x.toFixed(1), range: +ts.range.toFixed(1), kind });
}

function windFactor(sp, h, spot) {
  const w = h.wind, g = h.gust ?? w;
  if (w == null) return f(0.6, 'wind_unknown');
  const rel = windRel(h, spot);
  let v;
  if (sp === 'lubina') {
    if (w < 8) v = 0.75;
    else if (w <= 25) v = rel === 'onshore' ? 1 : rel === 'cross' ? 0.85 : 0.6;
    else if (w <= 35) v = rel === 'offshore' ? 0.4 : 0.6;
    else v = 0.15;
  } else {
    if (w < 15) v = rel === 'offshore' ? 0.85 : 1;
    else if (w <= 25) v = 0.7;
    else if (w <= 32) v = 0.4;
    else v = 0.1;
  }
  if (g > 45) v *= 0.6;
  const code = w > 35 ? 'wind_too_strong' : w > 25 ? 'wind_strong' : w < 8 ? 'wind_calm' : rel === 'offshore' ? 'wind_offshore' : 'wind_onshore_ok';
  return f(v, code, { w: Math.round(w), g: Math.round(g), dir: h.windDir, rel });
}

function pressureFactor(hours, i) {
  const p = hours[i].pres;
  const p3 = hours[i - 3]?.pres, p24 = hours[i - 24]?.pres;
  if (p == null || p3 == null) return f(0.7, 'pres_unknown');
  const d3 = p - p3;
  const d24 = p24 != null ? p - p24 : 0;
  let v, code;
  if (d3 <= -2) { v = 0.55; code = 'pres_falling_fast'; }
  else if (d3 <= -0.5) { v = 1; code = 'pres_falling_slow'; }
  else if (d3 >= 2) { v = 0.6; code = 'pres_rising_fast'; }
  else if (d3 >= 0.5) { v = 0.75; code = 'pres_rising'; }
  else if (p > 1025) { v = 0.6; code = 'pres_high_stable'; }
  else { v = 0.8; code = 'pres_stable'; }
  return f(v, code, { p: Math.round(p), d3: +d3.toFixed(1), d24: +d24.toFixed(1) });
}

function waterFactor(sp, hours, i, spot, w) {
  let maxPast = 0, rain48 = 0;
  for (let k = Math.max(0, i - 48); k < i; k++) {
    const e = effectiveWave(hours[k], spot);
    if (e) maxPast = Math.max(maxPast, e.hsEff);
    rain48 += hours[k].precip ?? 0;
  }
  const now = w?.hsEff ?? null;
  const postStorm = now != null && maxPast > now + 0.8 && now >= 0.5 && now <= 2;
  let v, code;
  if (rain48 > 40) { v = sp === 'lubina' ? 0.55 : 0.6; code = 'water_muddy'; }
  else if (postStorm) { v = sp === 'lubina' ? 1 : 0.95; code = 'water_post_storm'; }
  else if (maxPast < 0.6 && spot.type !== 'port') { v = sp === 'lubina' ? 0.6 : 0.5; code = 'water_clear_calm'; }
  else if (rain48 >= 3) { v = sp === 'lubina' ? 0.9 : 0.8; code = 'water_rain_ok'; }
  else { v = sp === 'lubina' ? 0.7 : 0.75; code = 'water_normal'; }
  return f(v, code, { rain48: Math.round(rain48), maxPast: +maxPast.toFixed(1) });
}

function sstFactor(sp, hours, i) {
  const s = hours[i].sst;
  if (s == null) return f(0.75, 'sst_unknown');
  const s24 = hours[i - 24]?.sst;
  let v;
  if (sp === 'lubina') v = s < 11 ? 0.5 : s < 13 ? 0.75 : s <= 19 ? 1 : s <= 21 ? 0.9 : 0.75;
  else v = s < 12 ? 0.55 : s < 14 ? 0.8 : s <= 20 ? 1 : 0.9;
  let code = s < 12 ? 'sst_cold' : s < 14 ? 'sst_cool' : s > 20 ? 'sst_warm' : 'sst_ok';
  if (s24 != null && s - s24 <= -1.5) { v *= 0.7; code = 'sst_drop'; }
  return f(v, code, { sst: +s.toFixed(1), d24: s24 != null ? +(s - s24).toFixed(1) : null });
}

function seasonFactor(sp, t) {
  const m = new Date(t).getMonth();
  const v = SEASON[sp][m];
  return f(v, v >= 0.95 ? 'season_good' : v >= 0.8 ? 'season_ok' : 'season_low');
}

function solunarFactor(t, sol) {
  if (sol.majors.some(p => t >= p.start && t <= p.end)) return f(1, 'sol_major');
  if (sol.minors.some(p => t >= p.start && t <= p.end)) return f(0.85, 'sol_minor');
  return f(0.7, 'sol_none');
}

// ---------- безпека ----------

const STORM_CODES = new Set([95, 96, 99]);

export function safetyAt(h, spot, w, settings = DEFAULT_SETTINGS) {
  const reasons = [];
  let level = 'ok';
  const bump = (lvl, code, data) => {
    reasons.push({ code, level: lvl, data });
    if (lvl === 'danger' || (lvl === 'caution' && level === 'ok')) level = lvl;
  };
  if (h.code != null && STORM_CODES.has(h.code)) bump('danger', 'safe_storm');
  const g = h.gust ?? h.wind;
  if (g != null) {
    const lim = spot.type === 'port' ? settings.gustLimit + 5 : settings.gustLimit;
    if (g > lim) bump('danger', 'safe_gust', { g: Math.round(g) });
    else if (g > lim - 15) bump('caution', 'safe_gust_caution', { g: Math.round(g) });
  }
  if (w) {
    if (spot.type !== 'port') {
      if (w.power > settings.waveLimit) bump('danger', 'safe_waves', { hs: +w.hsEff.toFixed(1), tp: Math.round(w.tp) });
      else if (w.power > settings.waveCaution) bump('caution', 'safe_waves_caution', { hs: +w.hsEff.toFixed(1), tp: Math.round(w.tp) });
    } else if (h.hs > 5) {
      bump('caution', 'safe_port_overtop', { hs: +h.hs.toFixed(1) });
    }
  } else if (spot.type !== 'port') {
    bump('caution', 'safe_no_wave_data');
  }
  if (h.vis != null && h.vis < 1000) bump('caution', 'safe_fog');
  return { level, reasons };
}

// ---------- основний розрахунок ----------

function dayStartLocal(t) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return +d;
}

/**
 * Розрахунок погодинних балів для одного місця.
 * @returns {Array<{t, night, safety, w, tide, lubina:{score,parts}, sargo:{score,parts}}>}
 */
export function scoreSpot(spot, hours, settings = DEFAULT_SETTINGS) {
  const extremes = tideExtremes(hours);
  const sunCache = new Map(), solCache = new Map();
  return hours.map((h, i) => {
    const ds = dayStartLocal(h.t);
    if (!sunCache.has(ds)) {
      sunCache.set(ds, sunTimes(new Date(ds + 12 * H), spot.lat, spot.lon));
      solCache.set(ds, solunarPeriods(ds, spot.lat, spot.lon));
    }
    const sun = sunCache.get(ds), sol = solCache.get(ds);
    const night = !settings.nightFishing && (h.t < sun.sunrise - H || h.t > sun.sunset + 0.75 * H);
    const w = effectiveWave(h, spot);
    const ts = tideStateAt(h.t, extremes);
    if (ts) ts.kind = tideKindAt(h.t);
    const safety = safetyAt(h, spot, w, settings);
    const res = { t: h.t, night, safety, w, tide: ts, h };
    for (const sp of ['lubina', 'sargo']) {
      const parts = {
        surf: surfFactor(sp, spot, h, w),
        light: lightFactor(sp, h, sun, w),
        tide: tideFactor(sp, ts),
        wind: windFactor(sp, h, spot),
        water: waterFactor(sp, hours, i, spot, w),
        pressure: pressureFactor(hours, i),
        sst: sstFactor(sp, hours, i),
        season: seasonFactor(sp, h.t),
        solunar: solunarFactor(h.t, sol),
      };
      const wts = WEIGHTS[sp];
      let ln = 0, tw = 0;
      for (const k in wts) { ln += wts[k] * Math.log(parts[k].v); tw += wts[k]; }
      // Геометричне середнє 0.45..1 розтягуємо на 0..100, щоб бал розрізняв посередні й гарні години
      const gm = Math.exp(ln / tw);
      let score = 100 * Math.pow(Math.max(0, (gm - 0.45) / 0.55), 1.2);
      if (safety.level === 'danger') score = Math.min(score, 10);
      else if (safety.level === 'caution') score *= 0.88;
      if (!spot.species.includes(sp)) score *= 0.85;
      res[sp] = { score: Math.round(score), parts };
    }
    return res;
  });
}

/** Безперервні денні вікна з балом ≥ min. */
export function findWindows(scored, sp, from, to, min = 55) {
  const wins = [];
  let cur = null;
  for (const r of scored) {
    if (r.t < from || r.t >= to) continue;
    const ok = !r.night && r[sp].score >= min && r.safety.level !== 'danger';
    if (ok) {
      if (!cur) cur = { start: r.t, end: r.t + H, sum: 0, n: 0, max: 0, best: r };
      cur.end = r.t + H; cur.sum += r[sp].score; cur.n++;
      if (r[sp].score > cur.max) { cur.max = r[sp].score; cur.best = r; }
    } else if (cur) { wins.push(cur); cur = null; }
  }
  if (cur) wins.push(cur);
  return wins.map(w => ({ ...w, avg: Math.round(w.sum / w.n) }))
    .sort((a, b) => b.max - a.max || b.n - a.n);
}

/** Головні причини: найкращі та найгірші фактори у вказану годину. */
export function topReasons(row, sp, n = 3) {
  const parts = Object.entries(row[sp].parts).map(([k, p]) => ({ k, ...p, w: WEIGHTS[sp][k] }));
  const pos = parts.filter(p => p.v >= 0.9 && p.w >= 0.05).sort((a, b) => b.w - a.w).slice(0, n);
  const neg = parts.filter(p => p.v <= 0.6).sort((a, b) => (a.v - b.v) || (b.w - a.w)).slice(0, n);
  return { pos, neg };
}

export function verdictFor(score, safetyLevel) {
  if (safetyLevel === 'danger') return 'no';
  if (score >= 70) return 'go';
  if (score >= 52) return 'maybe';
  return 'no';
}

export function confidenceFor(dayOffset, hasMarine) {
  let c = dayOffset <= 1 ? 'high' : dayOffset <= 3 ? 'medium' : 'low';
  if (!hasMarine) c = c === 'high' ? 'medium' : 'low';
  return c;
}

/**
 * Підсумок по днях для всіх місць.
 * @returns {Array<{day, dayOffset, best:{spot, sp, window, row, verdict}, perSpot:[...], verdict, confidence, moon}>}
 */
export function summarizeDays(spots, scoredBySpot, now = Date.now(), days = 7) {
  const today = dayStartLocal(now);
  const out = [];
  for (let d = 0; d < days; d++) {
    const from = d === 0 ? Math.max(today, now - H) : today + d * 24 * H;
    const dayStart = today + d * 24 * H;
    const to = dayStartLocal(dayStart + 36 * H);
    const perSpot = [];
    let hasMarine = false;
    for (const spot of spots) {
      const scored = scoredBySpot[spot.id];
      if (!scored) continue;
      const dayRows = scored.filter(r => r.t >= from && r.t < to && !r.night);
      if (!dayRows.length) continue;
      if (dayRows.some(r => r.h.hs != null)) hasMarine = true;
      const worst = dayRows.some(r => r.safety.level === 'danger') ? 'danger'
        : dayRows.some(r => r.safety.level === 'caution') ? 'caution' : 'ok';
      const entry = { spot, worstSafety: worst, sp: {} };
      for (const sp of ['lubina', 'sargo']) {
        const wins = findWindows(scored, sp, from, to);
        const bestRow = dayRows.reduce((a, b) => (b[sp].score > a[sp].score ? b : a));
        entry.sp[sp] = { windows: wins.slice(0, 3), max: bestRow[sp].score, bestRow };
      }
      perSpot.push(entry);
    }
    let best = null;
    for (const e of perSpot) {
      for (const sp of ['lubina', 'sargo']) {
        if (!e.spot.species.includes(sp)) continue;
        const win = e.sp[sp].windows[0];
        const score = win ? win.max : 0;
        if (!best || score > best.score) best = { spot: e.spot, sp, window: win || null, row: win ? win.best : e.sp[sp].bestRow, score };
      }
    }
    const verdict = best ? verdictFor(best.score, best.window ? best.row.safety.level : 'danger') : 'no';
    out.push({
      day: dayStart, dayOffset: d, best, perSpot, verdict,
      confidence: confidenceFor(d, hasMarine),
      moon: moonInfo(new Date(dayStart + 12 * H)),
    });
  }
  return out;
}
