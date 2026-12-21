import { stationStatus, statusLabel, hasLevels } from './lib/status.js';
import { rankStations } from './lib/ranking.js';
import { formatMetres, formatDataAge, formatArgentineTime } from './lib/format.js';
import { trendHtml } from './lib/trend-html.js';
import { statusIcon, clockIcon } from './lib/icons.js';
import { isReadingOld, isSnapshotOld, dataAgeMs, snapshotAgeMs } from './lib/age.js';
import { riverName, provinceName } from './lib/names.js';
import { escapeHtml } from './lib/html.js';
import { createStationMap } from './map.js';

const SNAPSHOT_URL = 'data/snapshot.json';
const RERENDER_EVERY_MS = 60 * 1000;
// Below this width the list and the map cannot sit side by side.
const SIDE_BY_SIDE = window.matchMedia('(min-width: 56rem)');

const $ = (id) => document.getElementById(id);

let snapshot = null;
let selectedId = null;

const stationMap = createStationMap($('map'), { onSelect: (id) => select(id, 'map') });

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
      box.textContent =
        'No se pudieron cargar los datos. Revisá la conexión y volvé a abrir la página.';
      box.hidden = false;
    }
  }
}

function render(now = Date.now()) {
  if (!snapshot) return;
  $('collected').textContent = `Datos reunidos el ${formatArgentineTime(snapshot.collectedAt)}`;
  renderSnapshotAge(now);
  renderSourceFailures();

  const ranked = rankStations(snapshot.stations);
  $('summary').innerHTML = renderSummary(ranked);
  $('stations').innerHTML = ranked.map((station) => renderStation(station, now)).join('');
  stationMap.update(ranked, now);
  if (selectedId !== null) highlightInList(selectedId, { scroll: false });
}

// A stopped job would otherwise look like calm rivers.
function renderSnapshotAge(now) {
  const banner = $('old-snapshot');
  const old = isSnapshotOld(snapshot, now);
  banner.hidden = !old;
  document.body.classList.toggle('snapshot-old', old);
  if (old) {
    banner.innerHTML =
      `${clockIcon}<span><strong>Datos viejos.</strong> Se reunieron el ` +
      `${formatArgentineTime(snapshot.collectedAt)}, ${formatDataAge(snapshotAgeMs(snapshot, now))}. ` +
      'La actualización horaria no está llegando: los ríos pueden haber cambiado.</span>';
  }
}

// A source that could not be read keeps its last good data; say so.
function renderSourceFailures() {
  const box = $('source-failures');
  const failing = Object.values(snapshot.sources ?? {}).filter((source) => source.ok === false);
  box.hidden = failing.length === 0;
  box.innerHTML = failing
    .map((source) => {
      const since = source.failingSince
        ? ` desde el ${formatArgentineTime(source.failingSince)}`
        : '';
      const kept = source.lastGoodAt
        ? `Se muestran sus últimos datos buenos, leídos el ${formatArgentineTime(source.lastGoodAt)}.`
        : 'No hay datos anteriores para mostrar.';
      return `<p><strong>No se pudo leer ${escapeHtml(source.name)}${since}.</strong> ${kept}</p>`;
    })
    .join('');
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

function levelsText(station) {
  if (hasLevels(station)) {
    return `Alerta ${formatMetres(station.alertLevel)} · Evacuación ${formatMetres(station.evacuationLevel)}`;
  }
  return [
    'INA no publica niveles completos para esta estación',
    station.alertLevel != null ? `Alerta ${formatMetres(station.alertLevel)}` : null,
    station.evacuationLevel != null ? `Evacuación ${formatMetres(station.evacuationLevel)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

function renderStation(station, now) {
  const status = stationStatus(station);
  const place = [riverName(station.river), provinceName(station.province)]
    .filter(Boolean)
    .join(' · ');
  const reading = station.reading;
  const age = reading ? formatDataAge(dataAgeMs(reading, now)) : null;
  const old = isReadingOld(reading, now);

  return `
    <li class="station status-${status}${old ? ' is-old' : ''}" data-id="${station.id}">
      <button type="button" class="station-button" data-id="${station.id}">
        <span class="badge">${statusIcon(status)}<span>${escapeHtml(statusLabel(station))}</span></span>
        <span class="station-main">
          <span class="station-name">${escapeHtml(station.name)}</span>
          <span class="station-place">${escapeHtml(place)}</span>
        </span>
        <span class="station-reading">
          ${
            reading
              ? `<strong class="height">${formatMetres(reading.height)}</strong>
                 ${trendHtml(station)}
                 ${old ? `<span class="old-tag">${clockIcon} Dato viejo</span>` : ''}
                 <span class="age" title="Observado el ${formatArgentineTime(reading.observedAt)}">${age}</span>`
              : '<strong class="height">—</strong><span class="age">sin lectura reciente</span>'
          }
        </span>
        <span class="station-levels">${escapeHtml(levelsText(station))}</span>
      </button>
    </li>`;
}

// Choosing a Station in the list shows it on the map; choosing a marker
// highlights it in the list.
function select(id, from) {
  selectedId = id;
  highlightInList(id, { scroll: from === 'map' });
  if (from === 'list') {
    if (!SIDE_BY_SIDE.matches) setView('map');
    stationMap.select(id, { pan: true });
  } else {
    stationMap.select(id);
  }
}

function highlightInList(id, { scroll }) {
  for (const row of document.querySelectorAll('.station.is-selected')) {
    row.classList.remove('is-selected');
    row.querySelector('button').removeAttribute('aria-current');
  }
  const row = document.querySelector(`.station[data-id="${id}"]`);
  if (!row) return;
  row.classList.add('is-selected');
  row.querySelector('button').setAttribute('aria-current', 'true');
  if (scroll && SIDE_BY_SIDE.matches) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

// One control switches between list and map on a phone.
function setView(view) {
  document.body.dataset.view = view;
  for (const button of document.querySelectorAll('.view-switch button')) {
    button.setAttribute('aria-pressed', String(button.dataset.view === view));
  }
  if (view === 'map') stationMap.resize();
  if (view === 'list' && selectedId !== null) {
    const row = document.querySelector(`.station[data-id="${selectedId}"]`);
    row?.scrollIntoView({ block: 'center' });
  }
}

$('stations').addEventListener('click', (event) => {
  const button = event.target.closest('.station-button');
  if (button) select(Number(button.dataset.id), 'list');
});

document.querySelector('.view-switch').addEventListener('click', (event) => {
  const button = event.target.closest('button[data-view]');
  if (button) setView(button.dataset.view);
});

SIDE_BY_SIDE.addEventListener('change', () => stationMap.resize());

loadSnapshot();
setInterval(() => render(), RERENDER_EVERY_MS);
