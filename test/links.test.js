import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { LINKS, heightSource, levelsSource, origin } from '../site/lib/links.js';
import { ZARATE, INA_SOURCES, SENSORS } from '../site/lib/focus.js';
import { joinSources } from '../site/lib/prefectura.js';
import { MODELS, rainUrl } from '../job/rain.js';
import { renderSources } from '../site/sources.js';

const earlier = '2026-12-30T03:00:00.000Z';
const later = '2026-12-30T15:00:00.000Z';
const station = (id, inaAt, prefecturaAt, extra) =>
  joinSources(
    { id, name: 'X', alertLevel: 2, evacuationLevel: 2.2, reading: { height: 1, observedAt: inaAt }, ...extra },
    { scales: { [id]: { alertLevel: 2.2, evacuationLevel: 2.45, height: 1.1, observedAt: prefecturaAt } } },
  );

test('the arrow leads to whoever published the height shown', () => {
  assert.deepEqual(heightSource(station(19, earlier, later)), { publisher: 'Prefectura', href: LINKS.prefectura });
  const ina = heightSource(station(19, later, earlier));
  assert.equal(ina.publisher, 'el INA');
  assert.match(ina.href, /siteCode=19&varId=2&/);
  const sensor = heightSource(station(19, earlier, later, { sensor: { height: 1.2, observedAt: '2026-12-30T16:00:00.000Z' } }));
  assert.match(sensor.href, new RegExp(`seriesId=${SENSORS[19]}&`));
});

test('in Zárate it leads to the sensor, or to its scale when the sensor did not answer', () => {
  const { sensor } = INA_SOURCES[ZARATE];
  assert.match(heightSource(station(ZARATE, later, earlier, { fromSensor: true })).href, new RegExp(`seriesId=${sensor}&`));
  assert.match(heightSource(station(ZARATE, later, earlier)).href, /siteCode=40&varId=2&/);
  assert.equal(heightSource(station(ZARATE, earlier, later, { fromSensor: true })).href, LINKS.prefectura);
});

test('levels lead to whoever published the ones shown', () => {
  assert.equal(levelsSource(station(ZARATE, later, earlier)).href, LINKS.prefectura);
  assert.equal(levelsSource({ levelsFrom: 'INA' }).href, LINKS.inaMap);
});

test('INA pages reach the end of today, which they read as the start of each date', () => {
  for (const href of [LINKS.sensor(1), LINKS.sensor(1, 2), LINKS.station(1)]) assert.match(href, /timeEnd=now\+1days/);
  assert.match(LINKS.forecast(1, 2), /timeEnd=now\+5days/);
});

test('the rain page asks for the same place and models as the hourly job', () => {
  const page = new URL(LINKS.openMeteo).searchParams;
  const job = new URL(rainUrl({ lat: -34.0987818311696, lon: -59.0108657589595 })).searchParams;
  for (const name of ['latitude', 'longitude', 'hourly', 'models', 'forecast_days']) assert.equal(page.get(name), job.get(name), name);
  assert.equal(page.get('models'), MODELS.join(','));
});

test('an arrow has a name, opens apart and keeps its address whole', () => {
  const html = origin({ publisher: 'el INA', href: 'https://a.test/x&y=1' }, 'la altura de "X"', 'INA');
  assert.match(html, /target="_blank" rel="noopener"/);
  assert.match(html, /aria-label="Ver la altura de &#34;X&#34; en el INA \(abre otra pestaña\)"/);
  assert.match(html, /href="https:\/\/a\.test\/x&#38;y=1"/);
});

test('the sources section says why a figure can differ, with the levels INA gives Zárate', () => {
  const zarate = { id: ZARATE, name: 'Zárate', alertLevel: 2, evacuationLevel: 2.2, reading: { height: 1, observedAt: later } };
  const html = renderSources({ stations: [zarate], focus: [], comparison: { readAt: later, compared: 1, differing: {} }, collectedAt: later });
  assert.match(html, /Si un número no coincide con la fuente/);
  assert.match(html, /INA publica otros: 2,00 m \/ 2,20 m/);
});

test('the page shows few arrows: none on the closed bars of the list', async () => {
  const app = await readFile(new URL('../site/app.js', import.meta.url), 'utf8');
  const summary = app.slice(app.indexOf('function renderStation('), app.indexOf('// The change is worked out from INA'));
  assert.ok(!/sourceLinked|origin\(/.test(summary));
});
