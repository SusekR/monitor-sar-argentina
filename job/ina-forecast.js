// Reads INA's River forecasts from its open WFS layer (GeoJSON).
//
// Each feature is one Station's latest forecast, with `fecha_emision` and a
// `timeseries` string of [time, value, estimate] rows. INA's models name the
// estimates in two ways:
//   inferior / medio (or main) / superior
//   main with percentiles (p05, p25, p75, p95 or p01, p99)
// Both become [time, low, middle, high], where low and high are "inferior"
// and "superior" or the outermost percentiles.

export const FORECAST_URL =
  (process.env.INA_GEOSERVER ?? 'https://alerta.ina.gob.ar/geoserver') +
  '/ows?service=WFS&version=2.0.0&request=GetFeature' +
  '&typeNames=a5:last_prono_public_by_var&outputFormat=application/json';

const percentile = (label) => {
  const match = /^p(\d+)$/.exec(label);
  return match ? Number(match[1]) : null;
};

function estimates(rows) {
  const byTime = new Map();
  for (const [time, value, label] of rows) {
    const height = Number(value);
    if (!Number.isFinite(height)) continue;
    const at = new Date(time).toISOString();
    if (!byTime.has(at)) byTime.set(at, {});
    byTime.get(at)[label] = height;
  }
  const points = [];
  for (const [at, set] of byTime) {
    const middle = set.medio ?? set.main;
    const ps = Object.keys(set).map(percentile).filter((p) => p !== null);
    const low = set.inferior ?? (ps.length ? set[`p${String(Math.min(...ps)).padStart(2, '0')}`] : undefined);
    const high = set.superior ?? (ps.length ? set[`p${String(Math.max(...ps)).padStart(2, '0')}`] : undefined);
    if ([low, middle, high].some((v) => v === undefined)) continue;
    points.push([at, low, middle, high]);
  }
  return points.sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

// → { [stationId]: { issuedAt, points: [[time, low, middle, high], …] } }
export function parseForecasts(layer) {
  const forecasts = {};
  for (const feature of layer.features ?? []) {
    const p = feature.properties ?? {};
    if (p.var_id !== 2 || !p.timeseries || !p.fecha_emision) continue;
    const issuedAt = new Date(p.fecha_emision).toISOString();
    const rows = typeof p.timeseries === 'string' ? JSON.parse(p.timeseries) : p.timeseries;
    const points = estimates(rows).filter(([time]) => time >= issuedAt);
    if (!points.length) continue;
    const current = forecasts[p.estacion_id];
    if (current && current.issuedAt >= issuedAt) continue;
    forecasts[p.estacion_id] = { issuedAt, points };
  }
  return forecasts;
}
