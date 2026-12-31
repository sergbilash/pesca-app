// Журнал уловів: зберігається на телефоні (localStorage), з експортом/імпортом JSON.
// До кожного запису автоматично додаються умови з прогнозу на той момент.

const KEY = 'pesca.journal.v1';

export function loadJournal() {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}
export function saveJournal(list) {
  localStorage.setItem(KEY, JSON.stringify(list));
}

/** Знаходить погодинний рядок прогнозу, найближчий до часу t. */
export function conditionsAt(scoredRows, t) {
  if (!scoredRows?.length) return null;
  let best = null, bd = Infinity;
  for (const r of scoredRows) {
    const d = Math.abs(r.t - t);
    if (d < bd) { bd = d; best = r; }
  }
  if (!best || bd > 2 * 3600e3) return null;
  const h = best.h;
  return {
    hs: h.hs, tp: h.tp, waveDir: h.waveDir, hsEff: best.w?.hsEff ?? null,
    wind: h.wind, windDir: h.windDir, gust: h.gust, pres: h.pres, sst: h.sst, cloud: h.cloud,
    tideH: best.tide?.hoursFromHigh ?? null, tideRange: best.tide?.range ?? null,
    scoreL: best.lubina.score, scoreS: best.sargo.score, safety: best.safety.level,
  };
}

/**
 * Проста калібровка: порівнює бали додатку з реальними результатами.
 * Повертає середній бал для виходів з уловом і без — щоб бачити, чи модель «вгадує».
 */
export function calibration(list) {
  const res = {};
  for (const sp of ['lubina', 'sargo']) {
    const rows = list.filter(j => j.fish === sp && j.cond);
    const k = sp === 'lubina' ? 'scoreL' : 'scoreS';
    const withFish = rows.filter(j => j.count > 0).map(j => j.cond[k]);
    const without = rows.filter(j => j.count === 0).map(j => j.cond[k]);
    const avg = a => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null);
    res[sp] = { n: rows.length, avgWithFish: avg(withFish), avgWithout: avg(without) };
  }
  return res;
}
