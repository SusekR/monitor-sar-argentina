import { STATUSES, stationStatus, levelStatus, statusLabel } from './lib/status.js';
import { rankStations } from './lib/ranking.js';
import { formatMetres, formatDataAge, formatArgentineTime, formatDateTime, formatDay, formatWhen } from './lib/format.js';
import { statusIcon } from './lib/icons.js';
import { riverName, provinceName } from './lib/names.js';
import { EVACUATION_AT, byNearness, gauge, distanceToLevel } from './lib/gauge.js';
import { isOldReading } from './lib/age.js';
import { matchesSearch, matchesOnly, sourcesDiffer } from './lib/filter.js';
import { groupStations } from './lib/groups.js';
import { ZARATE, UPSTREAM_IDS, DOWNSTREAM_ID, INA_SOURCES } from './lib/focus.js';
import { joinSources } from './lib/prefectura.js';
import { changeText, changeDirection, forecastDays, peakAhead, plainLength, weekChange, weekSentence } from './lib/trend.js';
import { chart, chartHour } from './lib/chart.js';
import { drawChart, drawWhenSeen, runRiver, fillGauges, regroup, rollHeights, rollWhenSeen } from './motion.js';
import { createMap } from './map.js';
import { renderSources } from './sources.js';
import { LINKS, heightSource, levelsSource, origin } from './lib/links.js';
import { evacuationBar, toEvacuation, peakChange } from './lib/evacuation.js';
import { snapshotNotice } from './lib/notice.js';
import { outlookAt } from './lib/outlook.js';
import { fetchSnapshot, savedSnapshot, isNewer } from './lib/load.js';

const RERENDER_EVERY_MS = 60 * 1000;
const REFRESH_EVERY_MS = 10 * 60 * 1000;

const GROUP_LABELS = {
  evacuation: 'En evacuación',
  alert: 'En alerta',
  normal: 'Normales',
  'no-data': 'Sin datos o sin niveles',
};
const BADGES = {
  evacuation: 'badge-error',
  alert: 'badge-warning',
  normal: 'badge-success',
  'no-data': 'badge-dash',
};

const LEGEND = {
  evacuation: 'Evacuación',
  alert: 'Alerta',
  normal: 'Normal',
  'no-data': 'Sin datos',
};

const arrow = (path) =>
  `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
const ARROWS = { up: arrow('M8 14V2.5M3 7.5l5-5 5 5'), down: arrow('M8 2v11.5M3 8.5l5 5 5-5'), flat: arrow('M2 8h12') };

const $ = (id) => document.getElementById(id);

const escapeHtml = (text) =>
  String(text ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

let snapshot = null;
let ranked = [];
const list = { by: 'status', only: 'all', query: '', open: new Set(['evacuation']), stations: new Set() };
let map = null;

let reached = true;
let loading = false;
let triedAt = 0;

// Reads the Snapshot again and again while the page is open. The copy kept on the phone is
// shown when the network fails, or on opening while it takes its time.
async function refresh() {
  if (loading) return;
  loading = true;
  triedAt = Date.now();
  const store = await openStore();
  const useSaved = async () => {
    const saved = snapshot ? null : await savedSnapshot(store);
    if (!saved || snapshot) return;
    reached = false;
    showSnapshot(saved);
  };
  const slow = setTimeout(useSaved, 4000);
  try {
    const next = await fetchSnapshot(fetch, store);
    reached = true;
    if (isNewer(next, snapshot)) showSnapshot(next);
    else renderAge();
  } catch (error) {
    console.error(error);
    reached = false;
    await useSaved();
    if (snapshot) renderAge();
    else showFailure();
  } finally {
    clearTimeout(slow);
    loading = false;
  }
}

const openStore = async () => {
  try {
    return await caches.open('monitor-sar-snapshot');
  } catch {
    return null;
  }
};

const caso = new URLSearchParams(location.search).get('caso');
function showSnapshot(next) {
  const shift = { baja: () => 1, mixto: (i) => (i < 3 ? 1 : 0), falta: (i) => (i < 2 ? null : 0), nada: () => null }[caso];
  if (shift) for (const s of next.stations) { const i = UPSTREAM_IDS.indexOf(s.id); if (i >= 0) { const d = shift(i); s.history = d === null ? [] : s.history.map(([t, h]) => [t, h + d]); } }
  const first = !snapshot;
  snapshot = next;
  ranked = rankStations(snapshot.stations.map((station) => joinSources(station, snapshot.comparison)));
  $('load-error').hidden = true;
  document.querySelector('.overview').hidden = false;
  render();
  showSources();
  if (!first) {
    map?.update(ranked);
    return;
  }
  document.body.classList.add('ready');
  guideDown();
  rollHeights(document.querySelectorAll('.town-now > strong, .town .facts b'));
  runRiver($('river'));
  showMap().catch((error) => console.error(error));
}

function showFailure() {
  $('collected').textContent = 'Sin datos';
  document.querySelector('.overview').hidden = true;
  const box = $('load-error');
  box.textContent = 'No se pudieron cargar los datos. Revisá la conexión: la página vuelve a probar sola.';
  box.hidden = false;
}

// What the person had open stays open.
function showSources() {
  const open = [...$('sources').children].map((source) => source.open);
  $('sources').innerHTML = renderSources(snapshot);
  [...$('sources').children].forEach((source, i) => (source.open = Boolean(open[i])));
  $('fuentes').hidden = false;
}

// How old the Snapshot is, and a strip that stays in sight when it may not be the present.
function renderAge(now = Date.now()) {
  $('collected').innerHTML = `<span title="${formatDateTime(snapshot.collectedAt)}">Actualizado ${formatDataAge(now - Date.parse(snapshot.collectedAt))}</span>`;
  const notice = snapshotNotice(snapshot, now, reached);
  const strip = $('stale');
  strip.hidden = !notice;
  strip.classList.toggle('stale-old', Boolean(notice?.old));
  strip.innerHTML = notice ? `<span class="wrap"><strong>${notice.title}</strong> ${notice.text}</span>` : '';
  document.documentElement.style.setProperty('--strip', `${strip.offsetHeight}px`);
}

function render(now = Date.now()) {
  if (!snapshot) return;
  renderAge(now);
  $('summary').innerHTML = renderSummary(ranked);
  $('counts').innerHTML = renderLegend();
  $('chips').innerHTML = renderChips(ranked);
  $('focus').innerHTML = snapshot.focus.map((town) => renderFocus(town, now)).join('');
  $('next').innerHTML = snapshot.focus.map((town) => renderNext(town, now)).join('');
  $('next').hidden = false;
  rollWhenSeen($('next').children);
  fitChart(now);
  renderComing(now);
  renderGroups(now);
}

const inStatus = (stations, status) => stations.filter((station) => stationStatus(station) === status).length;

// How many Stations are in each status, first thing on the page; each count opens its list.
function renderSummary(stations) {
  return ['evacuation', 'alert', 'normal']
    .map((status) => `<button type="button" class="count status-${status}" data-only="${status}"><span>${statusIcon(status)}<b>${inStatus(stations, status)}</b></span> ${LEGEND[status]}</button>`)
    .join('');
}

const renderLegend = () =>
  STATUSES.map((status) => `<li class="status-${status}">${statusIcon(status)}${status === 'no-data' ? 'Sin datos o sin niveles' : LEGEND[status]}</li>`).join('');

function renderChips(stations) {
  const differ = stations.filter(sourcesDiffer).length;
  return [
    ['all', 'Todas', stations.length],
    ...['evacuation', 'alert', 'normal'].map((status) => [status, LEGEND[status], inStatus(stations, status)]),
    ...(differ ? [['differ', 'INA y Prefectura difieren', differ]] : []),
  ]
    .map(([only, name, count]) => `<button type="button" class="btn chip${only === list.only ? ' btn-primary' : ''}" data-only="${only}" aria-pressed="${only === list.only}">${name} <b>${count}</b></button>`)
    .join('');
}

// The status the sensor's height gives with the levels shown, when it is not the Station's own.
function sensorStatus(station) {
  if (!station.sensor || station.sensor.observedAt <= (station.reading?.observedAt ?? '')) return null;
  const status = levelStatus({ ...station, reading: station.sensor });
  return status === 'no-data' || status === stationStatus(station) ? null : status;
}

function sensorLine(station) {
  const { sensor } = station;
  if (!sensor) return '';
  const status = sensorStatus(station);
  return `<p class="other-levels">Sensor publicado por INA: ${formatMetres(sensor.height)}, el ${formatArgentineTime(sensor.observedAt)}.${status ? ` Estado con esa altura: <b>${LEGEND[status]}</b>.` : ''}</p>`;
}

const narrowed = () => list.query.trim() !== '' || list.only !== 'all';

// One closed group per status, river or province. A search or a filter opens the groups it
// finds something in; clearing it brings back the ones the person had open.
function renderGroups(now = Date.now()) {
  const found = byNearness(ranked.filter((station) => matchesSearch(station, list.query) && matchesOnly(station, list.only)));
  const searching = narrowed();
  const focused = document.activeElement?.closest?.('.group')?.dataset.key;
  const focusedStation = document.activeElement?.matches?.('.station summary') && document.activeElement.closest('.station').dataset.id;

  $('groups').innerHTML = groupStations(found, list.by)
    .map((group) => renderGroup(group, searching || list.open.has(group.key), now))
    .join('');
  if (focused !== undefined) {
    [...$('groups').children].find((el) => el.dataset.key === focused)?.querySelector(focusedStation ? `[data-id="${focusedStation}"] summary` : 'summary')?.focus({ preventScroll: true });
  }
  for (const id of list.stations) drawStation(id, now);

  const { comparison } = snapshot;
  $('unread').hidden = !comparison?.kept;
  $('unread').textContent = comparison?.kept ? `No se puede leer la página de Prefectura desde ${formatWhen(comparison.readAt, now)}. Sus alturas son las últimas que se leyeron, cada una con su hora.` : '';

  const text = searching ? `${found.length} de ${ranked.length} estaciones` : '';
  if ($('shown').textContent !== text) $('shown').textContent = text;
  $('empty').hidden = found.length > 0;
  $('all').hidden = false;
}

function renderGroup({ key, stations, counts }, open, now) {
  const byStatus = list.by === 'status';
  const tally = STATUSES.filter((status) => counts[status])
    .map((status) => `<span class="status-${status}">${statusIcon(status)}${counts[status]}<span class="sr-only"> ${LEGEND[status]}</span></span>`)
    .join('');
  return `
    <details class="collapse collapse-arrow join-item group${byStatus ? ` status-${key}` : ''}" data-key="${escapeHtml(key)}"${open ? ' open' : ''}>
      <summary class="collapse-title">
        <h3>${byStatus ? statusIcon(key) : ''}${escapeHtml(byStatus ? GROUP_LABELS[key] : key)}</h3>
        <span class="tally">${byStatus ? `<b>${stations.length}</b>` : tally}</span>
      </summary>
      <div class="collapse-content">
        <ol class="list stations">${stations.map((station) => renderStation(station, now)).join('')}</ol>
      </div>
    </details>`;
}

const stationById = (id) => ranked.find((station) => station.id === id);

// Marks the one selected button of a joined group.
function press(buttons, selected) {
  for (const button of buttons) {
    button.setAttribute('aria-pressed', String(button === selected));
    button.classList.toggle('btn-primary', button === selected);
  }
}

const badge = (station) => {
  const status = stationStatus(station);
  return `<span class="badge ${BADGES[status]}">${escapeHtml(statusLabel(station))}</span>`;
};

function renderFocus(town, now) {
  const station = stationById(town.id);
  if (!station) return '';
  const { reading } = station;
  const next = peakAhead(town.forecast, now);
  const old = reading && isOldReading(reading, now);
  const age = old ? formatDataAge(now - Date.parse(reading.observedAt)) : '';
  return `
    <article class="card town ${old ? 'town-old' : `status-${stationStatus(station)}`}">
      <header class="town-now" style="--phase:${-(now % 36000)}ms">
        <div>
          <h2 class="card-title">${escapeHtml(station.name)}</h2>
          <span class="badge">${old ? `Medido ${age}` : statusIcon(stationStatus(station)) + (stationStatus(station) === 'evacuation' ? 'Nivel de evacuación' : escapeHtml(statusLabel(station)))}</span>
        </div>
        <strong>${reading ? formatMetres(reading.height) : '—'}</strong>
        ${reading ? `<p class="measured">Medido ${formatWhen(reading.observedAt, now)}, ${sourceLinked(station)}</p>` : ''}
        <p>${toEvacuation(station, now) ?? ''}</p>
        ${renderBar(station, now)}
      </header>
      <div class="card-body">
        ${factList([
          ...stationFacts(station, now, { levels: levelsArrow(station) }),
          ...(next ? [['Máxima en 24 h, modelo de INA', `<b>${formatMetres(next.middle)}</b><br>${next.low === null || next.high === null ? 'Rango: sin dato' : `Rango: ${plain(next.low)} a ${formatMetres(next.high)}`}<br>${formatWhen(next.at, now)}`]] : []),
        ])}
        ${sourcesNote(station)}
        <h3 id="chart-title">Altura medida y modelo de INA</h3>
        <div class="chart-box" id="chart-box"></div>
        ${chartKey(town, true)}
        <p class="other-levels"><a class="link link-primary" href="#fuentes">Ver fuentes</a></p>
      </div>
    </article>`;
}

// The bar from 0 to the Evacuation level. Its figures are also written, so it is only drawn.
function renderBar(station, now) {
  const bar = evacuationBar(station, now);
  if (!bar) return '';
  const { peak24h, alertLevel, evacuationLevel, reading } = station;
  return `
    <div class="bar" aria-hidden="true">
      ${bar.alert === null ? '' : `<p class="bar-over" style="right:${(100 - bar.alert).toFixed(2)}%">Nivel de alerta ${plain(alertLevel)}<i></i></p>`}
      <div class="bar-track">
        ${bar.alert === null ? '' : `<span class="bar-alert" style="left:${bar.alert.toFixed(2)}%"></span>`}
        <span class="bar-water" style="width:${bar.water.toFixed(2)}%">${bar.water > 32 ? `${bar.old ? 'Medido' : 'Ahora'} ${plain(reading.height)}` : ''}</span>
      </div>
      <p class="bar-ends"><span>0</span><span>Nivel de evacuación ${plain(evacuationLevel)}</span></p>
    </div>
    ${
      bar.old
        ? '<p class="bar-note">Es la última altura que hay: no muestra la situación actual</p>'
        : !Number.isFinite(peak24h?.change)
          ? ''
          : `<p>${peakChange(peak24h)}</p>
             <p class="bar-note"><span>Máxima de 24 h: ${formatMetres(peak24h.height)}${atHour(peak24h.at, now)}</span> <span>24 h anteriores: ${formatMetres(peak24h.height - peak24h.change).replace(' ', '&nbsp;')}${atHour(peak24h.beforeAt, now)}</span></p>`
    }`;
}

const atHour = (at, now) => (at ? `, ${formatWhen(at, now)}` : '');

const swatch = (name) => `<svg viewBox="0 0 26 12" width="26" height="12" aria-hidden="true">${name === 'range' ? '<rect class="chart-range" width="26" height="12"/>' : `<path class="chart-${name}" d="M2 6H24"/>`}</svg>`;

// In the Focus each line also leads to its source.
function chartKey({ id, forecast }, linked = false) {
  const { sensor } = INA_SOURCES[id];
  const keys = [
    ['line', linked ? origin({ publisher: 'el INA', href: LINKS.sensor(sensor) }, 'las alturas medidas', 'Medido') : 'Medido'],
    ...(forecast ? [['model', linked ? `Modelo de ${origin(forecastSource(id), 'los valores del modelo', 'INA')}` : 'Modelo de INA'], ['range', 'Rango posible']] : []),
  ];
  return `<ul class="chart-key">${keys.map(([name, text]) => `<li>${swatch(name)}<span>${text}</span></li>`).join('')}</ul>`;
}

// The chart is drawn for the width it has, so its text never shrinks or grows.
function fitChart(now = Date.now()) {
  const box = $('chart-box');
  const town = snapshot?.focus[0];
  const station = town && stationById(town.id);
  if (!box || !station) return;
  const { alertLevel, evacuationLevel } = station;
  drawInto(box, { ...town, alertLevel, evacuationLevel }, now);
  drawWhenSeen(box);
}

// A chart in its box, to be read hour by hour with a finger or the mouse.
function drawInto(box, subject, now) {
  const width = Math.round(box.clientWidth);
  box.innerHTML = `${chart(subject, now, width)}<span class="chart-read" aria-hidden="true" hidden></span>`;
  box.hidden = !box.querySelector('.chart');
  const read = box.querySelector('.chart-read');
  box.onpointermove = box.onpointerdown = (event) => {
    const hour = chartHour(subject, now, width, event.clientX - box.getBoundingClientRect().left);
    if (!hour) return;
    read.hidden = false;
    box.classList.add('reading');
    read.innerHTML = [
      formatWhen(hour.at, now),
      hour.measured === null ? '' : `Medido <b>${formatMetres(hour.measured)}</b>`,
      hour.model === null ? '' : `Modelo de INA <b>${formatMetres(hour.model)}</b>`,
      hour.low === null || hour.high === null ? '' : `Rango ${plain(hour.low)} a ${formatMetres(hour.high)}`,
    ].filter(Boolean).map((text) => `<span>${text}</span>`).join('');
    box.style.setProperty('--x', `${hour.x}px`);
    box.style.setProperty('--y', `${hour.y}px`);
    box.style.setProperty('--shift', `${(-100 * hour.x) / width}%`);
  };
  box.onpointerleave = () => {
    read.hidden = true;
    box.classList.remove('reading');
  };
  box.classList.remove('reading');
}

const forecastSource = (id) => ({ publisher: 'el INA', href: LINKS.forecast(INA_SOURCES[id].model, INA_SOURCES[id].forecast) });

// Two tables side by side, each as its source publishes it. The page adds no reading of
// its own: whether a height is an alert to come is for those who use it to say.
function renderNext(town, now) {
  return stationById(town.id) ? forecastTable(town, now) + rainTable(town.rain) : '';
}

const panel = (title, source, head, rows) => `
  <div class="stat">
    <h3>${title}</h3>
    <p class="stat-desc">${source}</p>
    ${
      rows.length
        ? `<table class="table table-sm">
             <thead><tr>${head.map((cell) => `<th scope="col">${cell}</th>`).join('')}</tr></thead>
             <tbody>${rows.map(([first, ...rest]) => `<tr><th scope="row">${first}</th>${rest.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody>
           </table>`
        : '<p>Sin datos en esta actualización.</p>'
    }
  </div>`;

const plain = (height) => formatMetres(height).replace(' m', '');
const capital = (text) => text[0].toUpperCase() + text.slice(1);

function forecastTable({ id, forecast }, now) {
  const rows = forecastDays(forecast, now).map(({ at, middle, low, high }) => [
    capital(formatDay(at)),
    `<b>${formatMetres(middle)}</b>`,
    formatArgentineTime(at).slice(6),
    low === null || high === null ? '—' : `${plain(low)} a ${formatMetres(high)}`,
  ]);
  return panel(
    `Pronóstico de ${origin(forecastSource(id), 'el pronóstico de altura', 'altura')}`,
    `Resultado de un modelo de INA, no una medición${forecast ? `. Emitido el ${formatArgentineTime(forecast.madeAt)}` : ''}`,
    ['Día', 'Máxima', 'Hora', 'Rango posible'],
    rows,
  );
}

const MODELS = { ecmwf_ifs025: 'ECMWF', gfs_seamless: 'GFS', icon_seamless: 'ICON' };

function rainTable(rain) {
  const rows = [['24 h', rain?.mm24], ['48 h', rain?.mm48], ['72 h', rain?.mm72]]
    .filter(([, range]) => range)
    .map(([period, [low, high]]) => [period, `<b>${low} mm</b>`, `<b>${high} mm</b>`]);
  const models = Object.entries(rain?.byModel ?? {}).filter(([, totals]) => totals.some((mm) => mm !== null)).map(([model]) => MODELS[model]);
  const source = `${rows.length ? `Desde el ${formatArgentineTime(snapshot.collectedAt)}. Menor y mayor de ${models.join(', ')}. ` : ''}Datos de <a class="link link-primary" href="${LINKS.openMeteoLicence}" target="_blank" rel="noopener">Open-Meteo.com</a> (CC BY 4.0)`;
  const title = `Lluvia prevista ${origin({ publisher: 'Open-Meteo', href: LINKS.openMeteo }, 'el pronóstico de lluvia', 'acumulada')}`;
  return panel(title, source, ['Primeras', 'Mínima', 'Máxima'], rows);
}

// "+0,30 m" or "−0,62 m".
const signed = (change) =>
  !Number.isFinite(change) ? 'Sin dato' : `${change > 0 ? '+' : change < 0 ? '−' : ''}${formatMetres(Math.abs(change))}`;

// What comes down the Paraná: the answer first, then town by town until Zárate. What the Río de
// la Plata pushes up goes apart, since it is another cause and is told over a day, not a week.
function renderComing(now) {
  const upstream = UPSTREAM_IDS.map(stationById).filter(Boolean).map((station) => [station, weekChange(station, now)]);
  const zarate = stationById(ZARATE);
  const changes = upstream.map(([, change]) => change);
  const directions = new Set(changes.map(changeDirection).filter(Boolean));

  $('answer').innerHTML = `
    ${directions.size === 1 ? wayMark([...directions][0]) : ''}
    <p><strong>${weekSentence(changes)}</strong> Cuánto puede cambiar en Zárate lo dice el <a class="link link-primary" href="#next">pronóstico</a>.</p>`;
  const outlook = outlookAt(caso === 'baja' ? Date.parse('2027-01-18T03:00:00Z') : now);
  $('outlook').hidden = !outlook;
  if (outlook) {
    const [, source, last] = /^(.*\s)(\S+)$/.exec(outlook.source);
    $('outlook').innerHTML = `<strong>${outlook.text}</strong> <small>${source}${origin({ publisher: 'el INA', href: outlook.href }, 'el informe diario', last)}</small>`;
  }
  $('river').innerHTML = upstream.map(([station, change]) => renderStop(station, change)).join('') + (zarate ? renderArrival(zarate) : '');

  const peak = stationById(DOWNSTREAM_ID)?.peak24h;
  $('below').innerHTML = `
    <h3>Zárate también puede subir desde abajo</h3>
    <p>Con sudestada, el Río de la Plata empuja agua hacia Zárate. ${
      peak ? `En San Fernando, la máxima de las últimas 24 horas fue ${peak.change ? `<b>${plainLength(peak.change)} más ${peak.change > 0 ? 'alta' : 'baja'}</b> que` : 'igual a'} la del día anterior.` : ''
    }</p>`;
  $('coming').hidden = false;
}

const wayMark = (direction) => `<span class="way way-${direction}">${ARROWS[direction]}</span>`;
const WEEK = { up: 'Subió', down: 'Bajó', flat: 'Igual' };

function renderStop(station, change) {
  const direction = changeDirection(change);
  const status = stationStatus(station);
  return `
    <li class="stop status-${status}">
      <span class="stop-band"></span>
      <span class="stop-mark">${statusIcon(status)}</span>
      <span class="stop-name">
        <strong>${escapeHtml(station.name)}</strong>
        ${escapeHtml(statusLabel(station))}
      </span>
      <span class="stop-change">${
        direction ? `${wayMark(direction)}<span>${WEEK[direction]}${change ? ` <b>${plainLength(change)}</b>` : ''}</span>` : '<span>Sin dato de hace una semana</span>'
      }</span>
    </li>`;
}

function renderArrival(station) {
  const status = stationStatus(station);
  return `
    <li class="stop stop-here status-${status}">
      <span class="stop-band"></span>
      <span class="stop-mark">${statusIcon(status)}</span>
      <span class="arrival">
        <span class="stop-name"><strong>${escapeHtml(station.name)}</strong> ${escapeHtml(statusLabel(station))}</span>
        ${station.reading ? `<span class="arrival-height">Ahora <b>${formatMetres(station.reading.height)}</b></span>` : ''}
      </span>
    </li>`;
}

// The levels INA publishes, where they are not Prefectura's, and the status they give. The
// map marks the Stations where that status is another one.
function sourcesNote({ id, ina, prefectura, sameLevels, differs, levelsFrom }) {
  if (!prefectura || sameLevels) return '';
  const pair = ({ alertLevel, evacuationLevel }) => `alerta ${formatMetres(alertLevel)}, evacuación ${formatMetres(evacuationLevel)}`;
  const none = ({ alertLevel, evacuationLevel }) => alertLevel === null && evacuationLevel === null;
  const [name, other] = levelsFrom === 'INA' ? ['Prefectura', prefectura] : ['INA', ina];
  if (none(other)) return '';
  const status = differs ? ` Estado con esos niveles: <b>${LEGEND[other.status]}</b>.${id === ZARATE ? '' : ' Se muestra el más grave.'}` : '';
  return `<p class="other-levels">Niveles de ${name}: ${pair(other)}.${status}</p>`;
}

// Who publishes the height shown.
const sourceName = ({ reading, fromSensor }) =>
  reading.source === 'Prefectura' ? 'Prefectura' : fromSensor ? 'sensor publicado por INA' : 'INA';

// The publisher with the arrow that opens the height at its page. One for each Station.
function sourceLinked(station) {
  const name = sourceName(station);
  const last = name.split(' ').at(-1);
  return `${name.slice(0, -last.length)}${origin(heightSource(station), `la altura de ${station.name}`, last)}`;
}

const levelsArrow = (station) => origin(levelsSource(station), `los niveles de ${station.name}`);

// Between two daily Readings on these rivers the tide moves as much as a flood.
const TIDAL = ['RIODELAPLATA', 'LUJAN', 'PARANADELASPALMAS', 'PARANAGUAZU', 'CHANA', 'LATINTA'];

// The same rows in the same order for every Station, on the map and on the Focus card, so
// they can be compared. The Focus says its height's source above and leads to its levels here.
const stationFacts = (station, now, { levels = '' } = {}) => [
  ['Nivel de alerta', levelFact(station.alertLevel, station)],
  ['Nivel de evacuación', levelFact(station.evacuationLevel, station) + levels],
  station.peak24h
    ? ['Variación de la máxima de 24 h', signed(station.peak24h.change)]
    : ['Variación en 24 h', `${signed(station.change24h)}${changeUntil(station)}`],
  ['Medido', station.reading ? `${measured(station.reading, now)}<br><small>${levels ? sourceName(station) : sourceLinked(station)}</small>${station.reading.source === 'Prefectura' ? unread(station, now) : ''}` : '—'],
  ...(station.prefectura?.reading && station.reading.source !== 'Prefectura'
    ? [['Última altura de Prefectura', `${formatMetres(station.prefectura.reading.height)}<br>${measured(station.prefectura.reading, now)}${unread(station, now)}`]]
    : []),
];

const measured = (reading, now) => `${formatWhen(reading.observedAt, now)}<br>${formatDataAge(now - Date.parse(reading.observedAt))}`;

// A height can be the last one its source published, however many days ago, or the last one the
// page could read. Only the second is told, beside Prefectura's heights.
const unread = ({ prefectura }, now) =>
  prefectura?.unreadSince ? `<br><small>No se puede leer Prefectura desde ${formatWhen(prefectura.unreadSince, now)}</small>` : '';

const levelFact = (level, { levelsFrom }) => (level == null ? 'No publica' : `${formatMetres(level)} <small>${levelsFrom}</small>`);

// INA's change ends at INA's own Reading, often hours before the height shown.
const changeUntil = ({ reading, ina, change24h }) =>
  Number.isFinite(change24h) && reading?.source === 'Prefectura' && ina.reading?.observedAt !== reading.observedAt
    ? `<br><small>hasta el ${formatArgentineTime(ina.reading.observedAt)}, INA</small>`
    : '';

const factList = (rows) => `<dl class="facts">${rows.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl>`;

function renderPopup(station) {
  const { reading } = station;
  const now = Date.now();
  const tidal = !station.peak24h && Number.isFinite(station.change24h) && TIDAL.includes(station.river);
  const place = [riverName(station.river), provinceName(station.province)].filter(Boolean).join(' · ');
  const height = ['Altura', `<b>${reading ? formatMetres(reading.height) : 'Sin lectura'}</b>`];
  return `
    <div class="popup">
      <h3>${escapeHtml(station.name)}</h3>
      <p>${escapeHtml(place)}</p>
      ${badge(station)}
      ${factList([height, ...stationFacts(station, now)])}
      ${tidal ? '<p class="other-levels">Variación entre dos lecturas sueltas: incluye la marea.</p>' : ''}
      ${sensorLine(station)}
      ${sourcesNote(station)}
      <button type="button" class="btn btn-sm" data-list="${station.id}">Ver en la lista</button>
    </div>`;
}

async function showMap() {
  map = await createMap($('map'), ranked, renderPopup);
  const buttons = document.querySelectorAll('[data-view]');
  for (const button of buttons) {
    button.addEventListener('click', () => {
      map.show(button.dataset.view);
      press(buttons, button);
    });
  }
}

// Says that a row opens, and once open that it closes; styles.css shows one of the two.
const SEE_MORE = '<span class="see-more"><span class="when-closed">Ver más</span><span class="when-open">Ver menos</span><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6l5 5 5-5"/></svg></span>';

// One Station: its bar, and once pressed its last seven days and the rest of what is known.
function renderStation(station, now) {
  const { id, reading } = station;
  const status = stationStatus(station);
  const province = provinceName(station.province);
  const change = station.peak24h ? station.peak24h.change : station.change24h;
  const direction = changeDirection(change);
  const levels = [
    station.alertLevel == null ? '' : `Alerta ${plain(station.alertLevel)}`,
    station.evacuationLevel == null ? '' : `Evacuación ${plain(station.evacuationLevel)}`,
  ].filter(Boolean).join(' · ');
  return `
    <li class="station status-${status}" data-id="${id}">
      <details${list.stations.has(id) ? ' open' : ''}>
        <summary>
          <span class="station-name"><strong>${escapeHtml(station.name)}</strong> ${escapeHtml(province ?? '')}${list.by === 'status' ? '' : ` ${badge(station)}`}</span>
          <span class="station-trend"><span aria-hidden="true">${direction ? ARROWS[direction] : ''}${direction === null ? '' : change === 0 ? 'igual' : plain(Math.abs(change))}</span><span class="sr-only">${changeText(change, '24 h')}</span>${direction === null ? '' : trendNote(station, now)}</span>
          ${renderLevel(station)}
          <span class="station-foot">
            <span>${levels || 'Sin niveles publicados'}</span>
            <span>${reading ? `${formatWhen(reading.observedAt, now)}, ${sourceName(station)}` : 'Sin lectura reciente'}</span>
            ${SEE_MORE}
          </span>
          ${station.differs ? sourcesNote(station) : ''}
        </summary>
        <div class="station-more">${list.stations.has(id) ? renderMore(station, now) : ''}</div>
      </details>
    </li>`;
}

// The change is worked out from INA's Readings, often hours older than the height shown, so it
// says up to when; where there is a tide it is between two 24-hour maxima.
const trendNote = (station, now) =>
  station.peak24h ? '<small>máxima de 24 h</small>' : changeUntil(station) ? `<small>${untilIna(station, now)}</small>` : '';

const untilIna = ({ ina }, now) => `hasta ${formatWhen(ina.reading.observedAt, now)}`;

function renderLevel(station) {
  const bar = gauge(station);
  const height = station.reading ? formatMetres(station.reading.height) : '';
  if (!bar) return `<span class="level level-none">${height || '—'}</span>`;
  const inside = bar.water > 26;
  return `
    <span class="level${bar.above ? ' level-above' : ''}">
      <span class="level-water" style="width:${bar.water.toFixed(2)}%">${inside ? height : ''}</span>
      ${inside ? '' : `<span class="level-beside" style="left:${bar.water.toFixed(2)}%">${height}</span>`}
      ${bar.alert === null ? '' : `<i class="level-alert" style="left:${bar.alert.toFixed(2)}%"></i>`}
      <i class="level-evacuation" style="left:${EVACUATION_AT}%"></i>
    </span>`;
}

function renderMore(station, now) {
  const { reading, change7d } = station;
  const river = riverName(station.river);
  const town = snapshot.focus.find(({ id }) => id === station.id);
  const facts = [
    river ? `Río: ${escapeHtml(river)}` : '',
    distanceToLevel(station) ?? '',
    Number.isFinite(change7d) ? changeText(change7d, '7 días') + (Number.isFinite(station.change24h) && changeUntil(station) ? `, ${untilIna(station, now)}` : '') : '',
    reading ? `Medido ${formatDataAge(now - Date.parse(reading.observedAt))}, ${sourceLinked(station)}` : '',
  ].filter(Boolean);
  return `
    <h5>${town ? 'Altura medida y modelo de INA' : 'Últimos 7 días'}</h5>
    <div class="chart-box" data-chart="${station.id}"></div>
    ${town ? chartKey(town) : ''}
    <p class="station-facts">${facts.map((fact) => `<span>${fact}</span>`).join('')}</p>
    ${sensorLine(station)}
    ${station.differs ? '' : sourcesNote(station)}
    ${station.position ? `<button type="button" class="btn btn-sm" data-map="${station.id}">Ver en el mapa</button>` : ''}`;
}

// The Focus has its sensor and INA's model; the others, their Readings up to the one shown.
function stationChart(station) {
  const { id, alertLevel, evacuationLevel, reading, otherScale } = station;
  const town = snapshot.focus.find((focus) => focus.id === id);
  if (town) return { ...town, alertLevel, evacuationLevel };
  const history = otherScale ? [] : [...(station.history ?? [])];
  for (const own of [station.prefectura?.reading, reading]) {
    const at = own && Date.parse(own.observedAt) / 1000;
    if (own && !(history.at(-1)?.[0] >= at)) history.push([at, own.height]);
  }
  return { history, alertLevel, evacuationLevel, fitted: true };
}

function drawStation(id, now = Date.now()) {
  const box = $('groups').querySelector(`[data-chart="${id}"]`);
  if (!box?.clientWidth) return null;
  drawInto(box, stationChart(stationById(id)), now);
  if (!box.hidden) return box;
  box.hidden = false;
  box.innerHTML = '<p class="no-chart">Sin lecturas suficientes para el gráfico.</p>';
  box.onpointermove = box.onpointerdown = box.onpointerleave = null;
  return null;
}

// The gauges fill when a person opens a group, not when the list is drawn again.
$('groups').addEventListener('click', ({ target }) => {
  const group = target.closest('.group > summary')?.parentElement;
  if (group && !group.open) requestAnimationFrame(() => fillGauges(group));
});
// "toggle" does not bubble, so it is caught on the way down.
$('groups').addEventListener(
  'toggle',
  ({ target }) => {
    const row = target.closest('.station');
    if (row) {
      toggleStation(row, target.open);
      return;
    }
    // A chart has no width while its group is closed.
    if (target.open) for (const id of list.stations) drawStation(id);
    if (narrowed()) return;
    if (target.open) list.open.add(target.dataset.key);
    else list.open.delete(target.dataset.key);
  },
  true,
);
function toggleStation(row, open) {
  const id = Number(row.dataset.id);
  if (list.stations.has(id) === open) return;
  if (!open) {
    list.stations.delete(id);
    return;
  }
  list.stations.add(id);
  row.querySelector('.station-more').innerHTML = renderMore(stationById(id), Date.now());
  const box = drawStation(id);
  if (box) drawChart(box);
}

for (const button of document.querySelectorAll('[data-by]')) {
  button.addEventListener('click', () => {
    list.by = button.dataset.by;
    list.open.clear();
    press(document.querySelectorAll('[data-by]'), button);
    if (!snapshot) return;
    renderGroups();
    regroup($('groups'));
  });
}
$('search').addEventListener('input', (event) => {
  list.query = event.target.value;
  if (snapshot) renderGroups();
});
$('clear').addEventListener('click', () => {
  $('search').value = '';
  list.query = '';
  showOnly('all');
  $('search').focus();
});

function showOnly(only) {
  list.only = only;
  $('chips').innerHTML = renderChips(ranked);
  renderGroups();
}

// The counts at the top, the chips, and the way from the map to the list and back.
document.addEventListener('click', ({ target }) => {
  const { only, list: listId, map: mapId } = target.closest('[data-only], [data-list], [data-map]')?.dataset ?? {};
  if (only) {
    const fromTop = Boolean(target.closest('#summary'));
    if (fromTop) {
      $('search').value = '';
      list.query = '';
    }
    showOnly(only);
    if (fromTop) $('all').scrollIntoView();
    else $('chips').querySelector(`[data-only="${only}"]`).focus();
  }
  if (listId) {
    $('search').value = '';
    list.query = '';
    const station = stationById(Number(listId));
    list.stations.add(station.id);
    showOnly(stationStatus(station) === 'no-data' ? 'all' : stationStatus(station));
    const row = $('groups').querySelector(`[data-id="${listId}"]`);
    row.closest('.group').open = true;
    drawStation(station.id);
    row.classList.add('found');
    row.scrollIntoView({ block: 'center' });
  }
  if (mapId && map) {
    document.querySelector('.map-section').scrollIntoView();
    map.open(Number(mapId));
  }
});

// On a phone an arrow leads from the figures to the chart and from the chart to the map. It
// leaves once the map is in view: from there on the person needs no guide.
function guideDown() {
  const more = $('more');
  const section = document.querySelector('.map-section');
  if (!more || !section) return;
  const top = (el) => el.getBoundingClientRect().top;
  // Beyond where a jump leaves it, which is under the strip of old data when there is one.
  const chartAhead = () => $('chart-title') && top($('chart-title')) > $('stale').offsetHeight + 60;
  const update = () => {
    more.hidden = top(section) < innerHeight * 0.4;
    more.setAttribute('aria-label', chartAhead() ? 'Bajar al gráfico' : 'Bajar al mapa');
  };
  more.onclick = () => (chartAhead() ? $('chart-title') : section).scrollIntoView();
  if (!more.dataset.ready) {
    more.dataset.ready = 'yes';
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
  }
  update();
}

let fitted = innerWidth;
addEventListener('resize', () => {
  if (fitted === innerWidth) return;
  fitted = innerWidth;
  fitChart();
  for (const id of list.stations) drawStation(id);
});

refresh();
// A phone stops these clocks while the page is hidden, so coming back asks again too.
setInterval(() => {
  render();
  if (!reached || Date.now() - triedAt >= REFRESH_EVERY_MS) refresh();
}, RERENDER_EVERY_MS);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  render();
  if (!reached || Date.now() - triedAt >= RERENDER_EVERY_MS) refresh();
});
addEventListener('online', refresh);

