import { formatMetres } from './format.js';

const HOUR = 60 * 60;

// A change between two Readings, in words: "Subió 0,30 m en 24 h".
export function changeText(change, period) {
  if (!Number.isFinite(change)) return `Sin dato de hace ${period}`;
  if (change === 0) return `Sin cambios en ${period}`;
  return `${change > 0 ? 'Subió' : 'Bajó'} ${formatMetres(Math.abs(change))} en ${period}`;
}

export function changeDirection(change) {
  if (!Number.isFinite(change)) return null;
  return change > 0 ? 'up' : change < 0 ? 'down' : 'flat';
}

// INA's River forecast as one row per day in Argentina: the highest middle height, its
// hour, and INA's own band at that hour. Today counts only while three hours are left, and
// a later day only when the run reaches its evening: half a day has no maximum yet.
export function forecastDays(forecast, now) {
  const days = new Map();
  for (const p of forecast?.points ?? []) {
    const at = Date.parse(p.at);
    if (at < now) continue;
    const key = Math.floor((at - 3 * HOUR * 1000) / (24 * HOUR * 1000));
    const day = days.get(key) ?? { last: at, peak: p };
    days.set(key, { last: at, peak: p.middle > day.peak.middle ? p : day.peak });
  }
  return [...days.values()].filter(({ last }, i) => (i > 0 ? new Date(last - 3 * HOUR * 1000).getUTCHours() >= 18 : last - now >= 3 * HOUR * 1000)).map(({ peak }) => peak);
}

// The highest middle height INA gives for the next 24 hours, or null.
export function peakAhead(forecast, now) {
  const ahead = (forecast?.points ?? []).filter(({ at }) => Date.parse(at) >= now && Date.parse(at) <= now + 24 * HOUR * 1000);
  return ahead.length ? ahead.reduce((a, b) => (b.middle > a.middle ? b : a)) : null;
}

// The steepest tide seen at Zárate moves the river 0.21 m in an hour.
const SUDDEN = 0.3;

// The last change too steep to be the river, in the seven days the chart shows, or null.
// It may be the sensor failing; "De dónde salen los datos" reports it.
export function suddenJump(history, now) {
  for (let i = history.length - 1; i > 0; i--) {
    const [at, height] = history[i];
    const [before, previous] = history[i - 1];
    if (at * 1000 < now - 7 * 24 * HOUR * 1000) return null;
    const change = Number((height - previous).toFixed(2));
    if (at - before <= 1.5 * HOUR && Math.abs(change) >= SUDDEN) return { at: at * 1000, change };
  }
  return null;
}
