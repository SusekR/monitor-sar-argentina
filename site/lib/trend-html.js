import { trend } from './trend.js';
import { formatTrend } from './format.js';

// The Trend as shown in the list and the map popup.
export function trendHtml(station) {
  const current = trend(station.readings);
  const shown = formatTrend(current);
  if (!shown) return '';
  return (
    `<span class="trend trend-${current.direction}" role="img" aria-label="${shown.spoken}">` +
    `<span class="trend-arrow">${shown.arrow}</span><span>${shown.text}</span></span>`
  );
}
