// The Focus town's height, hour by hour, against Prefectura's two levels: what the sensor measured
// over the last seven days, solid, and what INA's model gives for those days and the next
// ones, dashed, with INA's own range for the hours to come. Drawn in real pixels for the
// width it gets, so its text keeps its size on any screen.

import { formatMetres, formatDay } from './format.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const DAYS_BACK = 7;
const TOP = 26;
const FOOT = 26;
// Argentina keeps UTC-3 all year.
const midnightBefore = (at) => Math.floor((at - 3 * HOUR) / DAY) * DAY + 3 * HOUR;

const metre = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });

// `fitted`: for a Station of the list, whose zero may be far below; the scale then runs around
// its heights and levels, nothing is filled under the line, and each Reading has its dot.
function layout({ history, forecast, alertLevel, evacuationLevel, fitted }, now, width) {
  const from = now - DAYS_BACK * DAY;
  const seen = history.map(([seconds, height]) => ({ at: seconds * 1000, height })).filter(({ at }) => at >= from && at <= now);
  if (seen.length < 2) return null;
  const ahead = (forecast?.points ?? []).map(({ at, low, middle, high }) => ({ at: Date.parse(at), height: middle, low, high }));
  const model = [
    ...(forecast?.past ?? []).map(([seconds, height]) => ({ at: seconds * 1000, height })).filter(({ at }) => at >= from),
    ...ahead,
  ];
  const until = Math.max(now, ahead.at(-1)?.at ?? now);
  const heights = [...seen, ...model].flatMap((p) => [p.height, p.low, p.high]).filter(Number.isFinite);
  const marks = [...heights, alertLevel, evacuationLevel].filter(Number.isFinite);
  const room = Math.max(0.2, (Math.max(...marks) - Math.min(...marks)) * 0.15);
  const top = fitted ? Math.max(...marks) + room : Math.max(evacuationLevel ?? 0, alertLevel ?? 0, ...heights) * 1.04;
  const bottom = fitted ? Math.min(...marks) - room : Math.min(0, ...heights);
  const height = width < 420 ? 250 : 290;
  const floor = height - FOOT;
  // Room at the right for the last dot.
  const right = width - 8;
  return {
    seen, model, ahead, from, until, top, bottom, height, floor, right,
    x: (at) => Number((((at - from) / (until - from)) * right).toFixed(1)),
    y: (metres) => Number((floor - ((metres - bottom) / (top - bottom)) * (floor - TOP)).toFixed(1)),
  };
}

export function chart(town, now, width = 440) {
  const l = layout(town, now, width);
  if (!l) return '';
  const { seen, model, ahead, x, y, floor } = l;
  const { alertLevel, evacuationLevel } = town;
  const path = (points, height = (p) => p.height) => points.map((p, i) => `${i ? 'L' : 'M'}${x(p.at)} ${y(height(p))}`).join('');

  const ranged = ahead.filter((p) => Number.isFinite(p.low) && Number.isFinite(p.high));
  const range = ranged.length > 1
    ? `<path class="chart-range" d="${path(ranged, (p) => p.high)}${path([...ranged].reverse(), (p) => p.low).replace('M', 'L')}Z"/>`
    : '';

  // One label per day, in the middle of it, where there is room for the words.
  const oneDay = x(l.from + DAY);
  const short = oneDay < 56;
  const days = [];
  for (let start = midnightBefore(l.from); start < l.until; start += DAY) {
    const left = Math.max(0, x(start));
    const right = Math.min(l.right, x(start + DAY));
    if (left > 0) days.push(`<line class="chart-day" x1="${left}" x2="${left}" y1="${TOP}" y2="${floor}"/>`);
    const text = short ? formatDay(start + HOUR).slice(0, 3) : formatDay(start + HOUR);
    if (right - left > (short ? 26 : 46)) days.push(`<text text-anchor="middle" x="${(left + right) / 2}" y="${l.height - 7}">${text}</text>`);
  }

  // Every half metre, or whole ones on a taller scale, except where a level line already stands.
  // Their names go over the lines, which would hide them.
  const metres = [];
  const names = [];
  const span = l.top - l.bottom;
  const step = span <= 1 ? 0.2 : span <= 3 ? 0.5 : Math.ceil(span / 5);
  for (let m = Math.ceil(l.bottom / step) * step; m < l.top; m += step) {
    const near = [alertLevel, evacuationLevel].some((level) => level != null && Math.abs(y(level) - y(m)) < 24);
    if (near) continue;
    metres.push(`<line class="chart-metre" x1="0" x2="${width}" y1="${y(m)}" y2="${y(m)}"/>`);
    names.push(`<text x="2" y="${y(m) - 5}">${metre.format(m)} m</text>`);
  }

  const level = (height, name, label, dy) =>
    height == null
      ? ''
      : `<line class="chart-${name}" x1="0" x2="${width}" y1="${y(height)}" y2="${y(height)}"/>
         <text class="chart-level" x="2" y="${y(height) + dy}">${label} ${formatMetres(height)}</text>`;

  const last = seen.at(-1);
  const present = ahead.length
    ? `<line class="chart-now" x1="${x(now)}" x2="${x(now)}" y1="${TOP}" y2="${floor}"/><text class="chart-level" text-anchor="middle" x="${x(now)}" y="${floor - 6}">Ahora</text>`
    : '';
  return `
    <svg class="chart" viewBox="0 0 ${width} ${l.height}" width="${width}" height="${l.height}" aria-hidden="true" focusable="false">
      <defs><linearGradient id="water-depth" x2="0" y2="1"><stop class="water-top"/><stop class="water-foot" offset="1"/></linearGradient></defs>
      ${days.join('')}${metres.join('')}${range}
      ${town.fitted ? '' : `<path class="chart-water" d="${path(seen)}L${x(last.at)} ${floor}L${x(seen[0].at)} ${floor}Z"/>`}
      ${present}
      ${level(evacuationLevel, 'evacuation', 'Evacuación', -6)}
      ${model.length > 1 ? `<path class="chart-model" d="${path(model)}"/>` : ''}
      <path class="chart-line" pathLength="1" d="${path(seen)}"/>
      ${town.fitted && seen.length < 40 ? seen.map((p) => `<circle class="chart-point" cx="${x(p.at)}" cy="${y(p.height)}" r="3"/>`).join('') : ''}
      ${level(alertLevel, 'alert', 'Alerta', 17)}
      ${names.join('')}
      <circle class="chart-dot" cx="${x(last.at)}" cy="${y(last.height)}" r="5"/>
    </svg>`;
}

// The hour nearest to a place on the chart, for reading it with a finger or the mouse:
// { at, measured, model, low, high, x, y }, each figure null where its source has none.
export function chartHour(town, now, width, place) {
  const l = layout(town, now, width);
  if (!l) return null;
  const nearest = [...l.seen, ...l.model].reduce((a, b) => (Math.abs(l.x(b.at) - place) < Math.abs(l.x(a.at) - place) ? b : a));
  const measured = l.seen.find((p) => p.at === nearest.at);
  const model = l.model.find((p) => p.at === nearest.at);
  return {
    at: nearest.at,
    measured: measured?.height ?? null,
    model: model?.height ?? null,
    low: model?.low ?? null,
    high: model?.high ?? null,
    x: l.x(nearest.at),
    y: l.y(Math.max(...[measured?.height, model?.height].filter(Number.isFinite))),
  };
}
