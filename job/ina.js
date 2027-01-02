// Turns INA's open responses into Stations for the Snapshot.
//
// estaciones:    /a5/obs/puntual/estaciones?tabla=alturas_prefe&has_obs=true
// series:        /a5/obs/puntual/series?tabla=alturas_prefe&var_id=2&proc_id=1
// observaciones: /a5/obs/puntual/observaciones?tipo=puntual&series_id=…&timestart=…&timeend=…
// forecast:      /a5/sim/calibrados/<model>/corridas/last?series_id=…&includeProno=true

export const INA_BASE = 'https://alerta.ina.gob.ar/a5/obs/puntual';
export const INA_SIM = 'https://alerta.ina.gob.ar/a5/sim';

export const inaUrls = {
  estaciones: () => `${INA_BASE}/estaciones?tabla=alturas_prefe&has_obs=true`,
  series: () => `${INA_BASE}/series?tabla=alturas_prefe&var_id=2&proc_id=1`,
  observaciones: (seriesIds, timestart, timeend) =>
    `${INA_BASE}/observaciones?tipo=puntual&series_id=${seriesIds.join(',')}` +
    `&timestart=${timestart.toISOString()}&timeend=${timeend.toISOString()}`,
  forecast: (modelId, seriesId) =>
    `${INA_SIM}/calibrados/${modelId}/corridas/last?series_id=${seriesId}&includeProno=true`,
};

const numberOrNull = (value) =>
  value === null || value === undefined || value === '' || !Number.isFinite(Number(value))
    ? null
    : Number(value);

// Series id → Station id, for the direct-measurement height series.
export function seriesIndex(series) {
  const index = new Map();
  for (const row of series.rows ?? series) index.set(row.id, row.estacion.id);
  return index;
}

// Observations dated after `now` are mistakes at the source: they would win as the latest.
export const notAhead = (observaciones, now) => observaciones.filter((obs) => Date.parse(obs.timestart) <= now);

// Stops the job when a source answers with little or nothing, so that the last good
// Snapshot stays online instead of a page without data.
export function checkComplete(stations, required) {
  const read = stations.filter((station) => station.reading).length;
  if (stations.length < 60 || read < 40) throw new Error(`INA respondió incompleto: ${stations.length} estaciones, ${read} con lectura`);
  for (const id of required) if (!stations.some((station) => station.id === id)) throw new Error(`INA no devolvió la estación ${id}`);
}

export function buildStations({ estaciones, series, observaciones }) {
  const stationOfSeries = seriesIndex(series);
  const latest = new Map();
  for (const obs of observaciones) {
    const stationId = stationOfSeries.get(obs.series_id);
    const height = numberOrNull(obs.valor);
    if (stationId === undefined || height === null) continue;
    const observedAt = new Date(obs.timestart).toISOString();
    const current = latest.get(stationId);
    if (!current || observedAt > current.observedAt) latest.set(stationId, { height, observedAt });
  }

  return estaciones.map((e) => ({
    id: e.id,
    name: e.nombre,
    river: e.rio ?? null,
    province: e.provincia ?? null,
    position: e.geom?.coordinates
      ? { lat: e.geom.coordinates[1], lon: e.geom.coordinates[0] }
      : null,
    alertLevel: numberOrNull(e.nivel_alerta),
    evacuationLevel: numberOrNull(e.nivel_evacuacion),
    reading: latest.get(e.id) ?? null,
  }));
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// Station id → its valid observations, oldest first.
function observationsByStation(series, observaciones) {
  const stationOfSeries = seriesIndex(series);
  const byStation = new Map();
  for (const obs of observaciones) {
    const stationId = stationOfSeries.get(obs.series_id);
    const height = numberOrNull(obs.valor);
    if (stationId === undefined || height === null) continue;
    if (!byStation.has(stationId)) byStation.set(stationId, []);
    byStation.get(stationId).push({ height, at: Date.parse(obs.timestart) });
  }
  for (const list of byStation.values()) list.sort((a, b) => a.at - b.at);
  return byStation;
}

// How much a Station's latest Reading moved against the one nearest to `ago`
// earlier. Null when no Reading falls within a quarter of a day of that moment,
// so a gap in the data is never passed off as a Trend.
export function changeOver(observations, ago) {
  const last = observations?.at(-1);
  if (!last) return null;
  const target = last.at - ago;
  let nearest = null;
  for (const o of observations) {
    if (!nearest || Math.abs(o.at - target) < Math.abs(nearest.at - target)) nearest = o;
  }
  if (Math.abs(nearest.at - target) > DAY / 4) return null;
  return Math.round((last.height - nearest.height) * 100) / 100;
}

// Where a sensor reports through the day, the tide moves the river more than any
// flood does, so two Readings a day apart say nothing. Its Trend compares the
// highest Reading of the last 24 hours with that of the 24 hours before.
const HOURS_A_DAY = 20;

export function peakOver(observations) {
  const last = observations?.at(-1);
  if (!last) return null;
  const between = (from, to) => observations.filter((o) => o.at > last.at - to && o.at <= last.at - from);
  const today = between(0, DAY);
  const before = between(DAY, 2 * DAY);
  // Counted in hours covered, since some sensors report every few minutes.
  const hours = (list) => new Set(list.map((o) => Math.floor(o.at / HOUR))).size;
  if (hours(today) < HOURS_A_DAY || hours(before) < HOURS_A_DAY) return null;
  const high = (list) => list.reduce((a, b) => (b.height > a.height ? b : a));
  const [peak, earlier] = [high(today), high(before)];
  const iso = (o) => new Date(o.at).toISOString();
  return { height: round(peak.height), at: iso(peak), change: round(peak.height - earlier.height), beforeAt: iso(earlier) };
}

const round = (metres) => Math.round(metres * 100) / 100;

// What moved at a Station: its 24-hour peak where there is one, otherwise the
// change between daily Readings. A sensor with gaps has neither: two loose moments
// would show the tide.
const movement = (observations) => {
  const peak24h = peakOver(observations);
  const last = observations?.at(-1);
  const daily = last && observations.filter((o) => o.at > last.at - DAY).length <= 6;
  return {
    peak24h,
    change24h: daily ? changeOver(observations, DAY) : null,
    change7d: daily ? changeOver(observations, 7 * DAY) : null,
  };
};

export function addChanges(stations, { series, observaciones }) {
  const byStation = observationsByStation(series, observaciones);
  return stations.map((station) => ({ ...station, ...movement(byStation.get(station.id)) }));
}

// Each Station's heights of the last days, for its chart in the list, as [seconds, height]:
// one an hour at most, since some report every few minutes. The latest is always kept. The chart
// draws seven days; the page needs the two before them to tell how much a day-old height moved in a week.
const KEEP = 9 * DAY;

export function addHistory(stations, { series, observaciones }, now) {
  const byStation = observationsByStation(series, observaciones);
  return stations.map((station) => {
    const hours = new Map();
    for (const { at, height } of byStation.get(station.id) ?? []) {
      if (at >= now - KEEP) hours.set(Math.floor(at / HOUR), [at / 1000, round(height)]);
    }
    return { ...station, history: [...hours.values()] };
  });
}

// One series' valid observations, oldest first: [{ at, height }].
export function readSensor(observaciones) {
  return observaciones
    .map((obs) => ({ at: Date.parse(obs.timestart), height: numberOrNull(obs.valor) }))
    .filter((o) => o.height !== null)
    .sort((a, b) => a.at - b.at);
}

// Gives a Station the Readings of a sensor beside it, when they are newer.
export function withSensor(station, observations) {
  const last = observations.at(-1);
  if (!last || (station.reading && last.at <= Date.parse(station.reading.observedAt))) return station;
  return {
    ...station,
    fromSensor: true,
    reading: { height: last.height, observedAt: new Date(last.at).toISOString() },
    ...movement(observations),
  };
}

// A sensor beside a scale is told only while it agrees with it: at the same hour, on the last
// five days both have, never more than 0.15 m apart. `gap` is the widest of those differences.
const AGREES = 0.15;

export function checkSensor(scale = [], sensor = []) {
  const last = sensor.at(-1);
  const daily = scale.at(-1);
  if (!last || !daily || last.at <= daily.at) return null;
  const heights = new Map(sensor.map((o) => [o.at, o.height]));
  const gaps = scale.filter((o) => heights.has(o.at)).slice(-5).map((o) => Math.abs(heights.get(o.at) - o.height));
  if (gaps.length < 4) return null;
  const gap = round(Math.max(...gaps));
  // A river this wide does not move a metre in a day; a sensor that fails does.
  if (gap > AGREES || Math.abs(last.height - daily.height) > 1) return null;
  return { height: round(last.height), observedAt: new Date(last.at).toISOString(), gap };
}

// Adds to each Station its checked sensor, or null. `sensors`: Station id → series id.
export function addSensors(stations, sensors, { series, observaciones }, readings) {
  const scales = observationsByStation(series, observaciones);
  return stations.map((station) => {
    const own = readings.filter((obs) => obs.series_id === sensors[station.id]);
    return { ...station, sensor: own.length ? checkSensor(scales.get(station.id), readSensor(own)) : null };
  });
}

const LOW = ['inferior', 'error_band_01'];
const MIDDLE = ['medio', 'main'];
const HIGH = ['superior', 'error_band_99'];

// INA's River forecast from `now` on: { madeAt, expectedNow, past, points: [{ at, low, middle, high }] }.
// expectedNow is what the same run gives for the hour of the latest Reading, and `past` its
// middle curve over the seven days the chart shows, as [seconds, height].
const PAST = 7 * DAY;

export function buildForecast(run, now, readingAt = null) {
  let expectedNow = null;
  const points = new Map();
  const past = [];
  for (const p of run?.series?.[0]?.pronosticos ?? []) {
    const at = Date.parse(p.timestart);
    const height = numberOrNull(p.valor);
    if (at < now && at >= now - PAST && height !== null && MIDDLE.includes(p.qualifier)) past.push([at / 1000, round(height)]);
    if (at === readingAt && MIDDLE.includes(p.qualifier)) expectedNow = height;
    if (at < now || height === null) continue;
    const point = points.get(at) ?? { at: new Date(at).toISOString(), low: null, middle: null, high: null };
    if (LOW.includes(p.qualifier)) point.low = height;
    if (MIDDLE.includes(p.qualifier)) point.middle = height;
    if (HIGH.includes(p.qualifier)) point.high = height;
    points.set(at, point);
  }
  const list = [...points.values()].filter((p) => p.middle !== null).sort((a, b) => (a.at < b.at ? -1 : 1));
  past.sort((a, b) => a[0] - b[0]);
  return list.length ? { madeAt: run.forecast_date, expectedNow, past, points: list } : null;
}

// How far, on average, the run's own past curve was from the sensor over the hours
// both have, and over the last 24 of them: { hours, mean, lastDay }. It says how well the model follows this stretch, not
// how good its forecasts are, since INA adjusts the past to what was measured.
export function modelFit(run, observations) {
  const modelled = new Map();
  for (const p of run?.series?.[0]?.pronosticos ?? []) {
    if (MIDDLE.includes(p.qualifier)) modelled.set(Date.parse(p.timestart), numberOrNull(p.valor));
  }
  const gaps = observations
    .filter((o) => Number.isFinite(modelled.get(o.at)))
    .map((o) => Math.abs(modelled.get(o.at) - o.height));
  if (gaps.length < 24) return null;
  const mean = (list) => round(list.reduce((sum, gap) => sum + gap, 0) / list.length);
  return { hours: gaps.length, mean: mean(gaps), lastDay: mean(gaps.slice(-24)) };
}
