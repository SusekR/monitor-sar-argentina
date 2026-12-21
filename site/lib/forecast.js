// The "forecast to exceed" mark: a Station whose River forecast middle
// estimate reaches a level above its current Station status. Shown beside
// the status, never changing it (ADR 0004).

import { stationStatus } from './status.js';

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);

// Levels above each status, highest first.
const LEVELS_ABOVE = {
  normal: ['evacuation', 'alert'],
  alert: ['evacuation'],
  evacuation: [],
};

// → { level: 'alert' | 'evacuation', date, height } or null
export function forecastMark(station, now) {
  const { forecast, alertLevel, evacuationLevel } = station;
  if (!forecast?.points?.length || !isNumber(alertLevel) || !isNumber(evacuationLevel)) return null;
  const status = stationStatus(station);
  const candidates = LEVELS_ABOVE[status] ?? ['evacuation', 'alert'];
  const heightOf = { alert: alertLevel, evacuation: evacuationLevel };
  const future = forecast.points.filter(([time]) => Date.parse(time) > now);

  for (const level of candidates) {
    const first = future.find(([, , middle]) => middle >= heightOf[level]);
    if (first) return { level, date: first[0], height: first[2] };
  }
  return null;
}
