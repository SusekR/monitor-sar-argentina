import test from 'node:test';
import assert from 'node:assert/strict';
import { PREFECTURA_ONLY, addPrefecturaOnly, compareLevels, lastRead, prefecturaId, readPrefectura, readTime } from '../job/prefectura.js';
import { modelFit } from '../job/ina.js';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LAST_COMPARISON } from '../job/last-comparison.js';
import { savedComparison } from '../job/collect.js';
import { joinSources } from '../site/lib/prefectura.js';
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

const joined = (id, ina, prefectura) => {
  const reading = ina.height == null ? null : { height: ina.height, observedAt: ina.at };
  const [alertLevel, evacuationLevel] = ina.levels;
  return joinSources(
    { id, alertLevel, evacuationLevel, reading, change24h: 0.1 },
    { scales: { [id]: { alertLevel: prefectura.levels[0], evacuationLevel: prefectura.levels[1], height: prefectura.height, observedAt: prefectura.at } } },
  );
};
const midnight = '2026-12-25T03:00:00.000Z';
const noon = '2026-12-25T15:00:00.000Z';

test('the newest height of the two is shown, with its source', () => {
  const concordia = joined(79, { height: 10.9, at: midnight, levels: [11, 12.5] }, { height: 11.34, at: noon, levels: [11, 12.5] });
  assert.deepEqual([concordia.status, concordia.reading.source, concordia.differs], ['alert', 'Prefectura', false]);
  const libertad = joined(10, { height: 31.6, at: midnight, levels: [29, 31] }, { height: 29.9, at: noon, levels: [29, 31] });
  assert.equal(libertad.status, 'alert');
  const newer = joined(52, { height: 0.99, at: noon, levels: [3, 3.5] }, { height: 1.2, at: midnight, levels: [3, 3.5] });
  assert.deepEqual([newer.reading.height, newer.reading.source], [0.99, 'INA']);
});

test('a checked sensor gives the height and the status when it is the newest', () => {
  const morning = '2026-12-25T10:00:00.000Z';
  const levels = { alertLevel: 4, evacuationLevel: 4.5 };
  const villa = (sensorAt, scales = { 35: { ...levels, height: 4.45, observedAt: morning } }) =>
    joinSources({ id: 35, ...levels, reading: { height: 4.35, observedAt: midnight }, change24h: 0.1, sensor: sensorAt && { height: 4.56, observedAt: sensorAt, gap: 0.06 } }, { scales });
  const newest = villa(noon);
  assert.deepEqual([newest.status, newest.reading, newest.fromSensor], ['evacuation', { height: 4.56, observedAt: noon, source: 'INA' }, true]);
  assert.deepEqual([newest.scaleReading.height, newest.prefectura.reading.height, newest.levelsFrom, newest.differs], [4.45, 4.45, 'Prefectura', false]);
  for (const sensorAt of [morning, midnight, null]) {
    const scale = villa(sensorAt);
    assert.deepEqual([scale.status, scale.reading.source, scale.fromSensor], ['alert', 'Prefectura', false]);
  }
  assert.deepEqual([villa(noon, {}).status, villa(noon, {}).fromSensor, villa(noon, {}).scaleReading.height], ['evacuation', true, 4.35]);
  assert.equal(villa('2026-12-28T15:00:00.000Z').change24h, null);
});

test('Prefectura gives the levels; where INA gives a worse status, that one is shown', () => {
  const victoria = joined(32, { height: 5.18, at: midnight, levels: [4.6, 5.9] }, { height: 5.18, at: noon, levels: [4.6, 4.9] });
  assert.deepEqual([victoria.status, victoria.levelsFrom, victoria.evacuationLevel, victoria.differs], ['evacuation', 'Prefectura', 4.9, true]);
  const empedrado = joined(21, { height: 6.75, at: midnight, levels: [6.5, 6.7] }, { height: 6.74, at: noon, levels: [6.5, 7] });
  assert.deepEqual([empedrado.status, empedrado.levelsFrom, empedrado.evacuationLevel, empedrado.differs], ['evacuation', 'INA', 6.7, true]);
});

test('Zárate always goes by the levels of Prefectura', () => {
  const zarate = joined(40, { height: 2.1, at: noon, levels: [2, 2.2] }, { height: 2.05, at: midnight, levels: [2.2, 2.45] });
  assert.deepEqual([zarate.status, zarate.alertLevel, zarate.evacuationLevel], ['normal', 2.2, 2.45]);
  assert.deepEqual([zarate.ina.status, zarate.differs], ['alert', true]);
});

test('a height INA gives from another zero is left out, with its changes', () => {
  const federacion = joined(76, { height: 32.56, at: noon, levels: [3.9, 4.2] }, { height: 1.67, at: midnight, levels: [3.9, 4.2] });
  assert.deepEqual([federacion.status, federacion.reading.height, federacion.otherScale, federacion.change24h], ['normal', 1.67, true, null]);
});

test('without Prefectura, or where it has no levels, INA is used', () => {
  const alone = joinSources({ id: 60, alertLevel: 5, evacuationLevel: 6, reading: { height: 5.5, observedAt: noon } }, { scales: {} });
  assert.deepEqual([alone.status, alone.levelsFrom, alone.prefectura, alone.differs], ['alert', 'INA', null, false]);
  const bare = joined(1, { height: 5.5, at: midnight, levels: [5, 6] }, { height: 5.6, at: noon, levels: [null, null] });
  assert.deepEqual([bare.status, bare.levelsFrom, bare.differs], ['alert', 'INA', false]);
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
  assert.deepEqual(list.map((d) => [d.name, d.differs]), [['Zárate', false], ['Victoria', true]]);
});

test('the sources section stands without the optional parts, and with the kept comparison', () => {
  const html = renderSources({ stations: [zarate], focus: [], comparison: LAST_COMPARISON, collectedAt: comparison.readAt });
  assert.ok(html.includes('No se pudo leer'));
  assert.ok(!/undefined|NaN/.test(html));
});

// Prefectura's table as read on the evening of 1 January 2027, and INA's daily Reading behind it.
const evening = { readAt: '2027-01-01T23:36:12.000Z', compared: 1, differing: {}, scales: {
  31: { alertLevel: 5.3, evacuationLevel: 5.5, height: 6.03, observedAt: '2027-01-01T21:00:00.000Z' },
} };
const diamante = (height, observedAt) => ({ id: 31, name: 'Diamante', alertLevel: 5.3, evacuationLevel: 5.5, reading: { height, observedAt } });

test('without Prefectura, the newest saved table is kept as it was read', () => {
  assert.deepEqual(lastRead(LAST_COMPARISON, evening), { ...evening, kept: true });
  assert.deepEqual(lastRead(evening, LAST_COMPARISON), { ...evening, kept: true });
  assert.equal(lastRead(LAST_COMPARISON, undefined, { readAt: '2027-01-02T00:00:00Z', scales: {} }).readAt, LAST_COMPARISON.readAt);
  assert.equal(lastRead(undefined, null), null);
});

test('the saved table comes from the Snapshot online, or from an earlier run when it is newer', async (t) => {
  const online = (comparison) => `data:application/json,${encodeURIComponent(JSON.stringify({ comparison }))}`;
  const dir = await mkdtemp(join(tmpdir(), 'snapshot-'));
  t.after(() => rm(dir, { recursive: true }));
  const recovered = join(dir, 'snapshot.json');
  await writeFile(recovered, JSON.stringify({ comparison: evening }));
  assert.deepEqual(await savedComparison({ published: online(evening), recovered: undefined }), { ...evening, kept: true });
  assert.deepEqual(await savedComparison({ published: online(LAST_COMPARISON), recovered }), { ...evening, kept: true });
});

test('a saved height of Prefectura keeps its hour, and gives way to a newer one of INA', () => {
  const kept = lastRead(evening);
  const behind = joinSources(diamante(5.94, '2026-12-31T03:00:00.000Z'), kept);
  assert.deepEqual(behind.reading, { height: 6.03, observedAt: '2027-01-01T21:00:00.000Z', source: 'Prefectura' });
  const ahead = joinSources(diamante(6.1, '2027-01-02T03:00:00.000Z'), kept);
  assert.deepEqual(ahead.reading, { height: 6.1, observedAt: '2027-01-02T03:00:00.000Z', source: 'INA' });
});

test('the page knows since when Prefectura cannot be read, and only then', () => {
  const ina = diamante(5.94, '2026-12-31T03:00:00.000Z');
  assert.equal(joinSources(ina, lastRead(evening)).prefectura.unreadSince, evening.readAt);
  assert.equal(joinSources(ina, evening).prefectura.unreadSince, null);
});

// San Javier (Santa Fe), Las Palmas, Yeruá and La Calera as Prefectura had them on 2 January 2027.
const ports = readPrefectura(`<table>${row(195, '8.71', '6.00', '6.50')}${row(525, '8.86', '6.50', '7.00')}${row(702, '11.26', '11.00', '12.50')}${row(705, '9.48', '9.00', '11.00')}${row(540, '4.39', '8.00', '10.00')}</table>`);
const onUruguay = { id: 65, name: 'San Javier', id_externo: '540', nivel_alerta: 8, nivel_evacuacion: 10 };

test('ports INA does not list come from Prefectura alone, apart from others of the same name', () => {
  const comparison = compareLevels([onUruguay], ports, 'x');
  assert.equal(comparison.compared, 1);
  assert.deepEqual(comparison.differing, {});
  const stations = addPrefecturaOnly([{ ...onUruguay, alertLevel: 8, evacuationLevel: 10, reading: null }], [onUruguay]);
  const [uruguay, santaFe, palmas, yerua, calera] = stations.map((station) => joinSources(station, comparison));
  assert.deepEqual([uruguay.status, uruguay.reading.height], ['normal', 4.39]);
  assert.deepEqual([santaFe.name, santaFe.status, santaFe.reading.height, santaFe.reading.source], ['San Javier (Santa Fe)', 'evacuation', 8.71, 'Prefectura']);
  assert.deepEqual([palmas.name, palmas.status, palmas.levelsFrom, palmas.alertLevel, palmas.evacuationLevel], ['Las Palmas', 'evacuation', 'Prefectura', 6.5, 7]);
  assert.deepEqual([yerua, calera].map(({ name, status, reading }) => [name, status, reading.height]), [['Yeruá', 'alert', 11.26], ['La Calera', 'alert', 9.48]]);
  for (const port of [santaFe, palmas, yerua, calera]) {
    assert.deepEqual([port.differs, port.sameLevels, port.change24h, port.change7d, port.peak24h, port.sensor], [false, true, null, null, null, null]);
    assert.ok(port.position);
  }
});

test('those ports keep the last table too, and have no data without one', () => {
  const [santaFe] = addPrefecturaOnly([], []);
  const kept = joinSources(santaFe, lastRead(compareLevels([onUruguay], ports, '2027-01-02T12:00:00Z')));
  assert.deepEqual([kept.reading.height, kept.prefectura.unreadSince], [8.71, '2027-01-02T12:00:00Z']);
  const none = joinSources(santaFe, LAST_COMPARISON);
  assert.deepEqual([none.status, none.reading, none.levelsFrom], ['no-data', null, 'Prefectura']);
});

test('a port INA comes to list is not shown twice', () => {
  assert.equal(addPrefecturaOnly([], [{ id: 900, id_externo: '195' }]).length, PREFECTURA_ONLY.length - 1);
  assert.equal(addPrefecturaOnly([{ id: 1758 }], []).length, PREFECTURA_ONLY.length);
});

test('the sources section says which ports come only from Prefectura', () => {
  const comparison = compareLevels([onUruguay], ports, '2027-01-02T12:00:00Z');
  const zarate = { id: 40, name: 'Zárate', alertLevel: 2, evacuationLevel: 2.2, reading: null };
  const html = renderSources({ stations: addPrefecturaOnly([zarate], []), focus: [], comparison, collectedAt: '2027-01-02T12:00:00Z' });
  assert.match(html, /Solo de Prefectura:<\/b> San Javier \(Santa Fe\), Las Palmas, Yeruá y La Calera\./);
  assert.ok(!/undefined|NaN/.test(html));
});
