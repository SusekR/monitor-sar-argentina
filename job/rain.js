// Rain forecast: Open-Meteo's copy of the ECMWF IFS model, asked for on a
// grid over the Corridor (ADR 0007). A model forecast, not an SMN product.
//
// Open-Meteo's free tier allows 10,000 calls a day; each point of a request
// counts as one call. The grid is 130 points and the job runs 24 times a day:
// 3,120 calls, under half the limit.

const BASE = process.env.OPEN_METEO ?? 'https://api.open-meteo.com';
const MODEL = 'ecmwf_ifs025';
export const RAIN_STEP = 0.8; // degrees between grid points
export const RAIN_META_URL = `${BASE}/data/${MODEL}/static/meta.json`;
const HOURS = [24, 48, 72];

const round = (value, places) => Math.round(value * 10 ** places) / 10 ** places;

// The middle of each cell of a grid laid over the bounds, south-west first.
export function rainGrid([[south, west], [north, east]], step) {
  const points = [];
  for (let lat = south + step / 2; lat < north; lat += step) {
    for (let lon = west + step / 2; lon < east; lon += step) {
      points.push([round(lat, 2), round(lon, 2)]);
    }
  }
  return points;
}

export function rainUrl(points) {
  const params = new URLSearchParams({
    latitude: points.map(([lat]) => lat).join(','),
    longitude: points.map(([, lon]) => lon).join(','),
    hourly: 'precipitation',
    models: MODEL,
    forecast_days: '4',
    timezone: 'GMT',
  });
  return `${BASE}/v1/forecast?${params}`;
}

export function requestsPerDay(pointCount, runsPerDay = 24) {
  return pointCount * runsPerDay;
}

// → { model, runAt, from, step, points: [[lat, lon, mm24, mm48, mm72]] }
// A total is null when the forecast does not reach that far.
export function parseRain(json, { points, meta, now, step = RAIN_STEP }) {
  const answers = Array.isArray(json) ? json : [json];
  if (answers.length !== points.length) {
    throw new Error(`Open-Meteo devolvió ${answers.length} puntos de ${points.length}`);
  }
  const from = new Date(Math.floor(now / 3_600_000) * 3_600_000);
  const fromText = from.toISOString().slice(0, 16); // Open-Meteo's GMT hours: 2026-12-21T23:00
  return {
    model: 'ECMWF IFS',
    runAt: meta?.last_run_initialisation_time ? new Date(meta.last_run_initialisation_time * 1000).toISOString() : null,
    from: from.toISOString(),
    step,
    points: answers.map((answer, i) => {
      const { time, precipitation } = answer.hourly;
      const start = time.indexOf(fromText);
      const totals = HOURS.map((hours) => {
        if (start < 0) return null;
        const values = precipitation.slice(start, start + hours);
        if (values.length < hours || values.some((v) => v === null)) return null;
        return round(values.reduce((sum, v) => sum + v, 0), 1);
      });
      return [...points[i], ...totals];
    }),
  };
}
