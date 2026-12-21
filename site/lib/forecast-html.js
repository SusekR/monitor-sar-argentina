import { forecastMark } from './forecast.js';
import { formatForecastMark } from './format.js';
import { forecastIcon } from './icons.js';

// The "forecast to exceed" mark as shown in the list, popup and detail.
export function forecastMarkHtml(station, now) {
  const mark = forecastMark(station, now);
  if (!mark) return '';
  return `<span class="forecast-mark forecast-${mark.level}">${forecastIcon}<span>${formatForecastMark(mark)}</span></span>`;
}
