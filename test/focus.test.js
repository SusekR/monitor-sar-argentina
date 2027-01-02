import test from 'node:test';
import assert from 'node:assert/strict';
import { addChanges, addHistory, buildForecast, changeOver, checkComplete, checkSensor, notAhead, peakOver, readSensor, withSensor } from '../job/ina.js';
import { MODELS, buildRain } from '../job/rain.js';
import { changeText, forecastDays, peakAhead, plainLength, weekChange, weekSentence } from '../site/lib/trend.js';
import { OUTLOOK, outlookAt } from '../site/lib/outlook.js';
import { chart, chartHour } from '../site/lib/chart.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const now = Date.parse('2026-12-21T12:00:00Z');
const at = (iso) => Date.parse(iso);

const series = { rows: [{ id: 7, estacion: { id: 40 }, pronosticos: null }, { id: 8, estacion: { id: 41 }, pronosticos: [
  { cal_id: 1, public: true, forecast_date: '2026-12-01T00:00:00' },
  { cal_id: 2, public: true, forecast_date: '2026-12-20T00:00:00' },
  { cal_id: 3, public: false, forecast_date: '2026-12-21T00:00:00' },
] }] };
const obs = (series_id, timestart, valor) => ({ series_id, timestart, valor });

test('a change compares with the Reading nearest to that moment', () => {
  const list = [
    { at: at('2026-12-20T03:00:00Z'), height: 1.23 },
    { at: at('2026-12-21T03:00:00Z'), height: 0.61 },
  ];
  assert.equal(changeOver(list, DAY), -0.62);
  assert.equal(changeOver(list, 7 * DAY), null);
  assert.equal(changeOver(undefined, DAY), null);
});

test('every Station gets both changes, null when it has no Readings', () => {
  const observaciones = [obs(7, '2026-12-14T03:00:00Z', 1), obs(7, '2026-12-21T03:00:00Z', 1.5)];
  const [zarate, other] = addChanges([{ id: 40 }, { id: 99 }], { series, observaciones });
  assert.deepEqual([zarate.change24h, zarate.change7d], [null, 0.5]);
  assert.deepEqual([other.change24h, other.change7d], [null, null]);
});

test('the history of a Station has one height an hour, the latest of each, and no old ones', () => {
  const observaciones = [
    obs(7, '2026-12-01T03:00:00Z', 9), obs(7, '2026-12-20T03:00:00Z', 1), obs(7, '2026-12-21T03:00:00Z', 1.5), obs(7, '2026-12-21T03:45:00Z', 1.606),
  ];
  const [zarate, other] = addHistory([{ id: 40 }, { id: 99 }], { series, observaciones }, now);
  assert.deepEqual(zarate.history, [[at('2026-12-20T03:00:00Z') / 1000, 1], [at('2026-12-21T03:45:00Z') / 1000, 1.61]]);
  assert.deepEqual(other.history, []);
});

test('a Station chart is fitted to its heights and levels, and marks each Reading', () => {
  const history = ['2026-12-19', '2026-12-20', '2026-12-21'].map((day, i) => [at(day) / 1000, 33 + i / 10]);
  const svg = chart({ history, alertLevel: 35.8, evacuationLevel: 36.3, fitted: true }, now, 360);
  assert.ok(!svg.includes('NaN') && !svg.includes('chart-water') && !svg.includes('>0 m<'));
  assert.equal(svg.match(/chart-point/g).length, 3);
});

// A tide of 0.5 m around a base, one Reading an hour, ending at `now`.
const tide = (base) =>
  Array.from({ length: 49 }, (_, i) => now - (48 - i) * HOUR).map((t) => ({
    at: t,
    height: base(t) + 0.5 * Math.cos((2 * Math.PI * (t - now)) / (12.4 * HOUR)),
  }));

test('the tide alone is not a rise: hourly Readings compare 24-hour peaks', () => {
  assert.ok(Math.abs(peakOver(tide(() => 1)).change) <= 0.02);
  const rise = peakOver(tide((t) => (t > now - DAY ? 1.4 : 1)));
  assert.ok(rise.change > 0.35);
  assert.equal(rise.at, new Date(now).toISOString());
  assert.ok(Date.parse(rise.beforeAt) <= now - DAY);
  assert.equal(peakOver([{ at: now - DAY, height: 1 }, { at: now, height: 2 }]), null);
});

test('a burst of Readings in a few hours is not a day', () => {
  const burst = (end) => Array.from({ length: 12 }, (_, i) => ({ at: end - i * HOUR / 4, height: 1 })).reverse();
  assert.equal(peakOver([...burst(now - DAY), ...burst(now)]), null);
});

test('a sensor with gaps shows no change, rather than the tide', () => {
  const gappy = tide(() => 1).filter((_, i) => i < 10 || i > 38);
  const updated = withSensor({ id: 40, reading: null }, gappy);
  assert.deepEqual([updated.fromSensor, updated.peak24h, updated.change24h], [true, null, null]);
});

test('Readings dated ahead are left out, and a nearly empty answer stops the job', () => {
  assert.equal(notAhead([obs(7, '2027-01-01T00:00:00Z', 9), obs(7, '2026-12-21T03:00:00Z', 1)], now).length, 1);
  const all = Array.from({ length: 80 }, (_, id) => ({ id, reading: { height: 1 } }));
  checkComplete(all, [40]);
  assert.throws(() => checkComplete(all, [99]));
  assert.throws(() => checkComplete(all.map((s) => ({ ...s, reading: null })), [40]));
  assert.throws(() => checkComplete([], [40]));
});

test('a sensor is told only while it agrees with the scale', () => {
  const midnight = at('2026-12-21T03:00:00Z');
  const scale = Array.from({ length: 6 }, (_, i) => ({ at: midnight - (5 - i) * DAY, height: 5 + i / 100 }));
  const beside = (off) => [...scale.map((o) => ({ at: o.at, height: o.height + off })), { at: now, height: 5.1 + off }];
  assert.deepEqual(checkSensor(scale, beside(0.02)), { height: 5.12, observedAt: '2026-12-21T12:00:00.000Z', gap: 0.02 });
  assert.equal(checkSensor(scale, beside(0.3)), null);
  assert.equal(checkSensor(scale, beside(0).slice(0, -1)), null);
  assert.equal(checkSensor(scale, [...beside(0).slice(0, -1), { at: now, height: -2 }]), null);
  assert.equal(checkSensor(scale.slice(-2), beside(0)), null);
  assert.equal(checkSensor(undefined, beside(0)), null);
});

test('a newer sensor replaces the daily Reading, an older or empty one does not', () => {
  const station = { id: 40, reading: { height: 0.61, observedAt: '2026-12-21T03:00:00.000Z' }, change24h: -0.62 };
  const updated = withSensor(station, tide(() => 1));
  assert.equal(updated.reading.observedAt, '2026-12-21T12:00:00.000Z');
  assert.equal(updated.change24h, null);
  assert.equal(withSensor(station, []), station);
  assert.equal(withSensor(station, [{ at: at('2026-12-20T03:00:00Z'), height: 9 }]), station);
  assert.equal(readSensor([{ timestart: 'x', valor: null }]).length, 0);
});

test('a River forecast keeps only what is ahead, in either of INA vocabularies', () => {
  const p = (timestart, qualifier, valor) => ({ timestart, qualifier, valor });
  const run = { forecast_date: 'x', series: [{ pronosticos: [
    p('2026-12-21T11:00:00Z', 'main', 9),
    p('2026-12-21T13:00:00Z', 'error_band_01', 1), p('2026-12-21T13:00:00Z', 'main', 1.2), p('2026-12-21T13:00:00Z', 'error_band_99', 1.4),
    p('2026-12-22T13:00:00Z', 'inferior', 2), p('2026-12-22T13:00:00Z', 'medio', 2.2), p('2026-12-22T13:00:00Z', 'superior', 2.4),
  ] }] };
  const forecast = buildForecast(run, now);
  assert.equal(forecast.points.length, 2);
  assert.equal(forecast.expectedNow, null);
  assert.equal(buildForecast(run, now, at('2026-12-21T11:00:00Z')).expectedNow, 9);
  assert.equal(buildForecast({ series: [] }, now), null);
  assert.deepEqual(forecast.past, [[at('2026-12-21T11:00:00Z') / 1000, 9]]);
});

test('rain keeps the lowest and highest model, and is null when hours are missing', () => {
  const time = Array.from({ length: 50 }, (_, i) => now / 1000 + i * 3600);
  const hourly = { time };
  MODELS.forEach((model, i) => (hourly[`precipitation_${model}`] = time.map(() => i + 1)));
  assert.deepEqual(buildRain({ hourly }, now), {
    mm24: [24, 72],
    mm48: [48, 144],
    mm72: null,
    byModel: { ecmwf_ifs025: [24, 48, null], gfs_seamless: [48, 96, null], icon_seamless: [72, 144, null] },
  });
  assert.equal(buildRain({ hourly: { time } }, now).mm24, null);
});

test('a River forecast gives one maximum per day in Argentina, with INA band at that hour', () => {
  const p = (time, middle) => ({ at: time, low: middle - 0.3, middle, high: middle + 0.5 });
  const points = [p('2026-12-21T13:00:00Z', 1), p('2026-12-21T20:00:00Z', 1.1), p('2026-12-22T02:00:00Z', 1.5), p('2026-12-22T12:00:00Z', 1.4), p('2026-12-23T02:00:00Z', 1.3)];
  assert.deepEqual(forecastDays({ points }, now).map((d) => [d.at, d.middle]), [['2026-12-22T02:00:00Z', 1.5], ['2026-12-22T12:00:00Z', 1.4]]);
  assert.equal(forecastDays({ points }, at('2026-12-22T01:00:00Z')).length, 1);
  // A last day that stops in the morning has no maximum yet.
  assert.equal(forecastDays({ points: [...points, p('2026-12-23T12:00:00Z', 9)] }, now).length, 2);
  assert.deepEqual(forecastDays(null, now), []);
});

test('changes are written in words', () => {
  assert.equal(changeText(-0.62, '24 h'), 'Bajó 0,62 m en 24 h');
  assert.equal(changeText(0, '7 días'), 'Sin cambios en 7 días');
  assert.equal(changeText(null, '24 h'), 'Sin dato de hace 24 h');
});

test('the chart draws with and without levels, and not without history', () => {
  const history = ['2026-12-19', '2026-12-20', '2026-12-21'].map((day, i) => [at(day) / 1000, 1 + i / 10]);
  for (const levels of [{ alertLevel: 2, evacuationLevel: 2.2 }, { alertLevel: null, evacuationLevel: null }]) {
    assert.ok(!chart({ history, ...levels }, now).includes('NaN'));
    assert.equal(chart({ history: [], ...levels }, now), '');
  }
});

test('the chart reads the nearest measured hour', () => {
  const town = { history: [[at('2026-12-20T12:00:00Z') / 1000, 1], [now / 1000, 0.7]], alertLevel: 2, evacuationLevel: 2.2 };
  assert.equal(chartHour(town, now, 400, 400).measured, 0.7);
  assert.equal(chartHour(town, now, 400, 10).measured, 1);
  assert.equal(chartHour({ ...town, history: [] }, now, 400, 10), null);
});

test('the chart adds the model and its range, and reads each at its hour', () => {
  const s = (hours) => (now + hours * HOUR) / 1000;
  const iso = (hours) => new Date(now + hours * HOUR).toISOString();
  const town = {
    history: [[s(-3), 1.02], [s(-2), 0.64], [s(-1), 0.63]],
    forecast: { past: [[s(-2), 1.1]], points: [{ at: iso(1), low: 1, middle: 1.3, high: 2.3 }, { at: iso(30), low: 1, middle: 1.7, high: 2.4 }] },
    alertLevel: 2,
    evacuationLevel: 2.2,
  };
  const svg = chart(town, now, 400);
  for (const part of ['chart-model', 'chart-range', 'Ahora']) assert.ok(svg.includes(part), part);
  assert.ok(!svg.includes('NaN'));
  const both = [...Array(400).keys()].map((x) => chartHour(town, now, 400, x)).find((hour) => hour.measured !== null && hour.model !== null);
  assert.deepEqual([both.measured, both.model], [0.64, 1.1]);
  const last = chartHour(town, now, 400, 400);
  assert.deepEqual([last.measured, last.model, last.low, last.high], [null, 1.7, 1, 2.4]);
  assert.equal(peakAhead(town.forecast, now).middle, 1.3);
  assert.equal(peakAhead(null, now), null);
});

test('the change in a week goes from the newest height of the scale to the same scale seven days before', () => {
  const history = ['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-18'].map((day, i) => [at(`${day}T03:00:00Z`) / 1000, 6 + i / 10]);
  const scaleReading = { height: 6.87, observedAt: '2026-12-21T09:00:00.000Z', source: 'Prefectura' };
  assert.equal(weekChange({ scaleReading, history }, now), 0.77);
  assert.equal(weekChange({ scaleReading, reading: { height: 6.7, observedAt: '2026-12-21T12:00:00.000Z', source: 'INA' }, fromSensor: true, history }, now), 0.77);
  assert.equal(weekChange({ scaleReading, history: history.slice(2) }, now), null);
  assert.equal(weekChange({ scaleReading, history, otherScale: true }, now), null);
  assert.equal(weekChange({ scaleReading, history }, now + 3 * DAY), null);
  assert.equal(weekChange({ scaleReading: null, history }, now), null);
  assert.equal(weekChange({ scaleReading }, now), null);
});

test('the towns upstream are told in one sentence, without those that have no earlier height', () => {
  const say = (...changes) => weekSentence(changes).replace('En la última semana, el Paraná ', '');
  assert.equal(say(0.2, 0.1, 0.3), 'subió en las 3 ciudades de arriba.');
  assert.equal(say(0.2, 0.1, null), 'subió en las 2 ciudades de arriba con dato.');
  assert.equal(say(0.2, -0.1, -0.3), 'subió en 1 y bajó en 2 de las 3 ciudades de arriba.');
  assert.equal(say(0, -0.1, -0.3), 'bajó en 2 de las 3 ciudades de arriba.');
  assert.equal(say(0, 0, 0), 'no cambió en las 3 ciudades de arriba.');
  assert.match(weekSentence([null, null]), /no hay datos/);
  assert.deepEqual([plainLength(-0.2), plainLength(1.2)], ['20 cm', '1,20 m']);
});

test('what INA expects further ahead stays until it is changed, or until a day given for it', () => {
  const outlook = { text: 'x', until: '2027-01-18T00:00:00-03:00' };
  assert.equal(outlookAt(at('2027-01-18T02:59:59Z'), outlook), outlook);
  assert.equal(outlookAt(at('2027-01-18T03:00:00Z'), outlook), null);
  assert.equal(outlookAt(now, null), null);
  assert.ok(outlookAt(at('2027-01-20T12:00:00Z'), { text: 'x', until: null }));
  if (OUTLOOK) {
    assert.ok(OUTLOOK.until === null || Number.isFinite(Date.parse(OUTLOOK.until)));
    assert.ok(OUTLOOK.href.startsWith('https://alerta.ina.gob.ar/'));
  }
});
