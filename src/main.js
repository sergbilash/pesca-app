import './style.css';
import { loadSpots, saveSpots, DEFAULT_SPOTS } from './spots.js';
import { fetchAll } from './data.js';
import { scoreSpot, summarizeDays, topReasons, DEFAULT_SETTINGS } from './scoring.js';
import { tideExtremes, sunTimes, moonPhaseName, tideKind } from './astro.js';
import { t, reason, fmtTime, fmtDay, dirName, getLang, setLang } from './i18n.js';
import { chatStream, buildContext, hasAiKey, loadAiSettings, saveAiSettings } from './chat.js';
import { loadJournal, saveJournal, conditionsAt, calibration } from './journal.js';
import { INFO } from './info.js';
import { subscribePush, VAPID_PUBLIC_KEY } from './push.js';

const H = 3600e3;
const DATA_KEY = 'pesca.data.v1';
const app = document.getElementById('app');

const state = {
  tab: location.hash.slice(1) || 'today',
  spots: loadSpots(),
  settings: { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('pesca.settings') || '{}') },
  data: null, scored: null, days: null,
  loading: false, error: null, offline: false,
  daySel: 0, spotSel: null,
  chat: JSON.parse(sessionStorage.getItem('pesca.chat') || '[]'),
  chatBusy: false,
};

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- дані ----------

function compute() {
  state.scored = {};
  for (const s of state.spots) {
    const d = state.data.spots[s.id];
    if (d) state.scored[s.id] = scoreSpot(s, d.hours, state.settings);
  }
  state.days = summarizeDays(state.spots.filter(s => state.scored[s.id]), state.scored);
}

async function load(force = false) {
  const cached = JSON.parse(localStorage.getItem(DATA_KEY) || 'null');
  const fresh = cached && Date.now() - cached.fetchedAt < 60 * 60e3 && state.spots.every(s => cached.spots[s.id]);
  if (cached && !state.data) { state.data = cached; compute(); render(); }
  if (fresh && !force) return;
  state.loading = true; render();
  try {
    const data = await fetchAll(state.spots);
    state.data = data; state.offline = false; state.error = null;
    localStorage.setItem(DATA_KEY, JSON.stringify(data));
    compute();
  } catch (e) {
    state.error = e.message;
    state.offline = !!state.data;
  } finally {
    state.loading = false; render();
  }
}

// ---------- дрібні компоненти ----------

const verdictBadge = v => `<span class="badge v-${v}">${t(v)}</span>`;
const scoreClass = s => (s >= 70 ? 'good' : s >= 52 ? 'mid' : 'bad');
const scorePill = s => `<span class="pill ${scoreClass(s)}">${s}</span>`;
const spName = sp => t(sp);

function reasonsHtml(row, sp) {
  const { pos, neg } = topReasons(row, sp);
  const li = (p, cls) => `<li class="${cls}">${esc(reason(p.code, p.data))}</li>`;
  return `<ul class="reasons">${pos.map(p => li(p, 'pos')).join('')}${neg.map(p => li(p, 'neg')).join('')}</ul>`;
}

function safetyHtml(rows) {
  const seen = new Map();
  for (const r of rows) for (const x of r.safety.reasons) if (!seen.has(x.code) || x.level === 'danger') seen.set(x.code, x);
  if (!seen.size) return '';
  return `<div class="safety">${[...seen.values()].map(x => `<div class="s-${x.level}">⚠️ ${esc(reason(x.code, x.data))}</div>`).join('')}</div>`;
}

function conditionsLine(row) {
  const h = row.h;
  const tide = row.tide ? `${row.tide.rising ? '↑' : '↓'} ${t(tideKind(row.tide.range))}` : '—';
  return `<div class="cond">
    <span>🌊 ${h.hs != null ? h.hs.toFixed(1) + ' м' : '—'} ${h.tp ? Math.round(h.tp) + ' с' : ''} ${dirName(h.waveDir)}</span>
    <span>💨 ${h.wind != null ? Math.round(h.wind) : '—'} ${dirName(h.windDir)} (${h.gust != null ? Math.round(h.gust) : '—'})</span>
    <span>🌙 ${tide}</span>
    <span>🌡️ ${h.sst != null ? h.sst.toFixed(1) + '°' : '—'}</span>
    <span>⏲️ ${h.pres != null ? Math.round(h.pres) : '—'}</span>
  </div>`;
}

// ---------- екрани ----------

function viewToday() {
  if (!state.days) return `<p class="muted">${t('loading')}</p>`;
  let d = state.days[state.daySel];
  const todayOver = state.daySel === 0 && !d.perSpot.length;
  if (todayOver) d = state.days[1];
  const b = d.best;
  const refSpot = state.spots[0];
  const sun = sunTimes(new Date(d.day + 12 * H), refSpot.lat, refSpot.lon);
  const ref = state.spots.find(s => s.id === 'coruna-porto') || refSpot;
  const ext = tideExtremes(state.data.spots[ref.id]?.hours || []).filter(e => e.t >= d.day && e.t < d.day + 24 * H);

  let html = `<div class="seg">
    <button class="${state.daySel === 0 ? 'on' : ''}" data-day="0">${t('today')}</button>
    <button class="${state.daySel === 1 ? 'on' : ''}" data-day="1">${t('tomorrow')}</button>
  </div>`;
  if (todayOver) html += `<p class="muted">${t('dayOver')}</p>`;
  html += `<div class="card verdict v-${d.verdict}">
    <div class="vhead">${verdictBadge(d.verdict)}<span class="muted">${fmtDay(d.day)}</span></div>
    <div class="vlong">${t(d.verdict + 'Long')}</div>
    <div class="muted small">${t('confidence')}: ${t('conf_' + d.confidence)}</div>`;
  if (b?.window) {
    html += `<div class="best">
      <div><b>${t('bestWindow')}:</b> ${fmtTime(b.window.start)}–${fmtTime(b.window.end)}</div>
      <div><b>${t('bestSpot')}:</b> ${esc(b.spot.name)}</div>
      <div><b>${t('species')}:</b> ${spName(b.sp)} <span class="muted small">(${t(b.sp + 'How')})</span> ${scorePill(b.window.max)}</div>
    </div>
    <div class="why"><b>${t('why')}:</b>${reasonsHtml(b.row, b.sp)}</div>
    ${conditionsLine(b.row)}`;
  } else {
    html += `<p>${t('noWindow')}</p>`;
  }
  const allRows = d.perSpot.flatMap(e => (state.scored[e.spot.id] || []).filter(r => r.t >= d.day && r.t < d.day + 24 * H && !r.night));
  const dangerSpots = d.perSpot.filter(e => e.worstSafety !== 'ok');
  if (dangerSpots.length) {
    html += `<details class="safety-box"><summary>⚠️ ${t('safety')}: ${dangerSpots.map(e => esc(e.spot.name)).join(', ')}</summary>${safetyHtml(allRows)}</details>`;
  }
  html += `</div>`;

  html += `<div class="card small">
    ☀️ ${t('sunrise')} ${fmtTime(sun.sunrise)} · ${t('sunset')} ${fmtTime(sun.sunset)}<br>
    🌙 ${moonPhaseName(d.moon.phase, getLang())} (${Math.round(d.moon.fraction * 100)}%)<br>
    🌊 ${ext.map(e => `${e.type === 'high' ? t('high') : t('low')} ${fmtTime(e.t)} (${e.v.toFixed(1)} м)`).join(' · ') || '—'}
  </div>`;

  html += `<h3>${t('allSpots')}</h3><div class="spotlist">`;
  const sorted = [...d.perSpot].sort((a, b2) => Math.max(b2.sp.lubina.max, b2.sp.sargo.max) - Math.max(a.sp.lubina.max, a.sp.sargo.max));
  for (const e of sorted) {
    const w = sp => e.sp[sp].windows[0];
    html += `<button class="spotrow" data-spot="${e.spot.id}">
      <span class="sname">${e.worstSafety === 'danger' ? '⛔' : e.worstSafety === 'caution' ? '⚠️' : '✅'} ${esc(e.spot.name)} <span class="muted small">${t(e.spot.type === 'port' ? 'port' : 'rocks')}</span></span>
      <span class="sp">${t('lubina')} ${scorePill(e.sp.lubina.max)} <span class="muted small">${w('lubina') ? fmtTime(w('lubina').start) : ''}</span></span>
      <span class="sp">${t('sargo')} ${scorePill(e.sp.sargo.max)} <span class="muted small">${w('sargo') ? fmtTime(w('sargo').start) : ''}</span></span>
    </button>`;
  }
  html += `</div>`;
  return html;
}

function chartSvg(rows, ext) {
  // 3 доби: стовпчики хвилі біля місця, лінія вітру, крива рівня моря, бали
  const W = 720, Hh = 220, pad = 24;
  if (!rows.length) return '';
  const t0 = rows[0].t, t1 = rows[rows.length - 1].t;
  const x = t => pad + (t - t0) / (t1 - t0) * (W - 2 * pad);
  const yScore = s => Hh - pad - s / 100 * (Hh - 2 * pad);
  const maxHs = Math.max(3, ...rows.map(r => r.w?.hsEff || 0));
  const sl = rows.map(r => r.h.sl).filter(v => v != null);
  const slMin = Math.min(...sl), slMax = Math.max(...sl);
  const ySl = v => Hh - pad - (v - slMin) / (slMax - slMin || 1) * (Hh - 2 * pad) * 0.5;
  let g = '';
  // ніч
  for (const r of rows) if (r.night) g += `<rect x="${x(r.t)}" y="${pad}" width="${(W - 2 * pad) / rows.length + 1}" height="${Hh - 2 * pad}" fill="var(--night)"/>`;
  // дні
  for (const r of rows) {
    const d = new Date(r.t);
    if (d.getHours() === 0) g += `<line x1="${x(r.t)}" x2="${x(r.t)}" y1="${pad}" y2="${Hh - pad}" stroke="var(--grid)"/><text x="${x(r.t) + 3}" y="${pad - 6}" class="ax">${fmtDay(r.t)}</text>`;
  }
  // хвилі
  for (const r of rows) {
    if (!r.w) continue;
    const hgt = r.w.hsEff / maxHs * (Hh - 2 * pad) * 0.6;
    const col = r.safety.level === 'danger' ? 'var(--bad)' : r.safety.level === 'caution' ? 'var(--mid)' : 'var(--wave)';
    g += `<rect x="${x(r.t)}" y="${Hh - pad - hgt}" width="${Math.max(1, (W - 2 * pad) / rows.length - 1)}" height="${hgt}" fill="${col}" opacity=".45"/>`;
  }
  const path = (fn) => rows.map((r, i) => `${i ? 'L' : 'M'}${x(r.t).toFixed(1)},${fn(r).toFixed(1)}`).join('');
  if (sl.length) g += `<path d="${rows.filter(r => r.h.sl != null).map((r, i) => `${i ? 'L' : 'M'}${x(r.t).toFixed(1)},${ySl(r.h.sl).toFixed(1)}`).join('')}" fill="none" stroke="var(--tide)" stroke-width="1.5" stroke-dasharray="4 3"/>`;
  g += `<path d="${path(r => yScore(r.night ? 0 : r.lubina.score))}" fill="none" stroke="var(--lub)" stroke-width="2"/>`;
  g += `<path d="${path(r => yScore(r.night ? 0 : r.sargo.score))}" fill="none" stroke="var(--sar)" stroke-width="2"/>`;
  return `<svg viewBox="0 0 ${W} ${Hh}" class="chart">${g}</svg>
    <div class="legend small"><span class="lg lub"></span>${t('lubina')} <span class="lg sar"></span>${t('sargo')} <span class="lg wave"></span>${t('waves')} <span class="lg tide"></span>${t('tide')}</div>`;
}

function viewSpots() {
  if (!state.scored) return `<p class="muted">${t('loading')}</p>`;
  const id = state.spotSel || state.spots[0].id;
  const spot = state.spots.find(s => s.id === id) || state.spots[0];
  const rows = (state.scored[spot.id] || []).filter(r => r.t >= Date.now() - 2 * H && r.t < Date.now() + 72 * H);
  const ext = tideExtremes(state.data.spots[spot.id].hours);
  let html = `<select id="spotSel">${state.spots.map(s => `<option value="${s.id}" ${s.id === spot.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
    <p class="muted small">${esc(spot.note?.[getLang()] || '')} · ${t(spot.type === 'port' ? 'port' : 'rocks')} · ${dirName(spot.facing)}
    · <a href="https://maps.google.com/?q=${spot.lat},${spot.lon}" target="_blank" rel="noopener">Maps</a></p>
    ${chartSvg(rows, ext)}
    <h3>${t('hourly')}</h3><div class="tablewrap"><table class="hourly"><thead><tr>
      <th></th><th>${t('lubina')}</th><th>${t('sargo')}</th><th>${t('waves')}</th><th>${t('wind')}</th><th>${t('tide')}</th><th>${t('safety')}</th></tr></thead><tbody>`;
  let lastDay = '';
  for (const r of rows) {
    if (r.night) continue;
    const day = fmtDay(r.t);
    if (day !== lastDay) { html += `<tr class="dayrow"><td colspan="7">${day}</td></tr>`; lastDay = day; }
    const h = r.h;
    html += `<tr data-row="${r.t}">
      <td>${fmtTime(r.t)}</td><td>${scorePill(r.lubina.score)}</td><td>${scorePill(r.sargo.score)}</td>
      <td>${r.w ? r.w.hsEff.toFixed(1) : '—'}<span class="muted small"> (${h.hs?.toFixed(1) ?? '—'}/${h.tp ? Math.round(h.tp) : '—'}с)</span></td>
      <td>${h.wind != null ? Math.round(h.wind) : '—'} ${dirName(h.windDir)}</td>
      <td>${r.tide ? (r.tide.rising ? '↑' : '↓') + (r.tide.hoursFromHigh > 0 ? '+' : '') + r.tide.hoursFromHigh.toFixed(1) : '—'}</td>
      <td>${r.safety.level === 'danger' ? '⛔' : r.safety.level === 'caution' ? '⚠️' : '✅'}</td></tr>`;
  }
  html += `</tbody></table></div><p class="muted small">${t('tide')}: ↑/↓ = ${getLang() === 'uk' ? 'годин від повної води' : 'horas desde pleamar'}. ${t('waves')}: ${getLang() === 'uk' ? 'біля місця (у морі/період)' : 'en el pesquero (fuera/periodo)'}.</p>
  <div id="rowDetail"></div>`;
  return html;
}

function viewWeek() {
  if (!state.days) return `<p class="muted">${t('loading')}</p>`;
  let html = '';
  for (const d of state.days) {
    if (!d.perSpot.length) continue;
    const b = d.best;
    const maxOf = sp => Math.max(0, ...d.perSpot.filter(e => e.spot.species.includes(sp)).map(e => e.sp[sp].max));
    html += `<div class="card week v-${d.verdict}" data-weekday="${d.dayOffset}">
      <div class="vhead"><b>${fmtDay(d.day)}</b>${verdictBadge(d.verdict)}</div>
      <div class="small">${b?.window ? `${esc(b.spot.name)} · ${spName(b.sp)} · ${fmtTime(b.window.start)}–${fmtTime(b.window.end)}` : t('noWindow')}</div>
      <div class="small">${t('lubina')} ${scorePill(maxOf('lubina'))} ${t('sargo')} ${scorePill(maxOf('sargo'))}
        <span class="muted">· ${t('confidence')}: ${t('conf_' + d.confidence)} · 🌙 ${moonPhaseName(d.moon.phase, getLang())}</span></div>
    </div>`;
  }
  return html;
}

function mdLite(s) {
  return esc(s)
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/(^|\s)_([^_]+)_(?=\s|$)/g, '$1<i class="muted">$2</i>')
    .replace(/^### (.*)$/gm, '<b>$1</b>')
    .replace(/^## (.*)$/gm, '<b>$1</b>')
    .replace(/^[-*] (.*)$/gm, '• $1')
    .replace(/\n/g, '<br>');
}

function viewChat() {
  let html = '';
  if (!hasAiKey()) html += `<div class="card">${t('chatNoKey')} <a href="#settings">→ ${t('tabSettings')}</a></div>`;
  html += `<p class="muted small">${t('chatPaste')}</p><div class="chatlog" id="chatlog">`;
  for (const m of state.chat) html += `<div class="msg ${m.role}">${mdLite(m.text)}</div>`;
  if (state.chatBusy && !state.chat.at(-1)?.text) html += `<div class="msg assistant muted">${t('chatThinking')}</div>`;
  html += `</div>
  <form id="chatForm" class="chatform">
    <textarea id="chatInput" rows="3" placeholder="${esc(t('chatPlaceholder'))}" ${state.chatBusy ? 'disabled' : ''}></textarea>
    <div class="row"><button type="submit" ${state.chatBusy ? 'disabled' : ''}>${t('chatSend')}</button>
    <button type="button" id="chatClear" class="secondary">${t('chatClear')}</button></div>
  </form>`;
  return html;
}

function viewLog() {
  const list = loadJournal();
  const nowLocal = new Date(Date.now() - new Date().getTimezoneOffset() * 60e3).toISOString().slice(0, 16);
  const cal = calibration(list);
  let html = `<form id="logForm" class="card form">
    <label>${t('logDate')}<input type="datetime-local" name="t" value="${nowLocal}" required></label>
    <label>${t('logSpot')}<select name="spot">${state.spots.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}<option value="other">—</option></select></label>
    <label>${t('logFish')}<select name="fish"><option value="sargo">${t('sargo')}</option><option value="lubina">${t('lubina')}</option><option value="other">—</option></select></label>
    <label>${t('logCount')} <span class="muted small">${t('logZero')}</span><input type="number" name="count" min="0" value="0"></label>
    <label>${t('logSize')}<input type="number" name="size" min="0" step="0.5"></label>
    <label>${t('logBait')}<input name="bait" list="baits"><datalist id="baits"><option>gamba</option><option>gusano coreano</option><option>vinilo</option><option>cucharilla</option><option>sardina</option></datalist></label>
    <label>${t('logNotes')}<textarea name="notes" rows="2"></textarea></label>
    <button type="submit">${t('logSave')}</button>
  </form>`;
  if (list.length) {
    html += `<div class="card small">📊 ${['lubina', 'sargo'].map(sp => `${t(sp)}: n=${cal[sp].n}, ${getLang() === 'uk' ? 'середній бал з уловом' : 'media con captura'} ${cal[sp].avgWithFish ?? '—'}, ${getLang() === 'uk' ? 'без улову' : 'sin captura'} ${cal[sp].avgWithout ?? '—'}`).join('<br>')}</div>`;
  }
  html += list.length ? '' : `<p class="muted">${t('logNone')}</p>`;
  for (const [i, j] of [...list.entries()].reverse()) {
    html += `<div class="card small logitem"><b>${new Date(j.t).toLocaleString(getLang() === 'uk' ? 'uk-UA' : 'es-ES', { dateStyle: 'short', timeStyle: 'short' })}</b> · ${esc(j.spotName)} · ${t(j.fish) || j.fish}: <b>${j.count}</b>${j.size ? ` · ${j.size} cm` : ''} ${j.bait ? '· ' + esc(j.bait) : ''}
      ${j.notes ? `<div>${esc(j.notes)}</div>` : ''}
      ${j.cond ? `<div class="muted">${t('logConditions')}: 🌊${j.cond.hsEff?.toFixed?.(1) ?? '—'} м · 💨${Math.round(j.cond.wind ?? 0)} ${dirName(j.cond.windDir)} · ${t('tide')} ${j.cond.tideH?.toFixed?.(1) ?? '—'} · ${t('score')} ${j.cond.scoreL}/${j.cond.scoreS}</div>` : ''}
      <button class="link" data-del="${i}">${t('logDelete')}</button></div>`;
  }
  html += `<div class="row"><button id="logExport" class="secondary">${t('logExport')}</button>
    <label class="secondary btnlike">${t('logImport')}<input type="file" id="logImport" accept="application/json" hidden></label></div>`;
  return html;
}

function viewInfo() {
  return `<div class="card info">${INFO[getLang()]}</div><p class="muted small">${t('install')}</p>`;
}

function viewSettings() {
  const ai = loadAiSettings();
  const s = state.settings;
  return `<form id="setForm" class="card form">
    <label>${t('setLang')}<select name="lang"><option value="uk" ${getLang() === 'uk' ? 'selected' : ''}>Українська</option><option value="es" ${getLang() === 'es' ? 'selected' : ''}>Español</option></select></label>
    <h3>${t('setAi')}</h3>
    <label><select name="provider">
      <option value="gemini" ${ai.provider !== 'claude' ? 'selected' : ''}>Google Gemini</option>
      <option value="claude" ${ai.provider === 'claude' ? 'selected' : ''}>Anthropic Claude</option></select></label>
    <label>${t('setGeminiKey')} <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com</a><input name="geminiKey" type="password" autocomplete="off" value="${esc(ai.geminiKey || '')}"></label>
    <label>${t('setGeminiModel')}<input name="geminiModel" value="${esc(ai.geminiModel || '')}" placeholder="auto"></label>
    <label>${t('setClaudeKey')} <a href="https://platform.claude.com" target="_blank" rel="noopener">platform.claude.com</a><input name="claudeKey" type="password" autocomplete="off" value="${esc(ai.claudeKey || '')}"></label>
    <label>${t('setClaudeModel')}<select name="claudeModel">
      <option value="claude-opus-5-6" ${(ai.claudeModel || 'claude-opus-5-6') === 'claude-opus-5-6' ? 'selected' : ''}>Claude Opus 5.6</option>
      <option value="claude-sonnet-5-6" ${ai.claudeModel === 'claude-sonnet-5-6' ? 'selected' : ''}>Claude Sonnet 5.6</option>
      <option value="claude-haiku-5-5" ${ai.claudeModel === 'claude-haiku-5-5' ? 'selected' : ''}>Claude Haiku 5.5</option></select></label>
    <label class="check"><input type="checkbox" name="webSearch" ${ai.webSearch !== false ? 'checked' : ''}> ${getLang() === 'uk' ? 'Дозволити ШІ шукати в інтернеті (попередження, звіти рибалок)' : 'Permitir a la IA buscar en internet (avisos, partes de pesca)'}</label>
    <p class="muted small">${t('setKeyNote')}</p>
    <h3>${t('setSafety')}</h3>
    <label>${t('setWaveLimit')}<input name="waveLimit" type="number" step="0.1" min="0.5" max="5" value="${s.waveLimit}"></label>
    <label>${t('setWaveCaution')}<input name="waveCaution" type="number" step="0.1" min="0.3" max="5" value="${s.waveCaution}"></label>
    <label>${t('setGust')}<input name="gustLimit" type="number" step="1" min="20" max="100" value="${s.gustLimit}"></label>
    <button type="submit">${t('setSave')}</button>
  </form>
  <div class="card form">
    <h3>${t('setNotif')}</h3>
    <p class="muted small">${t('setNotifHelp')}</p>
    <label>${t('setVapid')}<input id="vapid" value="${esc(localStorage.getItem('pesca.vapid') || VAPID_PUBLIC_KEY)}"></label>
    <button id="notifBtn" type="button">${t('setNotifEnable')}</button>
    <label>${t('setSubscription')}<textarea id="subOut" rows="4" readonly></textarea></label>
  </div>
  <div class="card form">
    <h3>${t('setSpots')}</h3>
    <p class="muted small">${t('setSpotsHelp')}</p>
    <textarea id="spotsJson" rows="10" class="mono">${esc(JSON.stringify(state.spots, null, 1))}</textarea>
    <div class="row"><button id="spotsSave" type="button">${t('setSave')}</button><button id="spotsReset" type="button" class="secondary">${t('setReset')}</button></div>
  </div>`;
}

// ---------- рендер ----------

const TABS = [
  ['today', '🎣', 'tabToday'], ['spots', '📍', 'tabSpots'], ['week', '📅', 'tabWeek'],
  ['chat', '💬', 'tabChat'], ['log', '📓', 'tabLog'], ['info', 'ℹ️', 'tabInfo'], ['settings', '⚙️', 'tabSettings'],
];

function render() {
  document.documentElement.lang = getLang();
  const views = { today: viewToday, spots: viewSpots, week: viewWeek, chat: viewChat, log: viewLog, info: viewInfo, settings: viewSettings };
  const status = state.data
    ? `${t('updated')} ${fmtTime(state.data.fetchedAt)} · ${t('source')}: ${esc(state.data.source)}`
    : '';
  app.innerHTML = `
    <header><h1>${t('appName')}</h1>
      <button id="refresh" class="icon" title="${t('refresh')}" ${state.loading ? 'disabled' : ''}>${state.loading ? '⏳' : '🔄'}</button></header>
    ${state.offline ? `<div class="banner">${t('offline')} ${fmtTime(state.data.fetchedAt)}</div>` : ''}
    ${state.error && !state.data ? `<div class="banner err">${t('errorLoad')}: ${esc(state.error)}</div>` : ''}
    ${state.data?.errors?.length ? `<div class="banner">${esc(state.data.errors.join('; '))}</div>` : ''}
    <main>${(views[state.tab] || viewToday)()}</main>
    <p class="status muted small">${status}</p>
    <nav>${TABS.map(([id, ic, key]) => `<a href="#${id}" class="${state.tab === id ? 'on' : ''}"><span>${ic}</span><small>${t(key)}</small></a>`).join('')}</nav>`;
  bind();
  if (state.tab === 'chat') { const l = document.getElementById('chatlog'); if (l) l.scrollTop = l.scrollHeight; }
}

function bind() {
  document.getElementById('refresh')?.addEventListener('click', () => load(true));
  app.querySelectorAll('[data-day]').forEach(b => b.addEventListener('click', () => { state.daySel = +b.dataset.day; render(); }));
  app.querySelectorAll('[data-spot]').forEach(b => b.addEventListener('click', () => { state.spotSel = b.dataset.spot; location.hash = 'spots'; }));
  app.querySelectorAll('[data-weekday]').forEach(b => b.addEventListener('click', () => {
    const d = +b.dataset.weekday; if (d <= 1) { state.daySel = d; location.hash = 'today'; }
  }));
  document.getElementById('spotSel')?.addEventListener('change', e => { state.spotSel = e.target.value; render(); });
  app.querySelectorAll('tr[data-row]').forEach(tr => tr.addEventListener('click', () => {
    const id = state.spotSel || state.spots[0].id;
    const r = state.scored[id].find(x => x.t === +tr.dataset.row);
    const el = document.getElementById('rowDetail');
    el.innerHTML = `<div class="card"><b>${fmtDay(r.t)} ${fmtTime(r.t)}</b>${safetyHtml([r])}${conditionsLine(r)}
      <div class="two"><div><b>${t('lubina')}</b> ${scorePill(r.lubina.score)}${reasonsHtml(r, 'lubina')}</div>
      <div><b>${t('sargo')}</b> ${scorePill(r.sargo.score)}${reasonsHtml(r, 'sargo')}</div></div></div>`;
    el.scrollIntoView({ behavior: 'smooth' });
  }));

  // чат
  document.getElementById('chatForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.getElementById('chatInput');
    const q = input.value.trim();
    if (!q || state.chatBusy || !state.data) return;
    state.chat.push({ role: 'user', text: q });
    state.chatBusy = true;
    const ans = { role: 'assistant', text: '' };
    state.chat.push(ans);
    render();
    try {
      const ctx = buildContext({ spots: state.spots, scored: state.scored, days: state.days, data: state.data, settings: state.settings }, loadJournal());
      const history = state.chat.slice(0, -1).slice(-12);
      for await (const chunk of chatStream({ context: ctx, history })) {
        ans.text += chunk;
        const log = document.getElementById('chatlog');
        if (log) { log.lastElementChild.innerHTML = mdLite(ans.text); log.lastElementChild.classList.remove('muted'); log.scrollTop = log.scrollHeight; }
      }
    } catch (err) {
      ans.text = err.message === 'NO_KEY' ? t('chatNoKey') : `❌ ${err.message}`;
    } finally {
      state.chatBusy = false;
      sessionStorage.setItem('pesca.chat', JSON.stringify(state.chat));
      render();
    }
  });
  document.getElementById('chatClear')?.addEventListener('click', () => { state.chat = []; sessionStorage.removeItem('pesca.chat'); render(); });

  // журнал
  document.getElementById('logForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const ts = new Date(f.get('t')).getTime();
    const spotId = f.get('spot');
    const spot = state.spots.find(s => s.id === spotId);
    const list = loadJournal();
    list.push({
      t: ts, spot: spotId, spotName: spot?.name || '—', fish: f.get('fish'),
      count: +f.get('count') || 0, size: f.get('size') ? +f.get('size') : null,
      bait: f.get('bait'), notes: f.get('notes'),
      cond: spot ? conditionsAt(state.scored?.[spotId], ts) : null,
    });
    list.sort((a, b) => a.t - b.t);
    saveJournal(list);
    render();
  });
  app.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => {
    const list = loadJournal(); list.splice(+b.dataset.del, 1); saveJournal(list); render();
  }));
  document.getElementById('logExport')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(loadJournal(), null, 1)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'pesca-diario.json' });
    a.click();
  });
  document.getElementById('logImport')?.addEventListener('change', async (e) => {
    const file = e.target.files[0]; if (!file) return;
    try {
      const imported = JSON.parse(await file.text());
      if (!Array.isArray(imported)) throw new Error('bad file');
      const list = loadJournal();
      const keys = new Set(list.map(j => j.t + j.spot));
      for (const j of imported) if (!keys.has(j.t + j.spot)) list.push(j);
      list.sort((a, b) => a.t - b.t); saveJournal(list); render();
    } catch (err) { alert(err.message); }
  });

  // налаштування
  document.getElementById('setForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    setLang(f.get('lang'));
    const prev = loadAiSettings();
    saveAiSettings({
      provider: f.get('provider'),
      geminiKey: f.get('geminiKey').trim(), geminiModel: f.get('geminiModel').trim(),
      claudeKey: f.get('claudeKey').trim(), claudeModel: f.get('claudeModel'),
      webSearch: f.get('webSearch') === 'on',
    });
    if (prev.geminiModel !== f.get('geminiModel').trim() || prev.geminiKey !== f.get('geminiKey').trim()) sessionStorage.removeItem('pesca.geminiModel');
    state.settings = { ...state.settings, waveLimit: +f.get('waveLimit'), waveCaution: +f.get('waveCaution'), gustLimit: +f.get('gustLimit') };
    localStorage.setItem('pesca.settings', JSON.stringify(state.settings));
    if (state.data) compute();
    render();
    toast(t('saved'));
  });
  document.getElementById('notifBtn')?.addEventListener('click', async () => {
    const key = document.getElementById('vapid').value.trim();
    localStorage.setItem('pesca.vapid', key);
    try {
      document.getElementById('subOut').value = await subscribePush(key);
    } catch (err) { alert(err.message); }
  });
  document.getElementById('spotsSave')?.addEventListener('click', () => {
    try {
      const spots = JSON.parse(document.getElementById('spotsJson').value);
      if (!Array.isArray(spots) || !spots.every(s => s.id && s.lat != null && s.lon != null && s.sea && s.facing != null)) throw new Error('JSON: id, lat, lon, sea{lat,lon}, facing');
      for (const s of spots) { s.shelter ??= 1; s.type ??= 'rocks'; s.species ??= ['lubina', 'sargo']; }
      state.spots = spots; saveSpots(spots); load(true); toast(t('saved'));
    } catch (err) { alert(err.message); }
  });
  document.getElementById('spotsReset')?.addEventListener('click', () => {
    state.spots = DEFAULT_SPOTS; saveSpots(DEFAULT_SPOTS); load(true); render();
  });
}

function toast(msg) {
  const el = Object.assign(document.createElement('div'), { className: 'toast', textContent: msg });
  document.body.append(el); setTimeout(() => el.remove(), 1800);
}

window.addEventListener('hashchange', () => { state.tab = location.hash.slice(1) || 'today'; render(); window.scrollTo(0, 0); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') load(); });

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js');
}

render();
load();
