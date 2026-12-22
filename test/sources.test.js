import test from 'node:test';
import assert from 'node:assert/strict';
import { compareLevels, prefecturaId, readPrefectura, readTime } from '../job/prefectura.js';
import { modelFit } from '../job/ina.js';
import { LAST_COMPARISON } from '../job/last-comparison.js';
import { atPrefectura } from '../site/lib/prefectura.js';
import { differences, renderSources } from '../site/sources.js';

// One row as Prefectura writes it, 21 December 2026.
const row = (id, height, alert, evacuation) => `<tr class="" >
  <th data-label="Puerto:">X</th><td data-label="Ultimo Registro:" class="warning">${height}</td>
  <td data-label="Fecha Hora:"><b>21/DEC/26 - 1200</b></td>
  <td data-label="Alerta:">${alert}</td><td data-label="Evacuación:">${evacuation}</td>
  <td><a href="/alturas/?page=historico&tiempo=7&id=${id}"></a></td></tr>`;
const scales = readPrefectura(`<table>${row(340, '0.73', '2.20', '2.45')}${row(1, '3', '-', '-')}</table>`);

test('Prefectura rows are read by id, with dashes as missing levels', () => {
  assert.deepEqual(scales.get('340'), {
    alertLevel: 2.2, evacuationLevel: 2.45, height: 0.73, observedAt: '2026-12-21T15:00:00.000Z',
  });
  assert.equal(scales.get('1').alertLevel, null);
  assert.equal(readTime('ayer'), null);
  assert.throws(() => readPrefectura('<html>mantenimiento</html>'));
});

test('only the Stations whose levels differ are kept', () => {
  const estaciones = [
    { id: 40, id_externo: '340', nivel_alerta: 2, nivel_evacuacion: 2.2 },
    { id: 2, id_externo: '1', nivel_alerta: null, nivel_evacuacion: null },
    { id: 3, id_externo: '999', nivel_alerta: 1, nivel_evacuacion: 2 },
  ];
  const { compared, differing } = compareLevels(estaciones, scales, 'x');
  assert.equal(compared, 2);
  assert.deepEqual(differing, { 40: { alertLevel: 2.2, evacuationLevel: 2.45 } });
});

test('a Station whose id INA leaves out is matched by hand', () => {
  assert.equal(prefecturaId({ id: 59, id_externo: null }), '530');
  assert.equal(prefecturaId({ id: 40, id_externo: '340' }), '340');
});

test('Prefectura gives its own status with its own height, unless that is old', () => {
  const now = Date.parse('2026-12-22T01:00:00Z');
  const goya = { id: 23, alertLevel: 5.2, evacuationLevel: 5.7, reading: { height: 5.68, observedAt: '2026-12-21T03:00:00Z' } };
  const scale = (observedAt) => ({ scales: { 23: { alertLevel: 5.2, evacuationLevel: 5.7, height: 5.73, observedAt } } });
  const today = atPrefectura(goya, scale('2026-12-22T00:00:00Z'), now);
  assert.deepEqual([today.status, today.sameLevels, today.differs], ['evacuation', true, true]);
  const old = atPrefectura(goya, scale('2026-12-18T00:00:00Z'), now);
  assert.deepEqual([old.status, old.reading, old.differs], ['alert', null, false]);
  const newer = { ...goya, reading: { height: 5.6, observedAt: '2026-12-22T00:30:00Z' } };
  assert.equal(atPrefectura(newer, scale('2026-12-22T00:00:00Z'), now).status, 'alert');
  assert.equal(atPrefectura({ ...goya, id: 1 }, scale('2026-12-22T00:00:00Z'), now), null);
});

test('the fit is the mean gap between the model and the sensor', () => {
  const hours = Array.from({ length: 30 }, (_, i) => Date.parse('2026-12-20T00:00:00Z') + i * 3600000);
  const run = { series: [{ pronosticos: hours.map((at) => ({ timestart: new Date(at).toISOString(), qualifier: 'main', valor: 1.2 })) }] };
  assert.deepEqual(modelFit(run, hours.map((at) => ({ at, height: 1 }))), { hours: 30, mean: 0.2, lastDay: 0.2 });
  assert.equal(modelFit(run, []), null);
});

const zarate = { id: 40, name: 'Zárate', alertLevel: 2, evacuationLevel: 2.2, reading: { height: 0.7 } };
const victoria = { id: 31, name: 'Victoria', alertLevel: 4.6, evacuationLevel: 5.9, reading: { height: 5.1 } };
const comparison = { readAt: '2026-12-22T00:00:00Z', compared: 75, differing: {
  40: { alertLevel: 2.2, evacuationLevel: 2.45 }, 31: { alertLevel: 4.6, evacuationLevel: 4.9 },
} };

test('differences put Zárate first and tell when the status would change', () => {
  const list = differences({ stations: [victoria, zarate], comparison });
  assert.deepEqual(list.map((d) => [d.station.name, d.changes]), [['Zárate', false], ['Victoria', true]]);
});

test('the sources section stands without the optional parts, and with the kept comparison', () => {
  const html = renderSources({ stations: [zarate], focus: [], comparison: LAST_COMPARISON, collectedAt: comparison.readAt });
  assert.ok(html.includes('No se pudo leer'));
  assert.ok(!/undefined|NaN/.test(html));
});
