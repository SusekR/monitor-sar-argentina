// Turns INA's open responses into Stations for the Snapshot.
//
// estaciones:    /a5/obs/puntual/estaciones?tabla=alturas_prefe&has_obs=true
// series:        /a5/obs/puntual/series?tabla=alturas_prefe&var_id=2&proc_id=1
// observaciones: /a5/obs/puntual/observaciones?tipo=puntual&series_id=…&timestart=…&timeend=…

// INA_BASE can be pointed elsewhere to rehearse INA being unreachable.
export const INA_BASE = process.env.INA_BASE ?? 'https://alerta.ina.gob.ar/a5/obs/puntual';

export const inaUrls = {
  estaciones: () => `${INA_BASE}/estaciones?tabla=alturas_prefe&has_obs=true`,
  series: () => `${INA_BASE}/series?tabla=alturas_prefe&var_id=2&proc_id=1`,
  observaciones: (seriesIds, timestart, timeend) =>
    `${INA_BASE}/observaciones?tipo=puntual&series_id=${seriesIds.join(',')}` +
    `&timestart=${timestart.toISOString()}&timeend=${timeend.toISOString()}`,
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

const HOUR = 60 * 60 * 1000;
export const HISTORY_DAYS = 7;

// Readings are kept to the millimetre, at most one per hour (the last one of
// each hour), for the last HISTORY_DAYS days before `now`.
function history(readings, now) {
  const since = now - HISTORY_DAYS * 24 * HOUR;
  const lastOfHour = new Map();
  for (const reading of readings) {
    const at = Date.parse(reading.observedAt);
    if (at < since) continue;
    const hour = Math.floor(at / HOUR);
    const kept = lastOfHour.get(hour);
    if (!kept || reading.observedAt > kept.observedAt) lastOfHour.set(hour, reading);
  }
  return [...lastOfHour.values()]
    .sort((a, b) => (a.observedAt < b.observedAt ? -1 : 1))
    .map((r) => [r.observedAt, Math.round(r.height * 1000) / 1000]);
}

export function buildStations({ estaciones, series, observaciones, now = Date.now() }) {
  const stationOfSeries = seriesIndex(series);
  const latest = new Map();
  const all = new Map();
  for (const obs of observaciones) {
    const stationId = stationOfSeries.get(obs.series_id);
    const height = numberOrNull(obs.valor);
    if (stationId === undefined || height === null) continue;
    const observedAt = new Date(obs.timestart).toISOString();
    const reading = { height, observedAt };
    if (!all.has(stationId)) all.set(stationId, []);
    all.get(stationId).push(reading);
    const current = latest.get(stationId);
    if (!current || observedAt > current.observedAt) latest.set(stationId, reading);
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
    readings: history(all.get(e.id) ?? [], now),
  }));
}
