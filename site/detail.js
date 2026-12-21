// A Station's detail: its latest Reading, 7-day chart, levels and source.

import { stationStatus, statusLabel, hasLevels } from './lib/status.js';
import { formatMetres, formatDataAge, formatArgentineTime } from './lib/format.js';
import { isReadingOld, dataAgeMs } from './lib/age.js';
import { statusIcon, clockIcon } from './lib/icons.js';
import { riverName, provinceName } from './lib/names.js';
import { escapeHtml } from './lib/html.js';
import { trendHtml } from './lib/trend-html.js';
import { stationChart, forecastLayer, nowLayer } from './lib/chart.js';
import { forecastMarkHtml } from './lib/forecast-html.js';

export function renderDetail(station, now) {
  const status = stationStatus(station);
  const reading = station.reading;
  const old = isReadingOld(reading, now);
  const place = [riverName(station.river), provinceName(station.province)]
    .filter(Boolean)
    .join(' · ');

  const readingBlock = reading
    ? `<p class="detail-height">${formatMetres(reading.height)}</p>
       <p class="detail-observed">
         Observada el ${formatArgentineTime(reading.observedAt)} (hora argentina),
         <strong>${formatDataAge(dataAgeMs(reading, now))}</strong>
       </p>
       <p class="detail-marks">${trendHtml(station)}
         ${forecastMarkHtml(station, now)}
         ${old ? `<span class="old-tag">${clockIcon} Dato viejo</span>` : ''}</p>`
    : '<p class="detail-height">—</p><p class="detail-observed">Sin lecturas en los últimos 7 días.</p>';

  const levels = hasLevels(station)
    ? `<dl class="detail-levels">
         <div class="level-key level-key-alert"><dt>Nivel de alerta</dt><dd>${formatMetres(station.alertLevel)}</dd></div>
         <div class="level-key level-key-evacuation"><dt>Nivel de evacuación</dt><dd>${formatMetres(station.evacuationLevel)}</dd></div>
       </dl>`
    : `<p class="detail-no-levels">INA no publica niveles de alerta y de evacuación completos para esta
         estación, así que el gráfico no tiene líneas de nivel.${
           station.alertLevel != null ? ` Nivel de alerta: ${formatMetres(station.alertLevel)}.` : ''
         }${
           station.evacuationLevel != null
             ? ` Nivel de evacuación: ${formatMetres(station.evacuationLevel)}.`
             : ''
         }</p>`;

  const chartLevels = hasLevels(station)
    ? { alertLevel: station.alertLevel, evacuationLevel: station.evacuationLevel }
    : { alertLevel: null, evacuationLevel: null };

  const forecast = station.forecast?.points?.length ? station.forecast : null;
  const layers = forecast ? [forecastLayer(forecast), nowLayer(now)] : [];
  const caption = forecast
    ? `Alturas de los últimos 7 días y pronóstico de INA, en metros`
    : 'Alturas de los últimos 7 días, en metros';
  const forecastNote = forecast
    ? `<p class="detail-forecast-note">
         <span class="key key-band"></span> Pronóstico de INA emitido el
         <strong>${formatArgentineTime(forecast.issuedAt)}</strong>: la banda va de la estimación baja a
         la alta y la línea de puntos es la estimación media. Es un pronóstico, no una medición.
       </p>`
    : '';

  return `
    <div class="detail-actions">
      <button type="button" class="detail-back" data-action="close-detail">← Volver a la lista</button>
      <button type="button" class="detail-to-map" data-action="show-map">Ver en el mapa</button>
    </div>
    <header class="detail-header status-${status}">
      <span class="badge">${statusIcon(status)}<span>${escapeHtml(statusLabel(station))}</span></span>
      <h2 class="detail-name" id="detail-title" tabindex="-1">${escapeHtml(station.name)}</h2>
      <p class="detail-place">${escapeHtml(place)}</p>
    </header>
    <section class="detail-reading" aria-label="Última lectura">${readingBlock}</section>
    ${levels}
    <figure class="detail-chart">
      <figcaption>${caption}</figcaption>
      ${stationChart({ readings: station.readings ?? [], ...chartLevels, now, layers })}
    </figure>
    ${forecastNote}
    <p class="detail-zero">
      Las alturas se miden desde el cero propio de esta estación: no se pueden comparar con las de
      otras estaciones.
    </p>
    <p class="detail-source">
      Fuente: Instituto Nacional del Agua (INA), red de escalas de Prefectura Naval Argentina.
      Estación INA n.º ${escapeHtml(station.id)}.
    </p>`;
}
