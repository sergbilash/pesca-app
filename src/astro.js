// Сонце, місяць, сонячно-місячні (solunar) періоди і приливи з ряду рівня моря.
import * as SunCalc from 'suncalc';

const H = 3600e3;

export function sunTimes(date, lat, lon) {
  const t = SunCalc.getTimes(date, lat, lon);
  return { dawn: +t.dawn, sunrise: +t.sunrise, sunset: +t.sunset, dusk: +t.dusk };
}

export function moonInfo(date) {
  const il = SunCalc.getMoonIllumination(date);
  // phase: 0 нов, 0.25 перша чверть, 0.5 повня, 0.75 остання чверть
  return { phase: il.phase, fraction: il.fraction };
}

export function moonPhaseName(phase, lang = 'uk') {
  const names = {
    uk: ['Новий місяць', 'Молодий місяць', 'Перша чверть', 'Прибуваючий', 'Повня', 'Спадаючий', 'Остання чверть', 'Старий місяць'],
    es: ['Luna nueva', 'Creciente', 'Cuarto creciente', 'Gibosa creciente', 'Luna llena', 'Gibosa menguante', 'Cuarto menguante', 'Menguante'],
  };
  const idx = Math.round(phase * 8) % 8;
  return names[lang][idx];
}

/**
 * Solunar періоди на добу: major = кульмінація місяця (верхня/нижня) ±1 год,
 * minor = схід/захід місяця ±30 хв. Розраховуємо пробами кожні 10 хв.
 */
export function solunarPeriods(dayStart, lat, lon) {
  const step = 10 * 60e3;
  let prev = null, prevPrev = null;
  const majors = [], minors = [];
  for (let t = dayStart - step; t <= dayStart + 24 * H + step; t += step) {
    const alt = SunCalc.getMoonPosition(new Date(t), lat, lon).altitude;
    if (prev && prevPrev) {
      const isMax = prev.alt > prevPrev.alt && prev.alt >= alt;
      const isMin = prev.alt < prevPrev.alt && prev.alt <= alt;
      if ((isMax || isMin) && prev.t >= dayStart && prev.t < dayStart + 24 * H) {
        majors.push({ start: prev.t - H, end: prev.t + H, kind: isMax ? 'upper' : 'lower' });
      }
      if (Math.sign(prev.alt) !== Math.sign(alt) && prev.t >= dayStart && prev.t < dayStart + 24 * H) {
        minors.push({ start: prev.t - 30 * 60e3, end: prev.t + 30 * 60e3, kind: alt > 0 ? 'rise' : 'set' });
      }
    }
    prevPrev = prev;
    prev = { t, alt };
  }
  return { majors, minors };
}

/**
 * Пошук повних і малих вод у погодинному ряді рівня моря (метри).
 * Уточнюємо час екстремуму параболою по трьох точках.
 */
export function tideExtremes(hours) {
  const pts = hours.filter(h => h.sl != null).map(h => ({ t: h.t, v: h.sl }));
  const ext = [];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1];
    const isHigh = b.v > a.v && b.v >= c.v;
    const isLow = b.v < a.v && b.v <= c.v;
    if (!isHigh && !isLow) continue;
    const denom = a.v - 2 * b.v + c.v;
    const off = denom !== 0 ? 0.5 * (a.v - c.v) / denom : 0; // у годинах
    const v = b.v - 0.25 * (a.v - c.v) * off;
    const e = { t: b.t + off * H, v, type: isHigh ? 'high' : 'low' };
    const last = ext[ext.length - 1];
    if (last && last.type === e.type) {
      // залишаємо більш виражений
      if ((e.type === 'high' && e.v > last.v) || (e.type === 'low' && e.v < last.v)) ext[ext.length - 1] = e;
    } else if (last && e.t - last.t < 3 * H) {
      continue; // шум
    } else {
      ext.push(e);
    }
  }
  return ext;
}

/** Стан приливу в момент t: фаза, години до/після повної води, амплітуда. */
export function tideStateAt(t, extremes) {
  let prev = null, next = null;
  for (const e of extremes) {
    if (e.t <= t) prev = e; else { next = e; break; }
  }
  if (!prev || !next) return null;
  const rising = prev.type === 'low';
  const range = Math.abs(next.v - prev.v);
  const frac = (t - prev.t) / (next.t - prev.t); // 0..1 від попереднього екстремуму
  const high = rising ? next : prev;
  const hoursFromHigh = (t - high.t) / H; // від'ємне = до повної води
  return { rising, range, frac, hoursFromHigh, prev, next };
}

/**
 * Оцінка характеру приливу. Для A Coruña середня сизигійна амплітуда ~3.3–3.6 м,
 * квадратурна ~1.5 м. Модельний рівень моря може трохи занижувати амплітуду,
 * тому це орієнтир, а не офіційний коефіцієнт.
 */
export function tideKind(range) {
  if (range == null) return null;
  if (range >= 3.0) return 'viva';
  if (range <= 1.9) return 'muerta';
  return 'media';
}

/**
 * Тип приливу за фазою місяця: сизигійні (marea viva) — ~1–2 доби після нового місяця/повні,
 * квадратурні (marea muerta) — після чвертей. Надійніше за модельну амплітуду,
 * яка біля узбережжя часто занижена.
 */
export function tideKindAt(t) {
  const lagDays = 1.5;
  const phase = SunCalc.getMoonIllumination(new Date(t - lagDays * 86400e3)).phase; // 0..1
  const dSyz = Math.min(phase, Math.abs(phase - 0.5), 1 - phase); // відстань до нов/повні
  if (dSyz <= 0.09) return 'viva';   // ±~2.7 доби
  if (dSyz >= 0.16) return 'muerta'; // ±~2.7 доби біля чвертей
  return 'media';
}
