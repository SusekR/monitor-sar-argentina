import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseRss, parseCap, selectNotices } from '../job/smn.js';
import { inForce, pointInPolygon, stationsInArea } from '../site/lib/notices.js';

// Saved copies of SMN's real feeds from 21 December 2026.
const read = (name) => readFileSync(new URL(`./fixtures/smn/${name}`, import.meta.url), 'utf8');
// When the copies were read.
const NOW = Date.parse('2026-12-21T22:50:00.000Z');

test('the Warnings feed lists each Warning with its CAP file', () => {
  const items = parseRss(read('rss_alertaCAP.xml'));
  assert.equal(items.length, 7);
  assert.deepEqual(items[0], {
    title: 'Tormentas',
    link: 'https://ssl.smn.gob.ar/feeds/CAP/alertas/CAP_20261221210937_Tormenta_Llanura_alertas.xml',
  });
});

test('the Short-term notices feed lists each notice with its CAP file', () => {
  const items = parseRss(read('rss_acpCAP.xml'));
  assert.equal(items.length, 7);
  assert.match(items[0].link, /avisocortoplazo\/2026_12_21_2221_cap_es\.xml$/);
});

const warnings = parseCap(read('CAP_20261221210937_Tormenta_Llanura_alertas.xml'), {
  kind: 'warning',
  now: NOW,
  url: 'https://ssl.smn.gob.ar/feeds/CAP/alertas/CAP_20261221210937_Tormenta_Llanura_alertas.xml',
});

test('a Warning CAP file gives one entry per time block, with phenomenon, level and validity', () => {
  assert.equal(warnings.length, 18);
  const [first] = warnings;
  assert.equal(first.kind, 'warning');
  assert.equal(first.event, 'Tormentas');
  assert.equal(first.level, 'orange'); // CAP severity Severe
  assert.equal(first.onset, '2026-12-21T21:09:34.000Z');
  assert.equal(first.expires, '2026-12-22T02:59:59.000Z');
  assert.equal(first.polygons.length, 14);
  assert.deepEqual(first.polygons[0][0], [-33.82, -59.24]);
});

test('CAP severity Moderate is SMN yellow', () => {
  assert.equal(warnings.find((w) => w.onset === '2026-12-22T15:00:00.000Z').level, 'yellow');
});

test('a Short-term notice takes its level from its headline and its area from its description', () => {
  const [notice] = parseCap(read('2026_12_21_2102_cap_es.xml'), { kind: 'notice', url: 'x', now: NOW });
  assert.equal(notice.kind, 'notice');
  assert.equal(notice.event, 'TORMENTAS FUERTES');
  assert.equal(notice.level, 'orange');
  assert.equal(notice.headline, 'AVISO NARANJA POR TORMENTAS FUERTES CON LLUVIAS INTENSAS, RAFAGAS Y CAIDA DE GRANIZO');
  assert.match(notice.area, /^SANTA FE: CASEROS - CONSTITUCION/);
  // No onset: it holds from when it was sent.
  assert.equal(notice.onset, '2026-12-21T21:02:00.000Z');
  assert.equal(notice.expires, '2026-12-21T23:02:00.000Z');
  assert.equal(notice.polygons[0].length, 7);
});

test('notices past their validity are dropped', () => {
  const lluvia = parseCap(read('CAP_20261221211056_Lluvia_Patagonia_alertas.xml'), { kind: 'warning', url: 'x', now: NOW });
  const kept = selectNotices(lluvia, NOW, { corridorOnly: false });
  assert.ok(kept.length < lluvia.length);
  for (const notice of kept) assert.ok(Date.parse(notice.expires) > NOW);
});

test('the same Warning published in two regional files is kept once', () => {
  const patagonia = parseCap(read('CAP_20261221210937_Tormenta_Patagonia_alertas.xml'), { kind: 'warning', url: 'y', now: NOW });
  const kept = selectNotices([...warnings, ...patagonia], NOW, { corridorOnly: false });
  assert.equal(kept.length, selectNotices(warnings, NOW, { corridorOnly: false }).length);
});

test('only areas touching the Corridor are kept', () => {
  const lluvia = parseCap(read('CAP_20261221211056_Lluvia_Patagonia_alertas.xml'), { kind: 'warning', url: 'x', now: NOW });
  // Rain over Patagonia does not touch the Corridor.
  assert.equal(selectNotices(lluvia, NOW).length, 0);
  // Storms over the plains do.
  assert.ok(selectNotices(warnings, NOW).length > 0);
});

test('the page shows a notice only while it is in force or still to come', () => {
  const notice = { onset: '2026-12-22T00:00:00.000Z', expires: '2026-12-22T06:00:00.000Z' };
  assert.equal(inForce(notice, Date.parse('2026-12-22T05:59:00.000Z')), true);
  assert.equal(inForce(notice, Date.parse('2026-12-21T20:00:00.000Z')), true);
  assert.equal(inForce(notice, Date.parse('2026-12-22T06:00:00.000Z')), false);
});

test('a Station inside an area is found, one outside is not', () => {
  const square = [[-33, -61], [-33, -60], [-34, -60], [-34, -61]];
  assert.equal(pointInPolygon({ lat: -33.5, lon: -60.5 }, square), true);
  assert.equal(pointInPolygon({ lat: -32.9, lon: -60.5 }, square), false);
  const found = stationsInArea(
    [{ name: 'Dentro', position: { lat: -33.5, lon: -60.5 } }, { name: 'Fuera', position: { lat: -31, lon: -60 } }],
    { polygons: [square] },
  );
  assert.deepEqual(found.map((s) => s.name), ['Dentro']);
});

test("SMN's UTC times labelled -03:00 are read as UTC", () => {
  // The notice file is named 2102 (21:02 UTC) and was in the feed at 22:50 UTC.
  // Read as labelled it would have been sent at 00:02 UTC the next day.
  const [notice] = parseCap(read('2026_12_21_2102_cap_es.xml'), { kind: 'notice', url: 'x', now: NOW });
  assert.equal(notice.onset, '2026-12-21T21:02:00.000Z');
});

test('a CAP file whose labels are honest is read as labelled', () => {
  const honest = read('2026_12_21_2102_cap_es.xml');
  // Read four hours later, the labelled sent time is in the past: no correction.
  const later = Date.parse('2026-12-22T04:00:00.000Z');
  const [notice] = parseCap(honest, { kind: 'notice', url: 'x', now: later });
  assert.equal(notice.onset, '2026-12-22T00:02:00.000Z');
});
