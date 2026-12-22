// The map of the Corridor with one marker per Station. Leaflet is loaded as a
// classic script (vendor/leaflet) and read from window.L.

import { stationStatus, statusLabel } from './lib/status.js';
import { CORRIDOR_BOUNDS } from './lib/corridor.js';
import { statusIcon, clockIcon, forecastIcon } from './lib/icons.js';
import { isReadingOld, dataAgeMs } from './lib/age.js';
import { formatMetres, formatDataAge } from './lib/format.js';
import { escapeHtml } from './lib/html.js';
import { trendHtml } from './lib/trend-html.js';
import { forecastMarkHtml } from './lib/forecast-html.js';
import { forecastMark } from './lib/forecast.js';
import { LEVELS, inForceNow } from './lib/notices.js';
import { formatArgentineTime } from './lib/format.js';
import { RAIN_CLASSES, rainClass } from './lib/rain.js';
import { settlementCentre, settlementOutlines } from './lib/renabap.js';
import { IGN_MAX_FEATURES, IGN_OWS, ignFeaturesUrl, parseFacilities, parseTowns } from './lib/ign.js';

const L = window.L;

const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_CREDIT =
  '© <a href="https://www.openstreetmap.org/copyright">colaboradores de OpenStreetMap</a>';

export function createStationMap(element, { onSelect }) {
  const map = L.map(element, { zoomControl: true, attributionControl: true });
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  // The credits line wraps on a phone; the panels on the left sit above it.
  const credits = map.attributionControl.getContainer();
  new ResizeObserver(() => element.style.setProperty('--credits-height', `${credits.offsetHeight}px`)).observe(credits);
  // A map created while hidden (the phone's list view) has no size, so it is
  // framed on the Corridor the first time it is shown.
  map.setView([-30, -58], 5);
  let framed = false;
  function frameCorridor() {
    if (framed || map.getSize().x === 0) return;
    map.fitBounds(CORRIDOR_BOUNDS);
    framed = true;
  }
  frameCorridor();
  const baseMap = L.tileLayer(OSM_TILES, { maxZoom: 18, attribution: OSM_CREDIT }).addTo(map);

  // Map images come straight from their sources and need signal; when they
  // cannot load, a short message says which, instead of an empty map.
  const unavailable = createUnavailableNotice(map);
  unavailable.watch(baseMap, 'el mapa base');

  // Station markers sit above every area layer.
  map.createPane('notices').style.zIndex = 390;

  // Overlays the Coordinator can switch on and off.
  const layerControl = L.control.layers(null, {}, { collapsed: true, position: 'topright' }).addTo(map);
  const legends = new Map();
  function addOverlay(layer, name, { on = true, legend = null } = {}) {
    layerControl.addOverlay(layer, name);
    if (legend) legends.set(layer, legend);
    if (on) layer.addTo(map);
    else if (legend) legend.remove();
    return layer;
  }
  map.on('overlayadd', (e) => legends.get(e.layer)?.addTo(map));
  map.on('overlayremove', (e) => legends.get(e.layer)?.remove());

  // CONAE's daily Flood extent, loaded straight from CONAE (ADR 0003).
  const flood = createFloodLayer(map);
  addOverlay(flood.layer, 'Agua en superficie (CONAE)', { legend: flood.panel });
  unavailable.watch(flood.layer, 'el agua en superficie de CONAE');

  // Copernicus GFM's Sentinel-1 radar Flood extent, off by default: sharper
  // and sees through cloud, but the satellite passes only every few days.
  const radar = createRadarLayer(map);
  addOverlay(radar.layer, 'Agua en superficie (radar Sentinel-1)', { on: false, legend: radar.panel });
  unavailable.watch(radar.water, 'el agua por radar', radar.layer);

  // Rain forecast from a model, off by default (ADR 0007). Under the SMN
  // areas so their outlines stay readable.
  map.createPane('rain').style.zIndex = 380;
  const rain = createRainLayer(map);
  addOverlay(rain.layer, 'Lluvia pronosticada (modelo)', { on: false, legend: rain.panel });

  // IGN reference layers: health facilities, main roads and towns. All start
  // off and load nothing until switched on.
  map.createPane('reference').style.zIndex = 395;
  createIgnLayers(map, addOverlay, unavailable);

  // Renabap's Settlements, from a file prepared once; off by default.
  map.createPane('settlements').style.zIndex = 385;
  const settlements = createSettlementLayer(map);
  addOverlay(settlements.layer, 'Barrios populares (Renabap 2023)', { on: false, legend: settlements.key });

  // SMN Warnings and Short-term notices.
  const noticeLayer = L.layerGroup();
  addOverlay(noticeLayer, 'Alertas y avisos del SMN', { legend: noticeLegend() });
  let shownNotices = [];
  let selectedNotice = null;

  const markers = new Map();
  let selectedId = null;

  function update(rankedStations, now) {
    const reopenPopup = markers.get(selectedId)?.isPopupOpen() ?? false;
    for (const marker of markers.values()) marker.remove();
    markers.clear();
    // Worst first in the list means drawn last on the map, so it sits on top.
    rankedStations.forEach((station, index) => {
      if (!station.position) return;
      const status = stationStatus(station);
      const old = isReadingOld(station.reading, now);
      const rising = Boolean(forecastMark(station, now));
      const label =
        `${station.name}: ${statusLabel(station)}` +
        `${old ? ', dato viejo' : ''}${rising ? ', pronóstico de superar un nivel' : ''}`;
      const marker = L.marker([station.position.lat, station.position.lon], {
        icon: markerIcon(status, old, rising, station.id === selectedId),
        title: label,
        alt: label,
        keyboard: true,
        riseOnHover: true,
        zIndexOffset: (rankedStations.length - index) * 10,
      });
      marker.bindPopup(() => popupHtml(station, now), { maxWidth: 260 });
      marker.on('click', () => onSelect(station.id, 'map'));
      marker.addTo(map);
      markers.set(station.id, marker);
    });
    if (reopenPopup) markers.get(selectedId)?.openPopup();
  }

  function select(id, { pan = false } = {}) {
    if (pan) framed = true; // panning to a Station replaces the first framing
    const previous = markers.get(selectedId);
    if (previous) previous.setIcon(markerIcon(...iconStateOf(previous), false));
    selectedId = id;
    const marker = markers.get(id);
    if (!marker) return;
    marker.setIcon(markerIcon(...iconStateOf(marker), true));
    if (pan) map.setView(marker.getLatLng(), Math.max(map.getZoom(), 9));
    marker.openPopup();
  }

  function drawNotices(notices, now) {
    shownNotices = notices;
    noticeLayer.clearLayers();
    // Upcoming ones stay off the map unless chosen from the list.
    const drawn = notices.filter((n) => n.now || n.index === selectedNotice);
    // Yellow first, red last, so the worst sits on top.
    const order = { yellow: 0, orange: 1, red: 2 };
    drawn
      .slice()
      .sort((a, b) => order[a.level] - order[b.level])
      .forEach((notice) => {
        const selected = notice.index === selectedNotice;
        const polygon = L.polygon(notice.polygons, { ...noticeStyle(notice.level, selected), pane: 'notices' });
        polygon.bindTooltip(noticeTooltip(notice, now), { sticky: true });
        polygon.addTo(noticeLayer);
      });
  }

  function focusNotice(index, now) {
    selectedNotice = index;
    drawNotices(shownNotices, now);
    const notice = shownNotices.find((n) => n.index === index);
    if (!notice) return;
    if (!map.hasLayer(noticeLayer)) noticeLayer.addTo(map);
    framed = true;
    map.fitBounds(L.latLngBounds(notice.polygons.flat()), { padding: [24, 24], maxZoom: 9 });
  }

  return {
    update,
    select,
    setFloodDays: flood.setDays,
    setRadarPasses: radar.setPasses,
    setRain: rain.setRain,
    drawNotices,
    focusNotice,
    addOverlay,
    map,
    // After the map was hidden (phone list view) its size and any open popup
    // must be measured again.
    resize: () => {
      map.invalidateSize();
      frameCorridor();
      const marker = markers.get(selectedId);
      if (marker?.isPopupOpen()) marker.getPopup().update();
    },
  };
}

function iconStateOf(marker) {
  const { status, old, rising } = marker.options.icon.options;
  return [status, old, rising];
}

// An Old Reading adds a clock to the marker; a "forecast to exceed" mark adds
// an upward arrow.
function markerIcon(status, old, rising, selected) {
  const icon = L.divIcon({
    className: `station-marker status-${status}${old ? ' is-old' : ''}${selected ? ' is-selected' : ''}`,
    html:
      statusIcon(status) +
      (old ? `<span class="marker-clock">${clockIcon}</span>` : '') +
      (rising ? `<span class="marker-forecast">${forecastIcon}</span>` : ''),
    iconSize: selected ? [40, 40] : [30, 30],
    popupAnchor: [0, selected ? -18 : -13],
  });
  icon.options.status = status;
  icon.options.old = old;
  icon.options.rising = rising;
  return icon;
}

function popupHtml(station, now) {
  const reading = station.reading;
  return `
    <div class="popup status-${stationStatus(station)}">
      <strong class="popup-name">${escapeHtml(station.name)}</strong>
      <span class="popup-status">${statusIcon(stationStatus(station))} ${escapeHtml(statusLabel(station))}</span>
      ${
        reading
          ? `<span class="popup-reading">${formatMetres(reading.height)} · ${formatDataAge(dataAgeMs(reading, now))}</span>`
          : '<span class="popup-reading">Sin lectura reciente</span>'
      }
      ${trendHtml(station)}
      ${forecastMarkHtml(station, now)}
      ${isReadingOld(reading, now) ? `<span class="old-tag">${clockIcon} Dato viejo</span>` : ''}
      <button type="button" class="popup-detail" data-action="open-detail" data-id="${station.id}">Ver detalle</button>
    </div>`;
}

// SMN's colours, with a line pattern per level so the level never rests on
// colour alone: yellow dotted, orange dashed, red solid and thick.
const NOTICE_LINES = {
  yellow: { dashArray: '2 6', weight: 2 },
  orange: { dashArray: '10 5', weight: 3 },
  red: { dashArray: null, weight: 4 },
};

function noticeStyle(level, selected) {
  return {
    color: level === 'yellow' ? '#8a7500' : level === 'orange' ? '#a35400' : '#8f0000',
    fillColor: LEVELS[level].colour,
    fillOpacity: selected ? 0.45 : 0.28,
    ...NOTICE_LINES[level],
    weight: NOTICE_LINES[level].weight + (selected ? 2 : 0),
  };
}

function noticeTooltip(notice, now) {
  const kind = notice.kind === 'warning' ? 'Alerta' : 'Aviso a corto plazo';
  const when = inForceNow(notice, now)
    ? `hasta el ${formatArgentineTime(notice.expires)}`
    : `desde el ${formatArgentineTime(notice.onset)}`;
  return `<strong>${kind} ${LEVELS[notice.level].word}</strong><br>${escapeHtml(notice.event)}, ${when}`;
}

function noticeLegend() {
  const legend = L.control({ position: 'bottomleft' });
  legend.onAdd = () => {
    const box = L.DomUtil.create('div', 'map-legend');
    box.innerHTML =
      '<strong>SMN</strong>' +
      ['yellow', 'orange', 'red']
        .map((level) => `<span class="legend-row"><span class="legend-line level-${level}"></span>${LEVELS[level].word}</span>`)
        .join('');
    return box;
  };
  return legend;
}

// CONAE Flood extent: one image per day for the last 7 days, most recent
// first, with a control to step back through them. Coarse (375 m to 1 km),
// not live, no depth, and cloud hides the ground: the panel says so.
const CONAE_WMS = 'https://geoservicios2.conae.gov.ar/geoserver/Inundaciones/wms';
const CONAE_STYLE = 'estilo_NOAA20-SNPP-GOES19_VIIRS-VIIRS-ABI_FLD';
const FALLBACK_DAY = { layer: 'NOAA20-SNPP-GOES19_VIIRS-VIIRS-ABI_FLD_1', date: null };

function createFloodLayer(map) {
  let days = [FALLBACK_DAY];
  let index = 0;

  const layer = L.tileLayer.wms(CONAE_WMS, {
    layers: FALLBACK_DAY.layer,
    styles: CONAE_STYLE,
    format: 'image/png',
    transparent: true,
    version: '1.3.0',
    tileSize: 512,
    opacity: 0.8,
    bounds: L.latLngBounds([-55.9, -75], [-15, -45]),
    attribution: 'Agua en superficie: <a href="https://www.conae.gov.ar">CONAE</a>',
  });

  const panel = L.control({ position: 'bottomleft' });
  let box;
  panel.onAdd = () => {
    box = L.DomUtil.create('div', 'map-legend flood-panel');
    L.DomEvent.disableClickPropagation(box);
    L.DomEvent.disableScrollPropagation(box);
    box.addEventListener('click', (event) => {
      const step = event.target.closest('[data-step]')?.dataset.step;
      if (!step) return;
      index = Math.min(days.length - 1, Math.max(0, index + Number(step)));
      layer.setParams({ layers: days[index].layer });
      draw();
    });
    draw();
    return box;
  };

  function dayText(day) {
    if (!day.date) return 'fecha desconocida';
    const [y, m, d] = day.date.split('-');
    return `${d}/${m}/${y}`;
  }

  function draw() {
    if (!box) return;
    const day = days[index];
    box.innerHTML = `
      <strong>Agua en superficie (CONAE)</strong>
      <div class="flood-step">
        <button type="button" data-step="1" ${index >= days.length - 1 ? 'disabled' : ''} aria-label="Día anterior">◀</button>
        <span class="flood-date" data-short="Agua CONAE" aria-live="polite">${dayText(day)}${index === 0 ? ' · el más reciente' : ''}</span>
        <button type="button" data-step="-1" ${index === 0 ? 'disabled' : ''} aria-label="Día siguiente">▶</button>
      </div>
      <p class="flood-note">Imagen satelital de un día pasado, no en vivo. No muestra profundidad.</p>
      <details class="flood-key">
        <summary>Referencias</summary>
        <span class="legend-row"><span class="key-swatch" style="background:linear-gradient(90deg,#1a9641,#fffcbd,#d7191c)"></span>Agua: parte del píxel cubierta, de 1 % (verde) a 100 % (rojo)</span>
        <span class="legend-row"><span class="key-swatch" style="background:#0000ff"></span>Agua permanente (ríos, lagunas)</span>
        <span class="legend-row"><span class="key-swatch" style="background:#808080"></span>Nubes: el satélite no vio el suelo</span>
        <span class="flood-fine">Cada píxel mide de 375 m a 1 km.</span>
      </details>`;
  }

  return {
    layer,
    panel,
    setDays(list) {
      const next = list?.length ? list : [FALLBACK_DAY];
      const current = days[index]?.date;
      days = next;
      index = Math.max(0, days.findIndex((d) => d.date === current));
      layer.setParams({ layers: days[index].layer });
      draw();
    },
  };
}

// Copernicus GFM Flood extent from Sentinel-1 radar: one map per day on which
// the satellite passed over the Corridor, most recent first. Each pass covers
// only a strip, outlined on the map, and the service draws nothing when the
// map is zoomed out past about 1:8 000 000.
const GFM_WMS = 'https://geoserver.gfm.eodc.eu/geoserver/gfm/wms';
const GFM_CREDIT =
  'Agua por radar: <a href="https://global-flood.emergency.copernicus.eu/">Copernicus Emergency Management Service (GFM)</a>';
const RADAR_MIN_ZOOM = 7;
const RADAR_FLOOD_COLOUR = '#e84c78';
const RADAR_ABOUT =
  'Pasada del satélite, no en vivo. Ve a través de las nubes, pero solo dentro del recuadro y cada pocos días.';

function createRadarLayer(map) {
  let passes = [];
  let index = 0;

  const water = L.tileLayer.wms(GFM_WMS, {
    layers: 'observed_flood_extent',
    format: 'image/png',
    transparent: true,
    version: '1.1.1',
    tileSize: 512,
    minZoom: RADAR_MIN_ZOOM,
    opacity: 0.85,
    attribution: GFM_CREDIT,
  });
  const outlines = L.layerGroup();
  const layer = L.layerGroup([water, outlines]);

  function drawOutlines() {
    outlines.clearLayers();
    for (const ring of passes[index]?.footprints ?? []) {
      L.polygon(ring, {
        pane: 'notices',
        interactive: false,
        color: '#5c1030',
        weight: 2,
        dashArray: '6 4',
        fill: false,
      }).addTo(outlines);
    }
  }

  function show() {
    const pass = passes[index];
    if (pass) water.setParams({ time: pass.date });
    drawOutlines();
    draw();
  }

  const panel = L.control({ position: 'bottomleft' });
  let box;
  panel.onAdd = () => {
    box = L.DomUtil.create('div', 'map-legend flood-panel radar-panel');
    L.DomEvent.disableClickPropagation(box);
    L.DomEvent.disableScrollPropagation(box);
    box.addEventListener('click', (event) => {
      const step = event.target.closest('[data-step]')?.dataset.step;
      if (!step) return;
      index = Math.min(passes.length - 1, Math.max(0, index + Number(step)));
      show();
    });
    draw();
    return box;
  };
  map.on('zoomend', () => draw());

  function draw() {
    if (!box) return;
    const pass = passes[index];
    const zoomHint =
      pass && map.getZoom() < RADAR_MIN_ZOOM
        ? '<p class="flood-note radar-zoom">Acercá el mapa para ver el agua.</p>'
        : '';
    box.innerHTML = `
      <strong>Agua en superficie (radar Sentinel-1)</strong>
      ${
        pass
          ? `<div class="flood-step">
        <button type="button" data-step="1" ${index >= passes.length - 1 ? 'disabled' : ''} aria-label="Pasada anterior">◀</button>
        <span class="flood-date" data-short="Radar" aria-live="polite">${formatArgentineTime(pass.sensedFrom ?? `${pass.date}T12:00:00Z`)}${index === 0 ? ' · la más reciente' : ''}</span>
        <button type="button" data-step="-1" ${index === 0 ? 'disabled' : ''} aria-label="Pasada siguiente">▶</button>
      </div>`
          : '<p class="flood-note">El satélite no pasó sobre el corredor en los últimos 12 días.</p>'
      }
      ${zoomHint}
      <p class="flood-note radar-about">${RADAR_ABOUT}</p>
      <details class="flood-key">
        <summary>Referencias</summary>
        <span class="flood-fine radar-about-key">${RADAR_ABOUT}</span>
        <span class="legend-row"><span class="key-swatch" style="background:${RADAR_FLOOD_COLOUR}"></span>Agua fuera de lo habitual (inundación)</span>
        <span class="legend-row"><span class="key-swatch key-outline"></span>Área que vio el satélite en esa pasada</span>
        <span class="flood-fine">Cada píxel mide 20 m. Fuente: Copernicus GFM.</span>
      </details>`;
  }

  return {
    layer,
    water,
    panel,
    setPasses(list) {
      const current = passes[index]?.date;
      passes = list ?? [];
      index = Math.max(0, passes.findIndex((p) => p.date === current));
      show();
    },
  };
}

// Rain forecast: one shaded cell per grid point, with buttons for the next
// 24, 48 or 72 hours. A model forecast, labelled as such, never as SMN's.
const RAIN_PERIODS = [24, 48, 72];
const OPEN_METEO_CREDIT = 'Lluvia: <a href="https://open-meteo.com/">Open-Meteo</a> (ECMWF IFS)';

function createRainLayer(map) {
  let rain = null;
  let period = 0; // index into RAIN_PERIODS
  const layer = L.layerGroup([], { attribution: OPEN_METEO_CREDIT });
  layer.getAttribution = () => OPEN_METEO_CREDIT;

  function drawCells() {
    layer.clearLayers();
    if (!rain) return;
    const half = rain.step / 2;
    const hours = RAIN_PERIODS[period];
    for (const point of rain.points) {
      const [lat, lon] = point;
      const mm = point[2 + period];
      const shade = rainClass(mm);
      if (!shade) continue;
      L.rectangle(
        [
          [lat - half, lon - half],
          [lat + half, lon + half],
        ],
        { pane: 'rain', stroke: false, fillColor: shade.colour, fillOpacity: 0.6 },
      )
        .bindTooltip(`${formatMillimetres(mm)} en ${hours} h (modelo)`, { sticky: true })
        .addTo(layer);
    }
  }

  const panel = L.control({ position: 'bottomleft' });
  let box;
  panel.onAdd = () => {
    box = L.DomUtil.create('div', 'map-legend flood-panel rain-panel');
    L.DomEvent.disableClickPropagation(box);
    L.DomEvent.disableScrollPropagation(box);
    box.addEventListener('click', (event) => {
      const chosen = event.target.closest('[data-period]')?.dataset.period;
      if (chosen === undefined) return;
      period = Number(chosen);
      drawCells();
      draw();
    });
    draw();
    return box;
  };

  function draw() {
    if (!box) return;
    if (!rain) {
      box.innerHTML = '<strong>Lluvia pronosticada (modelo)</strong><p class="flood-note">Sin pronóstico de lluvia por ahora.</p>';
      return;
    }
    const run = rain.runAt ? `, corrida del ${formatArgentineTime(rain.runAt)}` : '';
    box.innerHTML = `
      <strong>Lluvia pronosticada (modelo)</strong>
      <div class="rain-periods" role="group" aria-label="Período">
        ${RAIN_PERIODS.map(
          (hours, i) =>
            `<button type="button" data-period="${i}" aria-pressed="${i === period}">${hours} h</button>`,
        ).join('')}
      </div>
      <span class="rain-from">Lluvia total en las próximas ${RAIN_PERIODS[period]} h desde el ${formatArgentineTime(rain.from)}</span>
      <span class="rain-scale">${RAIN_CLASSES.map(
        (c) => `<span class="rain-step"><span class="rain-swatch" style="background:${c.colour}"></span>${c.label}</span>`,
      ).join('')}<span class="rain-unit">mm</span></span>
      <p class="flood-note">Modelo ${escapeHtml(rain.model)} vía Open-Meteo${run}. <strong>No es un pronóstico del SMN.</strong></p>`;
  }

  return {
    layer,
    panel,
    setRain(next) {
      rain = next?.points?.length ? next : null;
      drawCells();
      draw();
    },
  };
}

function formatMillimetres(mm) {
  return `${mm.toLocaleString('es-AR', { maximumFractionDigits: 0 })} mm`;
}

// IGN reference layers. Roads come as map images; health facilities and towns
// come as data for the part of the map on screen, drawn with their own
// symbols, because IGN draws both as the same orange dot and allows no other
// style. One key lists the ones switched on.
const ZOOM_IN = 'zoom-in';
const IGN_CREDIT = 'Referencias: <a href="https://www.ign.gob.ar/">IGN</a>';
const IGN_LAYERS = {
  facilities: { name: 'Centros de salud (IGN)', minZoom: 9, what: 'los centros de salud' },
  roads: { name: 'Rutas principales (IGN)' },
  towns: { name: 'Localidades (IGN)', minZoom: 8, what: 'las localidades' },
};

// Popups keep clear of the zoom buttons and the layer switch.
const IGN_POPUP = { maxWidth: 260, autoPanPaddingTopLeft: [60, 12], autoPanPaddingBottomRight: [60, 12] };

const facilityIcon = L.divIcon({
  className: 'facility-marker',
  html: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="1" y="1" width="18" height="18" rx="3" fill="#fff" stroke="#b00000" stroke-width="2"/><path d="M8 4h4v4h4v4h-4v4H8v-4H4V8h4z" fill="#b00000"/></svg>',
  iconSize: [22, 22],
  popupAnchor: [0, -10],
});

function createIgnLayers(map, addOverlay, unavailable) {
  const states = new Map(); // key → message, for the layers switched on

  const key = L.control({ position: 'bottomleft' });
  let box;
  key.onAdd = () => {
    box = L.DomUtil.create('div', 'map-legend ign-key');
    drawKey();
    return box;
  };
  function drawKey() {
    if (!box) return;
    const rows = {
      facilities: '<span class="legend-row"><span class="key-facility">' + facilityIcon.options.html + '</span>Centro de salud</span>',
      roads: '<span class="legend-row"><span class="key-road"></span>Ruta nacional o provincial pavimentada</span>',
      towns: '<span class="legend-row"><span class="key-town"></span>Localidad</span>',
    };
    const tooFar = [...states.entries()].filter(([, message]) => message === ZOOM_IN).map(([id]) => IGN_LAYERS[id].what);
    box.innerHTML =
      '<strong>IGN</strong>' +
      [...states.entries()]
        .map(([id, message]) => rows[id] + (message && message !== ZOOM_IN ? `<span class="ign-state">${message}</span>` : ''))
        .join('') +
      (tooFar.length ? `<span class="ign-state">Acercá el mapa para ver ${tooFar.join(' y ')}.</span>` : '');
  }
  function setState(id, message) {
    if (message === undefined) states.delete(id);
    else states.set(id, message);
    if (states.size && !box?.parentNode) key.addTo(map);
    if (!states.size) key.remove();
    drawKey();
  }

  const roads = L.tileLayer.wms(IGN_OWS, {
    layers: 'ign:vial_nacional,ign:vial_provincial',
    // Every national road, and only the paved provincial ones (surface code 1):
    // IGN's provincial layer also holds every gravel and dirt road.
    CQL_FILTER: 'INCLUDE;rst=1',
    format: 'image/png',
    opacity: 0.75,
    transparent: true,
    version: '1.1.1',
    tileSize: 512,
    bounds: L.latLngBounds([-55.9, -75], [-21.7, -53.5]),
    attribution: IGN_CREDIT,
  });
  roads.on('add', () => setState('roads', ''));
  roads.on('remove', () => setState('roads', undefined));

  const facilities = ignFeatureLayer(map, 'facilities', 'salud_020801', parseFacilities, (item) =>
    L.marker([item.lat, item.lon], { icon: facilityIcon, title: item.name, alt: item.name, zIndexOffset: -1000 }).bindPopup(
      `<div class="popup"><strong class="popup-name">${escapeHtml(item.name)}</strong>` +
        (item.kind && item.kind !== item.name ? `<span>${escapeHtml(item.kind)}</span>` : '') +
        '<span class="popup-source">Fuente: IGN</span></div>',
      IGN_POPUP,
    ),
  setState);

  const towns = ignFeatureLayer(map, 'towns', 'localidad_bahra', parseTowns, (item) =>
    L.circleMarker([item.lat, item.lon], {
      pane: 'reference',
      radius: 5,
      color: '#222',
      weight: 2,
      fillColor: '#fff',
      fillOpacity: 1,
    }).bindPopup(
      `<div class="popup"><strong class="popup-name">${escapeHtml(item.name)}</strong>` +
        `<span>${escapeHtml([item.department, item.province].filter(Boolean).join(', '))}</span></div>`,
      IGN_POPUP,
    ),
  setState);

  addOverlay(facilities, IGN_LAYERS.facilities.name, { on: false });
  addOverlay(roads, IGN_LAYERS.roads.name, { on: false });
  unavailable.watch(roads, 'las rutas del IGN');
  addOverlay(towns, IGN_LAYERS.towns.name, { on: false });
}


// A layer that asks IGN for what is on screen each time the map stops moving,
// while it is switched on and the map is close enough.
function ignFeatureLayer(map, id, layerName, parse, drawItem, setState) {
  const { minZoom, what } = IGN_LAYERS[id];
  const group = L.layerGroup();
  group.getAttribution = () => IGN_CREDIT;
  let controller = null;

  async function load() {
    controller?.abort();
    if (map.getZoom() < minZoom) {
      group.clearLayers();
      setState(id, ZOOM_IN);
      return;
    }
    const b = map.getBounds().pad(0.2);
    const bounds = [
      [b.getSouth(), b.getWest()],
      [b.getNorth(), b.getEast()],
    ];
    controller = new AbortController();
    setState(id, 'Cargando…');
    try {
      const response = await fetch(ignFeaturesUrl(layerName, bounds), { signal: controller.signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const items = parse(await response.json());
      group.clearLayers();
      for (const item of items) drawItem(item).addTo(group);
      setState(id, items.length >= IGN_MAX_FEATURES ? `Hay más en pantalla: acercá el mapa para ver ${what} que faltan.` : '');
    } catch (error) {
      if (error.name === 'AbortError') return;
      setState(id, 'El IGN no respondió. Se vuelve a pedir al mover el mapa.');
    }
  }

  group.on('add', () => {
    map.on('moveend', load);
    load();
  });
  group.on('remove', () => {
    map.off('moveend', load);
    controller?.abort();
    group.clearLayers();
    setState(id, undefined);
  });
  return group;
}

// Settlements from Renabap's public 2023 register, prepared once into
// layers/renabap-2023.json (scripts/prepare-renabap.js). The file is read the
// first time the layer is switched on. Zoomed out each Settlement is a dot;
// from zoom 13 its outline. No flood rating is shown (ADR 0006).
const SETTLEMENTS_FILE = 'layers/renabap-2023.json';
const SETTLEMENT_OUTLINE_ZOOM = 13;
const SETTLEMENT_STYLE = { color: '#4a2c0f', weight: 2, fillColor: '#c8945a', fillOpacity: 0.45 };
const SETTLEMENT_CREDIT =
  'Barrios populares: <a href="https://datos.gob.ar/dataset/habitat-registro-nacional-barrios-populares">Renabap</a> (registro 2023)';

function createSettlementLayer(map) {
  const renderer = L.canvas({ pane: 'settlements', padding: 0.5 });
  const layer = L.layerGroup();
  layer.getAttribution = () => SETTLEMENT_CREDIT;
  const dots = L.layerGroup();
  const outlines = L.layerGroup();
  let status = 'idle'; // idle | loading | ready | error
  let date = null;

  function popup(item) {
    const [, name, locality, department, province] = item;
    const place = [locality, department !== locality ? department : null, province].filter(Boolean).join(', ');
    return (
      `<div class="popup"><strong class="popup-name">${escapeHtml(name)}</strong>` +
      `<span>${escapeHtml(place)}</span>` +
      '<span class="popup-source">Barrio popular del Renabap, registro 2023</span></div>'
    );
  }

  async function load() {
    status = 'loading';
    drawKey();
    try {
      const response = await fetch(SETTLEMENTS_FILE);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      date = data.date;
      for (const item of data.items) {
        L.circleMarker(settlementCentre(item), { ...SETTLEMENT_STYLE, renderer, radius: 4, weight: 1.5, fillOpacity: 0.9 })
          .bindPopup(() => popup(item), { maxWidth: 260 })
          .addTo(dots);
        L.polygon(settlementOutlines(item), { ...SETTLEMENT_STYLE, renderer })
          .bindPopup(() => popup(item), { maxWidth: 260 })
          .addTo(outlines);
      }
      status = 'ready';
      showForZoom();
    } catch {
      status = 'error';
    }
    drawKey();
  }

  function showForZoom() {
    if (status !== 'ready' || !map.hasLayer(layer)) return;
    const close = map.getZoom() >= SETTLEMENT_OUTLINE_ZOOM;
    layer.removeLayer(close ? dots : outlines);
    layer.addLayer(close ? outlines : dots);
  }

  layer.on('add', () => {
    if (status === 'idle' || status === 'error') load();
    else showForZoom();
    map.on('zoomend', showForZoom);
  });
  layer.on('remove', () => map.off('zoomend', showForZoom));

  const key = L.control({ position: 'bottomleft' });
  let box;
  key.onAdd = () => {
    box = L.DomUtil.create('div', 'map-legend settlement-key');
    drawKey();
    return box;
  };
  function drawKey() {
    if (!box) return;
    const note =
      status === 'loading' ? 'Cargando…' : status === 'error' ? 'No se pudo cargar. Se vuelve a intentar al encender la capa.' : '';
    box.innerHTML =
      '<span class="legend-row"><span class="key-settlement"></span>' +
      `Barrio popular · Renabap, registro ${date ? date.slice(0, 4) : '2023'}</span>` +
      (note ? `<span class="ign-state">${note}</span>` : '');
  }

  return { layer, key };
}

// Says which map images could not load: without signal, all of them. A layer
// leaves the message when one of its images loads again or it is switched
// off; when signal returns, the failed images are asked for again.
function createUnavailableNotice(map) {
  const box = L.DomUtil.create('div', 'map-unavailable', map.getContainer());
  box.setAttribute('role', 'status');
  box.hidden = true;
  const failing = new Map(); // name → tile layer

  function draw() {
    const names = [...failing.keys()];
    box.hidden = names.length === 0;
    if (!names.length) return;
    const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names.at(-1)}` : names[0];
    box.textContent = navigator.onLine
      ? `No se pudo cargar ${list}.`
      : `Sin señal: no se puede cargar ${list}. Los datos de las estaciones siguen disponibles.`;
  }

  window.addEventListener('online', () => {
    for (const layer of failing.values()) layer.redraw();
    draw();
  });
  window.addEventListener('offline', draw);

  return {
    // switch: the layer the Coordinator switches, when it is not the tile layer itself.
    watch(tiles, name, switchLayer = tiles) {
      tiles.on('tileerror', () => {
        failing.set(name, tiles);
        draw();
      });
      tiles.on('tileload', () => {
        if (failing.delete(name)) draw();
      });
      switchLayer.on('remove', () => {
        if (failing.delete(name)) draw();
      });
    },
  };
}
