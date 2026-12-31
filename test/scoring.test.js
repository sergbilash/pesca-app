import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SPOTS } from '../src/spots.js';
import { fetchAll } from '../src/data.js';
import { scoreSpot, summarizeDays, effectiveWave, safetyAt, angDiff, DEFAULT_SETTINGS } from '../src/scoring.js';
import { tideExtremes } from '../src/astro.js';
import { mockFetch } from './mock.js';

test('angDiff', () => {
  assert.equal(angDiff(350, 10), 20);
  assert.equal(angDiff(90, 270), 180);
});

test('port is sheltered compared to open rocks', () => {
  const h = { hs: 3, waveDir: 320, tp: 12 };
  const rocks = DEFAULT_SPOTS.find(s => s.id === 'razo');
  const port = DEFAULT_SPOTS.find(s => s.id === 'oza');
  assert.ok(effectiveWave(h, rocks).hsEff > 2.5);
  assert.ok(effectiveWave(h, port).hsEff < 1);
});

test('big long-period swell on rocks is danger', () => {
  const spot = DEFAULT_SPOTS.find(s => s.id === 'malpica');
  const h = { hs: 2.2, waveDir: 330, tp: 15, wind: 10, gust: 20 };
  const s = safetyAt(h, spot, effectiveWave(h, spot), DEFAULT_SETTINGS);
  assert.equal(s.level, 'danger');
});

test('tide extremes found ~every 6.2h', async () => {
  const data = await fetchAll(DEFAULT_SPOTS, mockFetch(DEFAULT_SPOTS));
  const ext = tideExtremes(data.spots.razo.hours);
  assert.ok(ext.length > 30);
  const gaps = ext.slice(1).map((e, i) => (e.t - ext[i].t) / 3600e3);
  for (const g of gaps) assert.ok(g > 5.5 && g < 7, `gap ${g}`);
});

test('full pipeline produces 7 days with verdicts and storm day is not GO on rocks', async () => {
  const data = await fetchAll(DEFAULT_SPOTS, mockFetch(DEFAULT_SPOTS, { stormDay: 2 }));
  const scored = {};
  for (const s of DEFAULT_SPOTS) scored[s.id] = scoreSpot(s, data.spots[s.id].hours);
  const days = summarizeDays(DEFAULT_SPOTS, scored);
  assert.equal(days.length, 7);
  for (const d of days) assert.ok(['go', 'maybe', 'no'].includes(d.verdict));
  const storm = days[2];
  const razo = storm.perSpot.find(p => p.spot.id === 'razo');
  assert.equal(razo.worstSafety, 'danger');
  if (storm.best && storm.verdict !== 'no') assert.notEqual(storm.best.spot.id, 'razo');
  // всі бали в межах
  for (const r of scored.razo) { assert.ok(r.lubina.score >= 0 && r.lubina.score <= 100); }
});
