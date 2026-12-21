// Copernicus Global Flood Monitoring (GFM): Flood extent seen by Sentinel-1
// radar. The page loads the images straight from GFM's map service (ADR 0003);
// the job only records which days the satellite passed over the Corridor and
// the outline of each scene, so the page can show the date of the pass and
// which area it covers.

import { CORRIDOR_BOUNDS } from '../site/lib/corridor.js';

const BASE = process.env.GFM_WMS ?? 'https://geoserver.gfm.eodc.eu/geoserver/gfm/wms';

// The map service has no feature service open, so the outlines are asked for
// as a map click covering the whole Corridor: a 780×1040 picture of it, a
// click in the middle and a 1000-pixel reach. Asking with a 1-pixel picture
// returns the outlines rounded to whole degrees.
export function footprintsUrl(date) {
  const [[south, west], [north, east]] = CORRIDOR_BOUNDS;
  const box = `${west},${south},${east},${north}`;
  const params = new URLSearchParams({
    service: 'WMS',
    version: '1.1.1',
    request: 'GetFeatureInfo',
    layers: 'observed_flood_extent_footprint',
    query_layers: 'observed_flood_extent_footprint',
    styles: '',
    srs: 'EPSG:4326',
    bbox: box,
    width: '780',
    height: '1040',
    x: '390',
    y: '520',
    buffer: '1000',
    info_format: 'application/json',
    feature_count: '500',
    time: date,
    CQL_FILTER: `BBOX(footprint_geom,${box})`,
  });
  return `${BASE}?${params}`;
}

// The UTC days to ask for, most recent first. GFM files each scene under the
// UTC day it was seen.
export function passDates(now, days) {
  return Array.from({ length: days }, (_, i) => new Date(now - i * 86_400_000).toISOString().slice(0, 10));
}

const round = (value) => Math.round(value * 1000) / 1000;

// → { date, sensedFrom, sensedTo, footprints: [ring of [lat, lon]] } or null
export function parsePass(json, date) {
  const features = json?.features ?? [];
  if (!features.length) return null;
  const times = features.map((f) => f.properties?.sensing_date).filter(Boolean).sort();
  const seen = new Set();
  const footprints = [];
  for (const feature of features) {
    const rings = feature.geometry?.type === 'Polygon' ? [feature.geometry.coordinates[0]] :
      feature.geometry?.type === 'MultiPolygon' ? feature.geometry.coordinates.map((p) => p[0]) : [];
    for (const ring of rings) {
      const latLon = ring.map(([lon, lat]) => [round(lat), round(lon)]);
      const key = JSON.stringify(latLon);
      if (seen.has(key)) continue; // GFM repeats each scene once per map tile
      seen.add(key);
      footprints.push(latLon);
    }
  }
  return { date, sensedFrom: times[0] ?? null, sensedTo: times.at(-1) ?? null, footprints };
}
