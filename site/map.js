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

// Where the map may be dragged, and how much farther it may go to show a Station beside its card.
const BOUNDS = [[-20, -68], [-40, -48]];
const CARD_BOUNDS = [[-5, -80], [-55, -36]];

const line = (color, weight, extra) => ({ color, weight, interactive: false, ...extra });

export async function createMap(element, given, describe) {
  let stations = given;
  const map = L.map(element, {
    zoomControl: false,
    scrollWheelZoom: false,
    minZoom: 5,
    maxZoom: 12,
    zoomSnap: 0.25,
    maxBounds: BOUNDS,
  });
  L.control.zoom({ position: 'bottomleft', zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' }).addTo(map);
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

  const card = createCard(map, describe);
  const layer = L.layerGroup().addTo(map);
  let markers = new Map();
  const place = () => {
    layer.clearLayers();
    markers = new Map(stations.map((station) => [station.id, addStation(layer, station, card)]));
  };
  place();
  nameFocus(map, () => stations);
  // After the names of the Stations, which come first where there is no room for both.
  namePlaces(map);
  document.fonts?.ready.then(() => map.fire('moveend'));

  // The drawing goes under the Stations and may fail without taking them away.
  fetch('map/map.json')
    .then((response) => (response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`))))
    .then((shapes) => drawBase(map, shapes))
    .catch((error) => console.error(error));

  return {
    // A new Snapshot: the same view and the same open card, with the new heights.
    update(next) {
      stations = next;
      const focused = [...markers].find(([, marker]) => marker?.getElement() === document.activeElement)?.[0];
      place();
      card.update(stations, markers);
      markers.get(focused)?.getElement().focus({ preventScroll: true });
      map.fire('zoomend').fire('moveend');
    },
    show(view) {
      card.close();
      show(view, true);
    },
    // Goes to one Station and opens what is said of it.
    open(id) {
      const marker = markers.get(id);
      if (!marker) return;
      card.open(stations.find((station) => station.id === id), marker, Math.max(map.getZoom(), 8.5));
    },
  };
}

// What is said of the chosen Station, always in the same corner of the map and whole, so its
// close button never moves. The map moves instead, to keep the Station in sight beside it.
function createCard(map, describe) {
  const frame = map.getContainer();
  const card = document.createElement('div');
  card.className = 'map-card';
  card.role = 'region';
  card.tabIndex = -1;
  card.hidden = true;
  card.innerHTML = '<button type="button" class="map-close" aria-label="Cerrar" title="Cerrar"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M3 3l10 10M13 3L3 13"/></svg></button><div class="map-card-text"></div><button type="button" class="more-below" aria-label="Ver más abajo" hidden><svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6l5 5 5-5"/></svg></button>';
  frame.append(card);
  L.DomEvent.disableClickPropagation(card);
  L.DomEvent.disableScrollPropagation(card);
  const text = card.querySelector('.map-card-text');
  // The arrow stays while there is something of the card still to be read.
  const more = card.querySelector('.more-below');
  const hint = () => (more.hidden = text.scrollHeight - text.clientHeight - text.scrollTop < 8);
  text.addEventListener('scroll', hint, { passive: true });
  more.addEventListener('click', () => text.scrollTo({ top: text.scrollHeight, behavior: 'smooth' }));
  let chosen = null;
  let chosenId = null;

  const mark = (marker, on) => {
    marker.getElement().classList.toggle('map-chosen', on);
    marker.setZIndexOffset(on ? 10000 : marker.options.restingZ);
  };

  const close = () => {
    if (!chosen) return;
    const back = card.contains(document.activeElement) ? chosen.getElement() : null;
    mark(chosen, false);
    chosen = null;
    card.hidden = true;
    back?.focus({ preventScroll: true });
    map.setMaxBounds(BOUNDS);
  };

  // Above the card where it takes the whole width, at its left where it does not.
  const reveal = (marker, animate) => {
    const { x: width, y: height } = map.getSize();
    const wide = card.offsetWidth > width * 0.6;
    const free = wide ? [width, card.offsetTop] : [card.offsetLeft, height];
    const at = map.latLngToContainerPoint(marker.getLatLng());
    const [x, y] = [at.x, at.y].map((point, i) => {
      const edge = Math.min(44, free[i] / 2);
      return point - Math.min(Math.max(point, edge), free[i] - edge);
    });
    if (x || y) map.panBy([x, y], { animate });
  };

  const open = (station, marker, zoom) => {
    if (chosen) mark(chosen, false);
    chosen = marker;
    chosenId = station.id;
    mark(marker, true);
    text.innerHTML = describe(station);
    text.scrollTop = 0;
    card.setAttribute('aria-label', station.name);
    card.hidden = false;
    hint();
    map.stop();
    map.setMaxBounds(CARD_BOUNDS);
    if (zoom) map.setView(marker.getLatLng(), zoom, { animate: false });
    reveal(marker, !zoom && !matchMedia('(prefers-reduced-motion: reduce)').matches);
    card.focus({ preventScroll: true });
    // On a phone the foot of the map may still be below the screen.
    card.scrollIntoView({ block: 'nearest' });
    rollHeights(text.querySelectorAll('.facts b'));
  };

  const update = (stations, markers) => {
    if (!chosen) return;
    const station = stations.find(({ id }) => id === chosenId);
    const marker = markers.get(chosenId);
    if (!station || !marker) {
      chosen = null;
      card.hidden = true;
      map.setMaxBounds(BOUNDS);
      return;
    }
    chosen = marker;
    mark(marker, true);
    text.innerHTML = describe(station);
    hint();
  };

  card.firstChild.addEventListener('click', close);
  frame.addEventListener('keydown', ({ key }) => key === 'Escape' && close());
  map.on('click', close);
  map.on('resize', () => {
    if (!chosen) return;
    hint();
    reveal(chosen, false);
  });
  return { open, close, update };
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

function addStation(layer, station, card) {
  if (!station.position) return null;
  const status = stationStatus(station);
  const focus = FOCUS_IDS.includes(station.id);
  if (status === 'evacuation' && !isOldReading(station.reading, Date.now())) {
    L.marker([station.position.lat, station.position.lon], {
      icon: L.divIcon({ className: 'map-halo', iconSize: [58, 58] }),
      pane: 'halos',
      interactive: false,
      keyboard: false,
    }).addTo(layer);
  }
  // Wider than the circle it shows, so a finger can hit it.
  const size = 26;
  const restingZ = focus ? 9000 : (STATUSES.length - STATUSES.indexOf(status)) * 1000;
  const name = `${station.name}: ${statusLabel(station)}${station.differs ? '. Prefectura e INA dan estados distintos' : ''}`;
  const marker = L.marker([station.position.lat, station.position.lon], {
    icon: L.divIcon({
      className: `map-station status-${status}${focus ? ' map-focus' : ''}`,
      html: `${statusIcon(status)}${station.differs ? '<svg class="map-differs" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="6.25"/><path d="M4 5.4h6M4 8.6h6M8.6 3.4 5.4 10.6"/></svg>' : ''}`,
      iconSize: [size, size],
    }),
    title: name,
    alt: name,
    zIndexOffset: restingZ,
    restingZ,
  }).addTo(layer);
  marker.on('click', () => card.open(station, marker));
  marker.on('keypress', ({ originalEvent }) => originalEvent.key === 'Enter' && card.open(station, marker));
  return marker;
}

const OFFSETS = { left: [-12, 0], right: [12, 0], bottom: [0, 12] };

// Names only for the Focus and the Stations that lead to it.
function nameFocus(map, stationsNow) {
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
    for (const station of stationsNow()) {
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
