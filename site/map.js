// The map of the Corridor with one marker per Station. Leaflet is loaded as a
// classic script (vendor/leaflet) and read from window.L.

import { stationStatus, statusLabel } from './lib/status.js';
import { CORRIDOR_BOUNDS } from './lib/corridor.js';
import { statusIcon, clockIcon } from './lib/icons.js';
import { isReadingOld, dataAgeMs } from './lib/age.js';
import { formatMetres, formatDataAge } from './lib/format.js';
import { escapeHtml } from './lib/html.js';
import { trendHtml } from './lib/trend-html.js';

const L = window.L;

const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_CREDIT =
  '© <a href="https://www.openstreetmap.org/copyright">colaboradores de OpenStreetMap</a>';

export function createStationMap(element, { onSelect }) {
  const map = L.map(element, { zoomControl: true, attributionControl: true });
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  map.fitBounds(CORRIDOR_BOUNDS);
  L.tileLayer(OSM_TILES, { maxZoom: 18, attribution: OSM_CREDIT }).addTo(map);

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
      const label = `${station.name}: ${statusLabel(station)}${old ? ', dato viejo' : ''}`;
      const marker = L.marker([station.position.lat, station.position.lon], {
        icon: markerIcon(status, old, station.id === selectedId),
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

  return {
    update,
    select,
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
  const { status, old } = marker.options.icon.options;
  return [status, old];
}

// An Old Reading adds a clock to the marker.
function markerIcon(status, old, selected) {
  const icon = L.divIcon({
    className: `station-marker status-${status}${old ? ' is-old' : ''}${selected ? ' is-selected' : ''}`,
    html: statusIcon(status) + (old ? `<span class="marker-clock">${clockIcon}</span>` : ''),
    iconSize: selected ? [40, 40] : [30, 30],
    popupAnchor: [0, selected ? -18 : -13],
  });
  icon.options.status = status;
  icon.options.old = old;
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
      ${isReadingOld(reading, now) ? `<span class="old-tag">${clockIcon} Dato viejo</span>` : ''}
      <button type="button" class="popup-detail" data-action="open-detail" data-id="${station.id}">Ver detalle</button>
    </div>`;
}
