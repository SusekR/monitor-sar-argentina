import { stationStatus, statusLabel, hasLevels } from './lib/status.js';
import { rankStations } from './lib/ranking.js';
import { formatMetres, formatDataAge, formatArgentineTime } from './lib/format.js';
import { statusIcon } from './lib/icons.js';
import { riverName, provinceName } from './lib/names.js';

const SNAPSHOT_URL = 'data/snapshot.json';
const RERENDER_EVERY_MS = 60 * 1000;

const $ = (id) => document.getElementById(id);

const escapeHtml = (text) =>
  String(text ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

let snapshot = null;

async function loadSnapshot() {
  try {
    const response = await fetch(SNAPSHOT_URL, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    snapshot = await response.json();
    $('load-error').hidden = true;
    render();
  } catch (error) {
    console.error(error);
    if (!snapshot) {
      $('collected').textContent = 'Sin datos';
      const box = $('load-error');
      box.textContent = 'No se pudieron cargar los datos. Revisá la conexión y volvé a abrir la página.';
      box.hidden = false;
    }
  }
}

function render(now = Date.now()) {
  if (!snapshot) return;
  $('collected').textContent = `Datos reunidos el ${formatArgentineTime(snapshot.collectedAt)}`;

  const ranked = rankStations(snapshot.stations);
  $('summary').innerHTML = renderSummary(ranked);
  $('stations').innerHTML = ranked.map((station) => renderStation(station, now)).join('');
}

function renderSummary(stations) {
  const count = { evacuation: 0, alert: 0, normal: 0, 'no-data': 0 };
  for (const station of stations) count[stationStatus(station)]++;
  const parts = [
    ['evacuation', `${count.evacuation} en evacuación`],
    ['alert', `${count.alert} en alerta`],
    ['normal', `${count.normal} normales`],
    ['no-data', `${count['no-data']} sin datos o sin niveles`],
  ];
  return parts
    .map(([status, text]) => `<span class="count status-${status}">${statusIcon(status)}${text}</span>`)
    .join('');
}

function renderStation(station, now) {
  const status = stationStatus(station);
  const place = [riverName(station.river), provinceName(station.province)].filter(Boolean).join(' · ');
  const reading = station.reading;
  const age = reading ? formatDataAge(now - Date.parse(reading.observedAt)) : null;
  const levels = hasLevels(station)
    ? `Alerta ${formatMetres(station.alertLevel)} · Evacuación ${formatMetres(station.evacuationLevel)}`
    : [
        'INA no publica niveles completos para esta estación',
        station.alertLevel != null ? `Alerta ${formatMetres(station.alertLevel)}` : null,
        station.evacuationLevel != null ? `Evacuación ${formatMetres(station.evacuationLevel)}` : null,
      ]
        .filter(Boolean)
        .join(' · ');

  return `
    <li class="station status-${status}">
      <span class="badge">${statusIcon(status)}<span>${escapeHtml(statusLabel(station))}</span></span>
      <div class="station-main">
        <h3 class="station-name">${escapeHtml(station.name)}</h3>
        <p class="station-place">${escapeHtml(place)}</p>
      </div>
      <div class="station-reading">
        ${
          reading
            ? `<strong class="height">${formatMetres(reading.height)}</strong>
               <span class="age" title="Observado el ${formatArgentineTime(reading.observedAt)}">${age}</span>`
            : '<strong class="height">—</strong><span class="age">sin lectura reciente</span>'
        }
      </div>
      <p class="station-levels">${escapeHtml(levels)}</p>
    </li>`;
}

loadSnapshot();
setInterval(() => render(), RERENDER_EVERY_MS);
