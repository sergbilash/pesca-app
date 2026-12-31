// Розсилка push-сповіщень (запускається GitHub Actions за розкладом, 3 рази на день).
// Без повторів: надіслане запам'ятовується в notify-state.json (комітиться назад у репозиторій).
// Змінні середовища: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, PUSH_SUBSCRIPTION (JSON або масив JSON),
// NOTIFY_LANG (uk|es, за замовчуванням uk), APP_URL (посилання на додаток), DRY_RUN=1 (тільки показати).

import fs from 'node:fs';
import * as webpush from 'web-push';
import { DEFAULT_SPOTS } from '../src/spots.js';
import { fetchAll } from '../src/data.js';
import { scoreSpot, summarizeDays, DEFAULT_SETTINGS } from '../src/scoring.js';

process.env.TZ ||= 'Europe/Madrid';
const LANG = process.env.NOTIFY_LANG === 'es' ? 'es' : 'uk';
const STATE_FILE = new URL('../notify-state.json', import.meta.url);
const spots = fs.existsSync(new URL('../spots.json', import.meta.url))
  ? JSON.parse(fs.readFileSync(new URL('../spots.json', import.meta.url)))
  : DEFAULT_SPOTS;

const L = {
  uk: { lubina: 'лубіна', sargo: 'сарго', today: 'Сьогодні', tomorrow: 'Завтра', good: 'гарне вікно', danger: 'на скелях НЕБЕЗПЕЧНО', waves: 'хвилі', portOk: 'у портах можна', title: 'Прогноз риболовлі' },
  es: { lubina: 'lubina', sargo: 'sargo', today: 'Hoy', tomorrow: 'Mañana', good: 'buena ventana', danger: 'PELIGRO en las rocas', waves: 'olas', portOk: 'en puertos se puede', title: 'Previsión de pesca' },
}[LANG];

const hhmm = t => new Date(t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });
const dayKey = t => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });

function loadState() {
  try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { return { sent: {} }; }
}

// Open-Meteo безкоштовний і має ліміти; на спільних IP GitHub іноді відповідає 429 — пробуємо кілька разів
let data;
for (let attempt = 1; attempt <= 3 && !data; attempt++) {
  try { data = await fetchAll(spots); } catch (e) {
    console.error(`Спроба ${attempt}: ${e.message}`);
    if (attempt < 3) await new Promise(r => setTimeout(r, 60e3 * attempt));
  }
}
if (!data) { console.error('Не вдалося отримати прогноз — сповіщення пропущено.'); process.exit(0); }
const scored = {};
for (const s of spots) scored[s.id] = scoreSpot(s, data.spots[s.id].hours, DEFAULT_SETTINGS);
const days = summarizeDays(spots, scored).slice(0, 2);

const state = loadState();
const now = Date.now();
// прибрати старі записи
for (const [k, v] of Object.entries(state.sent)) if (now - v.at > 4 * 24 * 3600e3) delete state.sent[k];

const items = [];
for (const d of days) {
  const label = d.dayOffset === 0 ? L.today : L.tomorrow;
  const dk = dayKey(d.day);
  // 1) Гарні вікна (вердикт ЇХАТИ)
  if (d.verdict === 'go' && d.best?.window) {
    const w = d.best.window;
    const key = `${dk}|go|${d.best.spot.id}|${d.best.sp}`;
    const prev = state.sent[key];
    // повторюємо тільки якщо вікно зсунулось більше ніж на 1.5 год або бал змінився на 12+
    if (w.start > now && (!prev || Math.abs(prev.start - w.start) > 1.5 * 3600e3 || Math.abs(prev.score - w.max) >= 12)) {
      items.push({ key, rec: { start: w.start, score: w.max }, text: `🎣 ${label} ${hhmm(w.start)}–${hhmm(w.end)}: ${L.good}, ${L[d.best.sp]}, ${d.best.spot.name} (${w.max})` });
    }
  }
  // 2) Небезпека на всіх скелях
  const rocks = d.perSpot.filter(e => e.spot.type !== 'port');
  if (rocks.length && rocks.every(e => e.worstSafety === 'danger')) {
    const key = `${dk}|danger`;
    if (!state.sent[key]) {
      const maxHs = Math.max(...rocks.flatMap(e => scored[e.spot.id].filter(r => dayKey(r.t) === dk && !r.night && r.w).map(r => r.w.hsEff)));
      const ports = d.perSpot.filter(e => e.spot.type === 'port' && e.worstSafety !== 'danger').map(e => e.spot.name);
      items.push({ key, rec: {}, text: `⛔ ${label}: ${L.danger} (${L.waves} ~${maxHs.toFixed(1)} м)${ports.length ? `; ${L.portOk}: ${ports.slice(0, 2).join(', ')}` : ''}` });
    }
  }
}

console.log(items.length ? items.map(i => i.text).join('\n') : 'Нічого нового — сповіщення не надсилаю.');

if (items.length && !process.env.DRY_RUN) {
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, PUSH_SUBSCRIPTION } = process.env;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !PUSH_SUBSCRIPTION) {
    console.error('Немає VAPID ключів або PUSH_SUBSCRIPTION — пропускаю надсилання.');
    process.exit(0);
  }
  webpush.setVapidDetails('mailto:pesca-app@example.invalid', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  const parsed = JSON.parse(PUSH_SUBSCRIPTION);
  const subs = Array.isArray(parsed) ? parsed : [parsed];
  const payload = JSON.stringify({ title: L.title, body: items.map(i => i.text).join('\n'), tag: 'pesca-' + dayKey(now), url: process.env.APP_URL || './' });
  let ok = 0;
  for (const s of subs) {
    try { await webpush.sendNotification(s, payload); ok++; } catch (e) { console.error('Push error:', e.statusCode, e.body); }
  }
  if (ok) {
    for (const i of items) state.sent[i.key] = { ...i.rec, at: now };
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 1));
    console.log(`Надіслано на ${ok} пристр.`);
  }
}
