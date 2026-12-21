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

const L = window.L;

const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_CREDIT =
  '© <a href="https://www.openstreetmap.org/copyright">colaboradores de OpenStreetMap</a>';

export function createStationMap(element, { onSelect }) {
  const map = L.map(element, { zoomControl: true, attributionControl: true });
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  map.fitBounds(CORRIDOR_BOUNDS);
  L.tileLayer(OSM_TILES, { maxZoom: 18, attribution: OSM_CREDIT }).addTo(map);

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
    map.fitBounds(L.latLngBounds(notice.polygons.flat()), { padding: [24, 24], maxZoom: 9 });
  }

  return {
    update,
    select,
    drawNotices,
    focusNotice,
    addOverlay,
    map,
    // After the map was hidden (phone list view) its size and any open popup
    // must be measured again.
    resize: () => {
      map.invalidateSize();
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
