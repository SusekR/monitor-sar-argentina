// The Focus town's measured height over the last seven days, hour by hour, against
// INA's two levels. Only what was measured: the River forecast is told in words beside
// it, because one drawing of both was read as a comparison. Drawn in real pixels for
// the width it gets, so its text keeps its size on any screen.

import { formatMetres, formatDay } from './format.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const DAYS_BACK = 7;
const TOP = 26;
const FOOT = 26;
// Argentina keeps UTC-3 all year.
const midnightBefore = (at) => Math.floor((at - 3 * HOUR) / DAY) * DAY + 3 * HOUR;

function layout({ history, alertLevel, evacuationLevel }, now, width) {
  const from = now - DAYS_BACK * DAY;
  const seen = history.map(([seconds, height]) => ({ at: seconds * 1000, height })).filter(({ at }) => at >= from && at <= now);
  if (seen.length < 2) return null;
  const heights = seen.map((p) => p.height);
  const top = Math.max(evacuationLevel ?? 0, alertLevel ?? 0, ...heights) * 1.04;
  const bottom = Math.min(0, ...heights);
  const height = width < 420 ? 230 : 290;
  const floor = height - FOOT;
  // Room at the right for the last dot.
  const right = width - 8;
  return {
    seen, from, top, bottom, height, floor, right,
    x: (at) => Number((((at - from) / (now - from)) * right).toFixed(1)),
    y: (metres) => Number((floor - ((metres - bottom) / (top - bottom)) * (floor - TOP)).toFixed(1)),
  };
}

export function chart(town, now, width = 440) {
  const l = layout(town, now, width);
  if (!l) return '';
  const { seen, x, y, floor } = l;
  const { alertLevel, evacuationLevel } = town;
  const line = seen.map((p, i) => `${i ? 'L' : 'M'}${x(p.at)} ${y(p.height)}`).join('');

  // One label per day, in the middle of it, where there is room for the words.
  const short = x(l.from + DAY) < 56;
  const days = [];
  for (let start = midnightBefore(l.from); start < now; start += DAY) {
    const left = Math.max(0, x(start));
    const right = Math.min(l.right, x(start + DAY));
    if (left > 0) days.push(`<line class="chart-day" x1="${left}" x2="${left}" y1="${TOP}" y2="${floor}"/>`);
    const text = short ? formatDay(start + HOUR).slice(0, 3) : formatDay(start + HOUR);
    if (right - left > (short ? 28 : 46)) days.push(`<text text-anchor="middle" x="${(left + right) / 2}" y="${l.height - 7}">${text}</text>`);
  }

  // Whole metres, except where a level line already stands.
  const metres = [];
  for (let m = Math.ceil(l.bottom); m < l.top; m += Math.ceil((l.top - l.bottom) / 5)) {
    const near = [alertLevel, evacuationLevel].some((level) => level != null && Math.abs(y(level) - y(m)) < 24);
    if (!near) metres.push(`<line class="chart-metre" x1="0" x2="${width}" y1="${y(m)}" y2="${y(m)}"/><text x="2" y="${y(m) - 5}">${m} m</text>`);
  }

  const level = (height, name, label, dy) =>
    height == null
      ? ''
      : `<line class="chart-${name}" x1="0" x2="${width}" y1="${y(height)}" y2="${y(height)}"/>
         <text class="chart-level" x="2" y="${y(height) + dy}">${label} ${formatMetres(height)}</text>`;

  const last = seen.at(-1);
  return `
    <svg class="chart" viewBox="0 0 ${width} ${l.height}" width="${width}" height="${l.height}" aria-hidden="true" focusable="false">
      ${days.join('')}${metres.join('')}
      <path class="chart-water" d="${line}L${x(last.at)} ${floor}L${x(seen[0].at)} ${floor}Z"/>
      ${level(evacuationLevel, 'evacuation', 'Evacuación', -6)}
      <path class="chart-line" pathLength="1" d="${line}"/>
      ${level(alertLevel, 'alert', 'Alerta', 17)}
      <circle class="chart-dot" cx="${x(last.at)}" cy="${y(last.height)}" r="5"/>
    </svg>`;
}

// The hour nearest to a place on the chart, for reading it with a finger or the mouse.
export function chartHour(town, now, width, place) {
  const l = layout(town, now, width);
  if (!l) return null;
  const p = l.seen.reduce((a, b) => (Math.abs(l.x(b.at) - place) < Math.abs(l.x(a.at) - place) ? b : a));
  return { ...p, x: l.x(p.at), y: l.y(p.height) };
}
