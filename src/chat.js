// Чат з ШІ. Два провайдери:
//  - Google Gemini: має безкоштовний рівень (ключ у Google AI Studio), запити прямо з браузера.
//  - Anthropic Claude: платний (передплачені кредити), через офіційний SDK.
// Ключ зберігається тільки в localStorage цього пристрою.

import { reason, dirName, getLang } from './i18n.js';
import { tideExtremes, sunTimes, moonPhaseName } from './astro.js';

const H = 3600e3;

export function loadAiSettings() {
  try { return JSON.parse(localStorage.getItem('pesca.ai') || '{}'); } catch { return {}; }
}
export function saveAiSettings(s) { localStorage.setItem('pesca.ai', JSON.stringify(s)); }

// ---------- контекст для ШІ ----------

function n(v, d = 1) { return v == null ? '?' : (+v).toFixed(d); }

export function buildContext(state, journal = []) {
  const L = 'uk'; // контекст для моделі пишемо однією мовою; відповідь — мовою користувача
  const { spots, scored, days, data, settings } = state;
  const now = Date.now();
  const lines = [];
  lines.push(`Зараз: ${new Date(now).toLocaleString('uk-UA', { timeZone: 'Europe/Madrid' })} (Europe/Madrid).`);
  lines.push(`Дані: ${data.source}, завантажено ${new Date(data.fetchedAt).toLocaleString('uk-UA', { timeZone: 'Europe/Madrid' })}.${data.errors?.length ? ' ПОМИЛКИ: ' + data.errors.join('; ') : ''}`);
  lines.push(`Пороги безпеки користувача: хвиля на скелях ≥${settings.waveLimit} м = небезпечно, ≥${settings.waveCaution} м = обережно; пориви ≥${settings.gustLimit} км/год.`);
  lines.push('Бали 0–100 розраховані моделлю додатку (евристика). "hsEff" = ефективна висота хвилі біля місця з урахуванням напрямку свелу і захищеності; "power" враховує період.');
  lines.push('');
  lines.push('МІСЦЯ:');
  for (const s of spots) lines.push(`- ${s.name} [${s.id}] ${s.type === 'port' ? 'порт' : 'скелі/пляж'}, берег дивиться на ${dirName(s.facing)} (${s.facing}°), захищеність ${s.shelter}, координати ${s.lat},${s.lon}`);
  lines.push('');

  // Приливи (за першим портом або першим місцем)
  const ref = spots.find(s => s.id === 'coruna-porto') || spots[0];
  const ext = tideExtremes(data.spots[ref.id].hours).filter(e => e.t > now - 6 * H && e.t < now + 3.5 * 24 * H);
  lines.push(`ПРИЛИВИ (модель рівня моря Open-Meteo біля ${ref.name}, не офіційна таблиця: час ±15–30 хв, амплітуда модельна і може бути занижена; тип viva/muerta визначено за фазою місяця):`);
  lines.push(ext.map(e => `${fmtDayUk(e.t)} ${timeUk(e.t)} ${e.type === 'high' ? 'ПВ' : 'МВ'} ${n(e.v, 2)} м`).join('; '));
  lines.push('');

  lines.push('ПІДСУМОК ПО ДНЯХ:');
  for (const d of days) {
    const b = d.best;
    const moon = moonPhaseName(d.moon.phase, 'uk');
    const sun = sunTimes(new Date(d.day + 12 * H), ref.lat, ref.lon);
    let s = `${fmtDayUk(d.day)}: вердикт=${d.verdict.toUpperCase()}, впевненість=${d.confidence}, місяць=${moon} (${Math.round(d.moon.fraction * 100)}%), схід ${timeUk(sun.sunrise)}, захід ${timeUk(sun.sunset)}.`;
    if (b?.window) s += ` Найкраще: ${b.spot.name}, ${b.sp}, ${timeUk(b.window.start)}–${timeUk(b.window.end)}, бал ${b.window.max}.`;
    lines.push(s);
    for (const e of d.perSpot) {
      const parts = ['lubina', 'sargo'].map(sp => {
        const w = e.sp[sp].windows[0];
        return `${sp} max ${e.sp[sp].max}${w ? ` (вікно ${timeUk(w.start)}–${timeUk(w.end)})` : ''}`;
      });
      lines.push(`   · ${e.spot.name}: ${parts.join(', ')}; безпека за день: ${e.worstSafety}`);
    }
  }
  lines.push('');

  lines.push('ПОГОДИННО (світлий час, найближчі ~72 год). Формат: час | хвиля в морі Hs/період/напрямок | hsEff біля місця | вітер км/год напрямок (пориви) | тиск | опади | хмари | T води | приплив (год від ПВ) | бал лубіна/сарго | безпека:');
  for (const s of spots) {
    lines.push(`# ${s.name}`);
    for (const r of scored[s.id]) {
      if (r.night || r.t < now - H || r.t > now + 72 * H) continue;
      const h = r.h;
      const tide = r.tide ? `${r.tide.rising ? '↑' : '↓'}${n(r.tide.hoursFromHigh)} ${r.tide.kind}` : '?';
      const safety = r.safety.level === 'ok' ? 'ok' : `${r.safety.level}: ${r.safety.reasons.map(x => reason(x.code, x.data, L)).join('/')}`;
      lines.push(`${fmtDayUk(r.t)} ${timeUk(r.t)} | ${n(h.hs)}м/${n(h.tp, 0)}с/${dirName(h.waveDir)} | ${n(r.w?.hsEff)} | ${n(h.wind, 0)} ${dirName(h.windDir)} (${n(h.gust, 0)}) | ${n(h.pres, 0)} | ${n(h.precip)} | ${n(h.cloud, 0)}% | ${n(h.sst)}° | ${tide} | ${r.lubina.score}/${r.sargo.score} | ${safety}`);
    }
  }
  lines.push('');

  if (journal.length) {
    lines.push(`ЖУРНАЛ УЛОВІВ КОРИСТУВАЧА (останні ${Math.min(30, journal.length)}):`);
    for (const j of journal.slice(-30)) {
      const c = j.cond || {};
      lines.push(`- ${new Date(j.t).toLocaleString('uk-UA', { timeZone: 'Europe/Madrid' })} ${j.spotName} ${j.fish}: ${j.count} шт ${j.size ? j.size + ' см' : ''}, наживка: ${j.bait || '?'}; умови: Hs ${n(c.hs)} м, hsEff ${n(c.hsEff)}, вітер ${n(c.wind, 0)} ${dirName(c.windDir)}, приплив ${c.tideH != null ? n(c.tideH) : '?'} год від ПВ, тиск ${n(c.pres, 0)}; бал додатку був ${c.scoreL ?? '?'}/${c.scoreS ?? '?'}. ${j.notes || ''}`);
    }
  } else {
    lines.push('Журнал уловів порожній (користувач новачок).');
  }
  return lines.join('\n');
}

function timeUk(t) { return new Date(t).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' }); }
function fmtDayUk(t) { return new Date(t).toLocaleDateString('uk-UA', { weekday: 'short', day: 'numeric', month: 'numeric', timeZone: 'Europe/Madrid' }); }

export function systemPrompt() {
  const langName = getLang() === 'es' ? 'іспанською (español)' : 'українською';
  return `Ти — досвідчений місцевий гід з берегової морської риболовлі на Costa da Morte (Галісія, Іспанія): Carballo, Baldaio, Razo, Malpica, Caión, A Coruña, Oza.
Користувач — новачок, живе в Carballo. Ловить:
- сарго (Diplodus sargus) зі скель і в портах на поплавок з болонським вудилищем, наживка: креветка або gusano coreano;
- лубіну (Dicentrarchus labrax) на спінінг з берега: силіконові воблери (vinilos), блешні.
Вночі не ловить.

Нижче — актуальні дані прогнозу з додатку. Правила:
1. Спирайся на ці дані. Ніколи не вигадуй цифр, яких немає в даних. Якщо чогось не знаєш або дані відсутні — так і скажи.
2. Безпека понад усе: якщо на скелях хвиля/період вище порогів користувача або пориви небезпечні — чітко кажи «не їхати на скелі», пропонуй порт або інший день. Нагадуй про серії хвиль, слизькі камені, не стояти спиною до моря, рятувальний жилет, взуття з шипами, не ходити самому.
3. Давай конкретику: куди, з котрої до котрої години, яка фаза приливу, що на гачок/яку приманку, як подавати (глибина поплавка, проводка), де шукати рибу (піна, переходи пісок–камінь, виходи струменів).
4. Пояснюй коротко «чому» (хвилі, вітер, приплив, тиск, світло). Будь чесним щодо впевненості: прогноз на 4+ днів ненадійний.
5. Модель додатку — евристика, не істина. Якщо твій досвід підказує інше — скажи і поясни.
6. Правила риболовлі (ліцензія, мінімальні розміри, заборонені зони в портах) можуть змінюватися — радь перевіряти на офіційних сайтах Xunta de Galicia / BOE, не стверджуй точних цифр, у яких не впевнений.
7. Якщо доступний пошук в інтернеті і користувач просить свіжу інформацію (попередження AEMET/MeteoGalicia, звіти рибалок, новини), шукай і вказуй джерела.
8. Якщо користувач вставляє звіт з форуму чи повідомлення інших рибалок — враховуй його разом з прогнозом, але критично.
Відповідай ${langName}, стисло і по суті, зі списками де доречно.`;
}

// ---------- провайдери ----------

async function pickGeminiModel(key, preferred) {
  if (preferred) return preferred;
  const cached = sessionStorage.getItem('pesca.geminiModel');
  if (cached) return cached;
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}&pageSize=200`);
  if (!r.ok) throw new Error(`Gemini: ${r.status} ${(await r.text()).slice(0, 200)}`);
  const { models = [] } = await r.json();
  const ok = models.filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
    .map(m => m.name.replace('models/', ''))
    .filter(n => /flash/.test(n) && !/(lite|image|tts|live|audio|thinking-exp|embedding)/.test(n));
  // найновіша стабільна flash-модель
  ok.sort((a, b) => {
    const va = parseFloat((a.match(/gemini-(\d+(\.\d+)?)/) || [])[1] || 0);
    const vb = parseFloat((b.match(/gemini-(\d+(\.\d+)?)/) || [])[1] || 0);
    const pa = /preview|exp/.test(a) ? 1 : 0, pb = /preview|exp/.test(b) ? 1 : 0;
    return vb - va || pa - pb || a.length - b.length;
  });
  const m = ok[0] || 'gemini-2.5-flash';
  sessionStorage.setItem('pesca.geminiModel', m);
  return m;
}

async function* streamGemini({ key, model, system, context, history, webSearch }) {
  const m = await pickGeminiModel(key, model);
  const contents = history.map(h => ({ role: h.role === 'assistant' ? 'model' : 'user', parts: [{ text: h.text }] }));
  const body = {
    systemInstruction: { parts: [{ text: system + '\n\n=== ДАНІ ПРОГНОЗУ ===\n' + context }] },
    contents,
    generationConfig: { temperature: 0.4 },
  };
  if (webSearch) body.tools = [{ google_search: {} }];
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${m}:streamGenerateContent?alt=sse&key=${encodeURIComponent(key)}`;
  let r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok && webSearch) {
    // деякі моделі/рівні не підтримують пошук — пробуємо без нього
    delete body.tools;
    r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  }
  if (!r.ok) throw new Error(`Gemini ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const reader = r.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  const sources = new Map();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let idx;
    while ((idx = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line.startsWith('data:')) continue;
      try {
        const j = JSON.parse(line.slice(5));
        const cand = j.candidates?.[0];
        for (const p of cand?.content?.parts || []) if (p.text) yield p.text;
        for (const c of cand?.groundingMetadata?.groundingChunks || []) if (c.web?.uri) sources.set(c.web.uri, c.web.title || c.web.uri);
      } catch { /* неповний рядок */ }
    }
  }
  if (sources.size) yield '\n\n' + [...sources].map(([u, ti]) => `🔗 [${ti}](${u})`).join('\n');
  yield `\n\n_${m}_`;
}

async function* streamClaude({ key, model, system, context, history, webSearch }) {
  // SDK завантажується тільки коли потрібен (зменшує розмір додатку)
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
  const mdl = model || 'claude-opus-5-6';
  const messages = history.map(h => ({ role: h.role, content: h.text }));
  const params = {
    model: mdl,
    max_tokens: 16000,
    system: [{ type: 'text', text: system + '\n\n=== ДАНІ ПРОГНОЗУ ===\n' + context, cache_control: { type: 'ephemeral' } }],
    output_config: { effort: 'medium' },
    messages,
  };
  if (webSearch) params.tools = [{ type: 'web_search_20260318', name: 'web_search', max_uses: 3 }];
  // Серверний резерв при відмові моделі (для Opus/Sonnet; Haiku його не має)
  const useFallback = /opus|sonnet|fable/.test(mdl);
  for (let turn = 0; turn < 4; turn++) {
    const stream = useFallback
      ? client.beta.messages.stream({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
      : client.messages.stream(params);
    for await (const ev of stream) {
      if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') yield ev.delta.text;
    }
    const msg = await stream.finalMessage();
    if (msg.stop_reason === 'refusal') { yield '\n\n(Модель відмовилась відповідати на цей запит.)'; return; }
    if (msg.stop_reason === 'pause_turn') {
      params.messages = [...params.messages, { role: 'assistant', content: msg.content }];
      continue;
    }
    const cites = new Map();
    for (const b of msg.content) {
      if (b.type === 'text') for (const c of b.citations || []) if (c.url) cites.set(c.url, c.title || c.url);
    }
    if (cites.size) yield '\n\n' + [...cites].map(([u, ti]) => `🔗 [${ti}](${u})`).join('\n');
    yield `\n\n_${msg.model}_`;
    return;
  }
}

export function chatStream(opts) {
  const ai = loadAiSettings();
  const provider = ai.provider || (ai.claudeKey && !ai.geminiKey ? 'claude' : 'gemini');
  const common = { system: systemPrompt(), context: opts.context, history: opts.history, webSearch: ai.webSearch !== false };
  if (provider === 'claude') {
    if (!ai.claudeKey) throw new Error('NO_KEY');
    return streamClaude({ ...common, key: ai.claudeKey, model: ai.claudeModel });
  }
  if (!ai.geminiKey) throw new Error('NO_KEY');
  return streamGemini({ ...common, key: ai.geminiKey, model: ai.geminiModel });
}

export function hasAiKey() {
  const ai = loadAiSettings();
  return !!(ai.geminiKey || ai.claudeKey);
}
