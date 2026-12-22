import { stationStatus, statusLabel, hasLevels } from './lib/status.js';
import { rankStations } from './lib/ranking.js';
import { formatMetres, formatDataAge, formatArgentineTime } from './lib/format.js';
import { trendHtml } from './lib/trend-html.js';
import { statusIcon, clockIcon } from './lib/icons.js';
import { isReadingOld, isSnapshotOld, dataAgeMs, snapshotAgeMs } from './lib/age.js';
import { riverName, provinceName } from './lib/names.js';
import { escapeHtml } from './lib/html.js';
import { createStationMap } from './map.js';
import { renderDetail } from './detail.js';
import { forecastMarkHtml } from './lib/forecast-html.js';
import { noticesToShow, renderNotices, noticesSummary } from './notices-view.js';

const SNAPSHOT_URL = 'data/snapshot.json';
const RERENDER_EVERY_MS = 60 * 1000;
// A new Snapshot is published every hour; the page looks for it this often,
// when signal comes back, and when it is opened again after a while.
const RELOAD_EVERY_MS = 10 * 60 * 1000;
const RELOAD_ON_RETURN_AFTER_MS = 5 * 60 * 1000;
// Set by the service worker (sw.js) on a Snapshot served from the phone.
const SAVED_HEADER = 'x-monitor-guardado';
// Below this width the list and the map cannot sit side by side.
const SIDE_BY_SIDE = window.matchMedia('(min-width: 56rem)');

const $ = (id) => document.getElementById(id);

let snapshot = null;
let selectedId = null;
let detailId = null;
let selectedNotice = null;
// True while the Snapshot on screen is the copy saved on the phone because
// the network could not be reached.
let savedCopy = false;
let lastLoadedAt = 0;

const stationMap = createStationMap($('map'), { onSelect: (id) => select(id, 'map') });

async function loadSnapshot() {
  try {
    const response = await fetch(SNAPSHOT_URL, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    snapshot = await response.json();
    savedCopy = response.headers.get(SAVED_HEADER) === '1';
    lastLoadedAt = Date.now();
    // Each Station carries its River forecast, when INA publishes one.
    for (const station of snapshot.stations) station.forecast = snapshot.forecasts?.[station.id] ?? null;
    $('load-error').hidden = true;
    render();
    openDetailFromAddress();
  } catch (error) {
    console.error(error);
    if (!snapshot) {
      $('collected').textContent = 'Sin datos';
      const box = $('load-error');
      box.textContent = navigator.onLine
        ? 'No se pudieron cargar los datos. Se vuelve a intentar solo en unos minutos.'
        : 'Sin señal y sin datos guardados en este teléfono: abrí el Monitor una vez con señal para poder usarlo sin ella.';
      box.hidden = false;
    } else {
      // Keep showing what is on screen, and say it is not the newest.
      savedCopy = true;
      render();
    }
  }
}

function render(now = Date.now()) {
  if (!snapshot) return;
  $('collected').textContent = `Datos reunidos el ${formatArgentineTime(snapshot.collectedAt)}`;
  renderSavedCopy(now);
  renderSnapshotAge(now);
  renderSourceFailures();

  const ranked = rankStations(snapshot.stations);
  $('summary').innerHTML = renderSummary(ranked);
  $('stations').innerHTML = ranked.map((station) => renderStation(station, now)).join('');
  stationMap.update(ranked, now);
  stationMap.setFloodDays(snapshot.floodDays);
  stationMap.setRadarPasses(snapshot.radarPasses);
  stationMap.setRain(snapshot.rain);
  renderNoticesSection(now);
  if (selectedId !== null) highlightInList(selectedId, { scroll: false });
  if (detailId !== null) renderDetailOf(detailId, now);
}

// Without signal the page shows the Snapshot saved on the phone; say so.
function renderSavedCopy(now) {
  const banner = $('saved-copy');
  const offline = savedCopy || !navigator.onLine;
  banner.hidden = !offline;
  document.body.classList.toggle('showing-saved', offline);
  if (offline) {
    banner.innerHTML =
      `<strong>Sin señal.</strong> Se muestran los datos guardados en este teléfono, reunidos el ` +
      `${formatArgentineTime(snapshot.collectedAt)} (${formatDataAge(snapshotAgeMs(snapshot, now))}). ` +
      'Se actualizan solos cuando vuelva la señal.';
  }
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
      (savedCopy || !navigator.onLine
        ? 'Sin señal no llegan datos nuevos: los ríos pueden haber cambiado.</span>'
        : 'La actualización horaria no está llegando: los ríos pueden haber cambiado.</span>');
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

// SMN Warnings and Short-term notices: never shown past their validity.
function renderNoticesSection(now) {
  const shown = noticesToShow(snapshot.notices, now);
  $('notices-summary').innerHTML = noticesSummary(shown);
  $('notices-list').innerHTML = renderNotices(shown, snapshot.stations, now, selectedNotice);
  const smn = snapshot.sources?.smn;
  $('notices-source').textContent = smn?.lastGoodAt
    ? `Fuente: SMN. Leído el ${formatArgentineTime(smn.lastGoodAt)}.`
    : 'Fuente: SMN. Todavía no se pudo leer.';
  stationMap.drawNotices(shown, now);
}

$('notices-list').addEventListener('click', (event) => {
  const button = event.target.closest('[data-notice]');
  if (!button) return;
  selectedNotice = Number(button.dataset.notice);
  renderNoticesSection(Date.now());
  if (!SIDE_BY_SIDE.matches) setView('map');
  stationMap.focusNotice(selectedNotice, Date.now());
});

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
        ${forecastMarkHtml(station, now) ? `<span class="station-forecast">${forecastMarkHtml(station, now)}</span>` : ''}
        <span class="station-levels">${escapeHtml(levelsText(station))}</span>
      </button>
    </li>`;
}

// Choosing a Station in the list opens its detail and centres the map on
// it; choosing a marker highlights it in the list and offers its detail.
function select(id, from) {
  selectedId = id;
  highlightInList(id, { scroll: from === 'map' });
  if (from === 'list') {
    stationMap.select(id, { pan: true });
    openDetail(id);
  } else {
    stationMap.select(id);
  }
}

const stationById = (id) => snapshot?.stations.find((s) => s.id === id);

function renderDetailOf(id, now = Date.now()) {
  const station = stationById(id);
  if (!station) return false;
  $('detail').innerHTML = renderDetail(station, now);
  return true;
}

// The detail takes the list's place. It has its own address, so the phone's
// back button closes it.
function openDetail(id, { push = true } = {}) {
  if (!renderDetailOf(id)) return;
  detailId = id;
  $('list-view').hidden = true;
  $('detail').hidden = false;
  $('list-panel').scrollTop = 0;
  if (!SIDE_BY_SIDE.matches) setView('list');
  if (push && history.state?.detail !== id) history.pushState({ detail: id }, '', `#estacion-${id}`);
  $('detail-title').focus({ preventScroll: true });
}

function closeDetail() {
  if (detailId === null) return;
  const id = detailId;
  detailId = null;
  $('detail').hidden = true;
  $('list-view').hidden = false;
  const row = document.querySelector(`.station[data-id="${id}"]`);
  row?.scrollIntoView({ block: 'center' });
  row?.querySelector('button').focus({ preventScroll: true });
}

function openDetailFromAddress() {
  const match = /^#estacion-(\d+)$/.exec(location.hash);
  if (!match) return;
  const id = Number(match[1]);
  selectedId = id;
  highlightInList(id, { scroll: false });
  stationMap.select(id, { pan: true });
  openDetail(id, { push: false });
}

window.addEventListener('hashchange', () => {
  if (location.hash !== `#estacion-${detailId}`) openDetailFromAddress();
});

window.addEventListener('popstate', (event) => {
  if (event.state?.detail) openDetail(event.state.detail, { push: false });
  else closeDetail();
});

function leaveDetail() {
  if (history.state?.detail) history.back();
  else {
    history.replaceState(null, '', location.pathname + location.search);
    closeDetail();
  }
}

$('detail').addEventListener('click', (event) => {
  const action = event.target.closest('[data-action]')?.dataset.action;
  if (action === 'close-detail') leaveDetail();
  if (action === 'show-map') {
    setView('map');
    if (detailId !== null) stationMap.select(detailId, { pan: true });
  }
});

// "Ver detalle" inside a marker's popup.
$('map').addEventListener('click', (event) => {
  const button = event.target.closest('[data-action="open-detail"]');
  if (button) openDetail(Number(button.dataset.id));
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && detailId !== null) leaveDetail();
});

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
setInterval(() => loadSnapshot(), RELOAD_EVERY_MS);
window.addEventListener('online', () => loadSnapshot());
window.addEventListener('offline', () => snapshot && render());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && Date.now() - lastLoadedAt > RELOAD_ON_RETURN_AFTER_MS) loadSnapshot();
});

// Saves the page and the last Snapshot on the phone so it opens without signal.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch((error) => console.error(error));
}
