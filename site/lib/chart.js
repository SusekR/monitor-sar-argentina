// The 7-day chart in a Station's detail, as an SVG string.
//
// The two levels differ by more than colour: the Alert level is a dashed line
// labelled under it, the Evacuation level a thick solid line labelled over it.

import { escapeHtml } from './html.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
export const CHART_DAYS = 7;

const WIDTH = 340;
const HEIGHT = 220;
const MARGIN = { top: 16, right: 12, bottom: 24, left: 40 };
const PLOT_W = WIDTH - MARGIN.left - MARGIN.right;
const PLOT_H = HEIGHT - MARGIN.top - MARGIN.bottom;

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);

const metres = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const tickNumber = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });

// Time runs over the last 7 days up to `now`; `until` can push it further
// (for a River forecast). Height takes in every Reading and both levels.
export function chartScales({ readings, alertLevel, evacuationLevel, now, until = now, extraHeights = [] }) {
  const timeDomain = [now - CHART_DAYS * DAY, Math.max(now, until)];
  const heights = [
    ...readings.map(([, h]) => h),
    ...[alertLevel, evacuationLevel].filter(isNumber),
    ...extraHeights,
  ];
  let low = Math.min(...heights);
  let high = Math.max(...heights);
  if (!heights.length) [low, high] = [0, 1];
  if (high - low < 0.5) {
    const middle = (high + low) / 2;
    [low, high] = [middle - 0.25, middle + 0.25];
  }
  const pad = (high - low) * 0.08;
  const heightDomain = [low - pad, high + pad * 2];

  const x = (t) => MARGIN.left + ((t - timeDomain[0]) / (timeDomain[1] - timeDomain[0])) * PLOT_W;
  const y = (h) =>
    MARGIN.top + (1 - (h - heightDomain[0]) / (heightDomain[1] - heightDomain[0])) * PLOT_H;
  return { timeDomain, heightDomain, x, y };
}

function niceStep(range) {
  for (const step of [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20]) {
    if (range / step <= 5) return step;
  }
  return 50;
}

// Midnight in Argentina (UTC−3, no daylight saving) is 03:00 UTC.
function argentineMidnights([start, end]) {
  const first = Math.ceil((start - 3 * HOUR) / DAY) * DAY + 3 * HOUR;
  const days = [];
  for (let t = first; t <= end; t += DAY) days.push(t);
  return days;
}

function dayLabel(t) {
  const d = new Date(t - 3 * HOUR);
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function stationChart({ readings = [], alertLevel, evacuationLevel, now, layers = [] }) {
  const sorted = [...readings].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const series = sorted.map(([at, h]) => [Date.parse(at), h]);
  const extra = layers.flatMap((layer) => layer.heights ?? []);
  const until = Math.max(now, ...layers.map((layer) => layer.until ?? now));
  const scales = chartScales({
    readings: sorted,
    alertLevel,
    evacuationLevel,
    now,
    until,
    extraHeights: extra,
  });
  const { x, y, heightDomain, timeDomain } = scales;
  const parts = [];

  // Height grid and labels, when there is anything to measure.
  const step = niceStep(heightDomain[1] - heightDomain[0]);
  const measured = series.length || isNumber(alertLevel) || isNumber(evacuationLevel) || extra.length;
  const first = Math.ceil(heightDomain[0] / step);
  for (let i = first; measured && i * step <= heightDomain[1]; i++) {
    const h = Math.round(i * step * 1000) / 1000 || 0; // no "-0"
    const yy = y(h).toFixed(1);
    parts.push(
      `<line class="grid" x1="${MARGIN.left}" x2="${WIDTH - MARGIN.right}" y1="${yy}" y2="${yy}"/>`,
      `<text class="tick" x="${MARGIN.left - 5}" y="${yy}" dy="0.35em" text-anchor="end">${tickNumber.format(h)}</text>`,
    );
  }

  // Days: a line for each, a label every few days so labels never touch.
  const perDay = (PLOT_W * DAY) / (timeDomain[1] - timeDomain[0]);
  const labelEvery = Math.max(1, Math.ceil(36 / perDay));
  argentineMidnights(timeDomain).forEach((t, i, days) => {
    const xx = x(t).toFixed(1);
    parts.push(
      `<line class="grid grid-day" x1="${xx}" x2="${xx}" y1="${MARGIN.top}" y2="${HEIGHT - MARGIN.bottom}"/>`,
    );
    // Count back from the last day so the most recent dates are labelled.
    if ((days.length - 1 - i) % labelEvery === 0) {
      parts.push(`<text class="tick tick-day" x="${xx}" y="${HEIGHT - 6}" text-anchor="middle">${dayLabel(t)}</text>`);
    }
  });
  parts.push(
    `<text class="tick unit" x="${MARGIN.left - 5}" y="${MARGIN.top - 5}" text-anchor="end">m</text>`,
  );

  // Extra layers (a River forecast) go under the levels and Readings.
  for (const layer of layers) parts.push(layer.draw(scales));

  // Levels.
  if (isNumber(evacuationLevel)) {
    const yy = y(evacuationLevel).toFixed(1);
    parts.push(
      `<line class="level level-evacuation" x1="${MARGIN.left}" x2="${WIDTH - MARGIN.right}" y1="${yy}" y2="${yy}" stroke-width="3"/>`,
      `<text class="level-label level-label-evacuation" x="${MARGIN.left + 4}" y="${yy}" dy="-5">Evacuación ${metres.format(evacuationLevel)} m</text>`,
    );
  }
  if (isNumber(alertLevel)) {
    const yy = y(alertLevel).toFixed(1);
    parts.push(
      `<line class="level level-alert" x1="${MARGIN.left}" x2="${WIDTH - MARGIN.right}" y1="${yy}" y2="${yy}" stroke-width="2" stroke-dasharray="7 4"/>`,
      `<text class="level-label level-label-alert" x="${MARGIN.left + 4}" y="${yy}" dy="14">Alerta ${metres.format(alertLevel)} m</text>`,
    );
  }

  // Readings.
  if (series.length) {
    const path = series.map(([t, h], i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)},${y(h).toFixed(1)}`).join('');
    parts.push(`<path class="reading-line" d="${path}"/>`);
    // Many hourly Readings make the points a blur: draw them small.
    const radius = series.length > 40 ? 1.2 : 3.5;
    for (const [t, h] of series) {
      parts.push(
        `<circle class="reading-point" cx="${x(t).toFixed(1)}" cy="${y(h).toFixed(1)}" r="${radius}"/>`,
      );
    }
  } else {
    parts.push(
      `<text class="chart-empty" x="${MARGIN.left + PLOT_W / 2}" y="${MARGIN.top + PLOT_H / 2}" text-anchor="middle">Sin lecturas en los últimos 7 días</text>`,
    );
  }

  const label = series.length
    ? `Alturas de los últimos 7 días: de ${metres.format(Math.min(...series.map(([, h]) => h)))} m ` +
      `a ${metres.format(Math.max(...series.map(([, h]) => h)))} m; la última, ${metres.format(series.at(-1)[1])} m.`
    : 'Sin lecturas en los últimos 7 días.';

  return (
    `<svg class="station-chart" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${escapeHtml(label)}">` +
    parts.join('') +
    '</svg>'
  );
}

// A River forecast as a chart layer: the band from the low to the high
// estimate, and the middle estimate as a dotted line with hollow points.
export function forecastLayer(forecast) {
  const points = forecast.points.map(([at, low, middle, high]) => [Date.parse(at), low, middle, high]);
  return {
    heights: points.flatMap(([, low, , high]) => [low, high]),
    until: points.at(-1)[0],
    draw: ({ x, y }) => {
      const top = points.map(([t, , , high]) => `${x(t).toFixed(1)},${y(high).toFixed(1)}`);
      const bottom = points
        .slice()
        .reverse()
        .map(([t, low]) => `${x(t).toFixed(1)},${y(low).toFixed(1)}`);
      const middle = points
        .map(([t, , m], i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)},${y(m).toFixed(1)}`)
        .join('');
      const dots =
        points.length <= 40
          ? points
              .map(([t, , m]) => `<circle class="forecast-point" cx="${x(t).toFixed(1)}" cy="${y(m).toFixed(1)}" r="3"/>`)
              .join('')
          : '';
      return (
        `<polygon class="forecast-band" points="${[...top, ...bottom].join(' ')}"/>` +
        `<path class="forecast-middle" d="${middle}" stroke-dasharray="2 3"/>` +
        dots
      );
    },
  };
}

// A vertical line at now, once the chart runs into the future.
export function nowLayer(now) {
  return {
    draw: ({ x }) => {
      const xx = x(now).toFixed(1);
      return (
        `<line class="now-line" x1="${xx}" x2="${xx}" y1="${MARGIN.top}" y2="${HEIGHT - MARGIN.bottom}"/>` +
        `<text class="now-label" x="${xx}" y="${MARGIN.top - 4}" text-anchor="middle">hoy</text>`
      );
    },
  };
}
