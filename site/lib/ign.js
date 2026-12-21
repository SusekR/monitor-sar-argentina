// IGN (Instituto Geográfico Nacional) reference layers: health facilities and
// towns, read from IGN's open feature service for the part of the map on
// screen, only while the layer is on. They change rarely and stay out of the
// hourly Snapshot.

export const IGN_OWS = 'https://wms.ign.gob.ar/geoserver/ows';
// More than this many on screen means the map should be zoomed in further.
export const IGN_MAX_FEATURES = 800;

const round = (value) => Math.round(value * 1e4) / 1e4;

// bounds: [[south, west], [north, east]]
export function ignFeaturesUrl(layer, [[south, west], [north, east]]) {
  const params = new URLSearchParams({
    service: 'WFS',
    version: '2.0.0',
    request: 'GetFeature',
    typeNames: `ign:${layer}`,
    outputFormat: 'application/json',
    srsName: 'EPSG:4326',
    count: String(IGN_MAX_FEATURES),
    bbox: `${round(south)},${round(west)},${round(north)},${round(east)},urn:ogc:def:crs:EPSG::4326`,
  });
  return `${IGN_OWS}?${params}`;
}

function place(geometry) {
  if (geometry?.type === 'Point') return geometry.coordinates;
  if (geometry?.type === 'MultiPoint') return geometry.coordinates[0];
  return null;
}

function read(json, toItem) {
  const items = [];
  for (const feature of json?.features ?? []) {
    const at = place(feature.geometry);
    if (!at) continue;
    const item = toItem(feature.properties ?? {});
    if (!item.name) continue;
    items.push({ id: feature.id, ...item, lat: at[1], lon: at[0] });
  }
  return items;
}

// → [{ id, name, kind, lat, lon }]; a facility with no name of its own is
// called by its kind ("Hospital").
export function parseFacilities(json) {
  return read(json, (p) => ({ name: p.fna || p.gna || null, kind: p.gna || null }));
}

// → [{ id, name, department, province, lat, lon }]
export function parseTowns(json) {
  return read(json, (p) => ({ name: p.fna || null, department: p.nom_depto || null, province: p.nom_pcia || null }));
}
