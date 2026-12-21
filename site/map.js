// The map of the Corridor with one marker per Station. Leaflet is loaded as a
// classic script (vendor/leaflet) and read from window.L.

import { stationStatus, statusLabel } from './lib/status.js';
import { CORRIDOR_BOUNDS } from './lib/corridor.js';
import { statusIcon } from './lib/icons.js';
import { formatMetres, formatDataAge } from './lib/format.js';
import { escapeHtml } from './lib/html.js';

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
      const marker = L.marker([station.position.lat, station.position.lon], {
        icon: markerIcon(status, station.id === selectedId),
        title: `${station.name}: ${statusLabel(station)}`,
        alt: `${station.name}: ${statusLabel(station)}`,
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
    if (previous) previous.setIcon(markerIcon(iconStatusOf(previous), false));
    selectedId = id;
    const marker = markers.get(id);
    if (!marker) return;
    marker.setIcon(markerIcon(iconStatusOf(marker), true));
    if (pan) map.setView(marker.getLatLng(), Math.max(map.getZoom(), 9));
    marker.openPopup();
  }

  return {
    update,
    select,
    resize: () => map.invalidateSize(),
  };
}

function iconStatusOf(marker) {
  return marker.options.icon.options.status;
}

function markerIcon(status, selected) {
  const icon = L.divIcon({
    className: `station-marker status-${status}${selected ? ' is-selected' : ''}`,
    html: statusIcon(status),
    iconSize: selected ? [40, 40] : [30, 30],
    popupAnchor: [0, selected ? -18 : -13],
  });
  icon.options.status = status;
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
          ? `<span class="popup-reading">${formatMetres(reading.height)} · ${formatDataAge(now - Date.parse(reading.observedAt))}</span>`
          : '<span class="popup-reading">Sin lectura reciente</span>'
      }
    </div>`;
}
