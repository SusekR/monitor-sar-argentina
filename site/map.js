// The map: Stations over a light drawing of countries, provinces and rivers that ships with
// the page (map/map.json), so it needs no tile server and stays readable.

import { STATUSES, stationStatus, statusLabel } from './lib/status.js';
import { isOldReading } from './lib/age.js';
import { statusIcon } from './lib/icons.js';
import { FOCUS_IDS, UPSTREAM_IDS } from './lib/focus.js';
import { PLACES } from './lib/places.js';
import { rollHeights } from './motion.js';

const L = window.L;
const RIVER_VIEW = [[-24.9, -60.9], [-35.1, -53.6]];
const FOCUS_VIEW = [[-33.85, -59.5], [-34.6, -58.4]];
// From here in there is room to name Zárate's neighbours too.
const CLOSE_ZOOM = 8.5;
const NEIGHBOURS = { Campana: 'right', 'San Fernando': 'bottom' };
// Farther out than this the names of the lower Paraná would run into each other.
const ALL_NAMES_ZOOM = 5.5;
const FAR_NAMES = ['Corrientes', 'Goya', 'Paraná', 'Rosario'];

const line = (color, weight, extra) => ({ color, weight, interactive: false, ...extra });

export async function createMap(element, stations, describe) {
  const map = L.map(element, {
    zoomControl: false,
    scrollWheelZoom: false,
    minZoom: 5,
    maxZoom: 12,
    zoomSnap: 0.25,
    maxBounds: [[-20, -68], [-40, -48]],
  });
  L.control.zoom({ position: 'bottomleft', zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' }).addTo(map);
  map.on('popupopen', ({ popup }) => rollHeights(popup.getElement().querySelectorAll('.facts b')));
  map.attributionControl.setPrefix(false).addAttribution('Natural Earth, GeoNames, © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>');
  // The wheel scrolls the page until the map has been clicked.
  map.on('focus', () => map.scrollWheelZoom.enable()).on('blur', () => map.scrollWheelZoom.disable());

  // Names hang to the left of the river, so a narrow map keeps room for them.
  const show = (view, glide = false) => {
    const room = view === 'river' && map.getSize().x < 480 ? 96 : 8;
    const still = !glide || matchMedia('(prefers-reduced-motion: reduce)').matches;
    map[still ? 'fitBounds' : 'flyToBounds'](view === 'focus' ? FOCUS_VIEW : RIVER_VIEW, { paddingTopLeft: [room, 8], paddingBottomRight: [8, 8], duration: 0.8 });
  };
  // Under the Stations (600): names of places, and over them the halos.
  for (const [name, level] of [['places', 450], ['halos', 460]]) {
    const pane = map.createPane(name);
    pane.style.zIndex = level;
    pane.style.pointerEvents = 'none';
  }
  show('river');

  const markers = new Map(stations.map((station) => [station.id, addStation(map, station, describe)]));
  nameFocus(map, stations);
  // After the names of the Stations, which come first where there is no room for both.
  namePlaces(map);
  document.fonts?.ready.then(() => map.fire('moveend'));

  // The drawing goes under the Stations and may fail without taking them away.
  fetch('map/map.json')
    .then((response) => (response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`))))
    .then((shapes) => drawBase(map, shapes))
    .catch((error) => console.error(error));

  return {
    show: (view) => show(view, true),
    // Goes to one Station and opens what is said of it.
    open(id) {
      const marker = markers.get(id);
      if (!marker) return;
      map.setView(marker.getLatLng(), Math.max(map.getZoom(), 8.5), { animate: false });
      marker.openPopup();
    },
  };
}

function drawBase(map, { land, provinces, states, lakes, rivers, delta }) {
  L.polygon(land, line('#8797ab', 1.25, { fillColor: '#f8fafc', fillOpacity: 1 })).addTo(map).bringToBack();
  L.polygon(lakes, line('#a5cbd6', 1, { fillColor: '#cfe4e8', fillOpacity: 1 })).addTo(map);
  L.polyline([...provinces, ...states], line('#a8b5c5', 1, { dashArray: '2 4' })).addTo(map);
  L.polyline([...rivers, ...delta], line('#3f97ae', 3)).addTo(map);
}

// Countries, provinces and cities, each only where it is whole and touches no other name,
// Station or control. A city tries the four sides of its dot, then a
// little farther where Stations crowd it.
const SIDES = ['bottom', 'right', 'top', 'left', 'right far', 'bottom far', 'top far', 'left far'];

function namePlaces(map) {
  const places = L.layerGroup().addTo(map);
  const box = (element) => element.getBoundingClientRect();
  const touch = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const update = () => {
    places.clearLayers();
    const zoom = map.getZoom();
    const frame = box(map.getContainer());
    const taken = [...map.getContainer().querySelectorAll('.map-name, .map-station .status-icon, .leaflet-control')].map(box);
    const fits = (own) =>
      own.left >= frame.left && own.right <= frame.right && own.top >= frame.top && own.bottom <= frame.bottom && !taken.some((other) => touch(own, other));
    const rivers = new Set();
    for (const { kind, name, position, from, to } of PLACES) {
      if (kind === 'river' && rivers.has(name)) continue;
      if (zoom < from || zoom > to || !map.getBounds().contains(position)) continue;
      const icon = L.divIcon({ className: `map-place map-${kind}`, html: `<span>${name}</span>`, iconSize: [0, 0] });
      const marker = L.marker(position, { icon, pane: 'places', interactive: false, keyboard: false }).addTo(places);
      const label = marker.getElement().firstChild;
      const placed = (kind === 'city' ? SIDES : ['middle']).some((side) => {
        label.className = side;
        return fits(box(label));
      });
      if (!placed) {
        places.removeLayer(marker);
        continue;
      }
      taken.push(box(label));
      if (kind === 'river') rivers.add(name);
    }
  };
  map.on('moveend', update);
  update();
}

function addStation(map, station, describe) {
  if (!station.position) return null;
  const status = stationStatus(station);
  const focus = FOCUS_IDS.includes(station.id);
  if (status === 'evacuation' && !isOldReading(station.reading, Date.now())) {
    L.marker([station.position.lat, station.position.lon], {
      icon: L.divIcon({ className: 'map-halo', iconSize: [58, 58] }),
      pane: 'halos',
      interactive: false,
      keyboard: false,
    }).addTo(map);
  }
  // Wider than the circle it shows, so a finger can hit it.
  const size = 26;
  return L.marker([station.position.lat, station.position.lon], {
    icon: L.divIcon({
      className: `map-station status-${status}${focus ? ' map-focus' : ''}`,
      html: statusIcon(status),
      iconSize: [size, size],
    }),
    title: `${station.name}: ${statusLabel(station)}`,
    alt: `${station.name}: ${statusLabel(station)}`,
    zIndexOffset: focus ? 9000 : (STATUSES.length - STATUSES.indexOf(status)) * 1000,
  })
    .bindPopup(() => describe(station), { maxWidth: Math.min(280, map.getSize().x - 70) })
    .addTo(map);
}

const OFFSETS = { left: [-12, 0], right: [12, 0], bottom: [0, 12] };

// Names only for the Focus and the Stations that lead to it.
function nameFocus(map, stations) {
  const names = L.layerGroup().addTo(map);
  const name = (station, text, direction, focus) =>
    L.tooltip([station.position.lat, station.position.lon], {
      content: text,
      permanent: true,
      direction,
      offset: OFFSETS[direction].map((px) => px * (focus ? 1.5 : 1)),
      className: focus ? 'map-name map-name-focus' : 'map-name',
    }).addTo(names);

  const update = () => {
    names.clearLayers();
    const close = map.getZoom() >= CLOSE_ZOOM;
    const all = map.getZoom() >= ALL_NAMES_ZOOM;
    for (const station of stations) {
      if (!station.position) continue;
      if (UPSTREAM_IDS.includes(station.id) && (all || FAR_NAMES.includes(station.name))) {
        name(station, station.name, 'left', false);
      }
      if (close && NEIGHBOURS[station.name]) name(station, station.name, NEIGHBOURS[station.name], false);
      if (!FOCUS_IDS.includes(station.id)) continue;
      name(station, station.name, all ? 'left' : 'bottom', true);
    }
  };
  map.on('zoomend', update);
  update();
}
