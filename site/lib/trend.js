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

// How much a Station moved in a week: the scale's newest height (never a sensor's, which can
// stand some centimetres apart from it) against the one nearest to seven days
// before it, out of the daily heights INA republishes from the same scale. Null when that is more
// than half a day off, when the height shown is two days old, or when the two do not share a zero.
export function weekChange({ scaleReading: reading, history, otherScale }, now) {
  if (!reading || otherScale) return null;
  const at = Date.parse(reading.observedAt) / 1000;
  if (now / 1000 - at > 48 * HOUR) return null;
  const off = ([seconds]) => Math.abs(seconds - (at - 7 * 24 * HOUR));
  const before = (history ?? []).reduce((a, b) => (a && off(a) <= off(b) ? a : b), null);
  if (!before || off(before) > 12 * HOUR) return null;
  return Math.round((reading.height - before[1]) * 100) / 100;
}

// "44 cm", or "1,20 m" from a metre on.
export const plainLength = (metres) => (Math.abs(metres) < 1 ? `${Math.round(Math.abs(metres) * 100)} cm` : formatMetres(Math.abs(metres)));

// What the towns upstream did in the week, in one sentence. It says nothing of Zárate: that is
// the forecast's to say. A town without the earlier height is left out of the count.
export function weekSentence(changes) {
  const known = changes.filter(Number.isFinite);
  if (!known.length) return 'Hoy no hay datos para comparar con la semana pasada.';
  const up = known.filter((change) => change > 0).length;
  const down = known.filter((change) => change < 0).length;
  const towns = `las ${known.length} ciudades de arriba${known.length < changes.length ? ' con dato' : ''}`;
  const all = (count) => (count === known.length ? towns : `${count} de ${towns}`);
  const what = up && down ? `subió en ${up} y bajó en ${all(down)}` : up ? `subió en ${all(up)}` : down ? `bajó en ${all(down)}` : `no cambió en ${towns}`;
  return `En la última semana, el Paraná ${what}.`;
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
