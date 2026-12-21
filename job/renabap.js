// Prepares Renabap's public register of Settlements (barrios populares) once,
// into a file light enough for a phone: only the Settlements inside the
// Corridor, their outer outline simplified and written as whole-number steps,
// and their name and place. Nothing else from the register is kept: no
// rating, no classification (GLOSSARY.md, ADR 0006).
//
//   node scripts/prepare-renabap.js <register.geojson>

export const RENABAP_SOURCE = 'Registro Nacional de Barrios Populares (Renabap)';
// The register's public file of 5 December 2023 (20231205_info_publica.geojson).
export const RENABAP_DATE = '2023-12-05';
export const RENABAP_URL = 'https://archivo.infraestructura.gob.ar/dataset/ssisu/20231205_info_publica.geojson';
const SCALE = 1e5; // about a metre
// Points closer than this to the line through their neighbours are dropped:
// about 8 m, finer than a Settlement's outline on a phone screen.
export const SIMPLIFY_TOLERANCE = 0.00008;

// [[lon, lat], ...] → [lon0, lat0, dlon1, dlat1, ...] in units of 1e-5°.
export function encodeRing(ring) {
  const flat = [];
  let lastLon = 0;
  let lastLat = 0;
  for (const [lon, lat] of ring) {
    const x = Math.round(lon * SCALE);
    const y = Math.round(lat * SCALE);
    flat.push(x - lastLon, y - lastLat);
    lastLon = x;
    lastLat = y;
  }
  return flat;
}

function distanceToSegment([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function simplifyLine(points, tolerance) {
  if (points.length < 3) return points;
  let farthest = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const d = distanceToSegment(points[i], points[0], points.at(-1));
    if (d > farthest) {
      farthest = d;
      index = i;
    }
  }
  if (farthest <= tolerance) return [points[0], points.at(-1)];
  return [...simplifyLine(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplifyLine(points.slice(index), tolerance)];
}

// Douglas–Peucker on a closed ring. A ring that would fall under a triangle
// is kept as it was.
export function simplifyRing(ring, tolerance) {
  const open = ring.slice(0, -1);
  if (open.length < 4) return ring;
  // Split at the point farthest from the first, so both halves are lines.
  let far = 1;
  let best = 0;
  open.forEach((p, i) => {
    const d = Math.hypot(p[0] - open[0][0], p[1] - open[0][1]);
    if (d > best) {
      best = d;
      far = i;
    }
  });
  const first = simplifyLine(open.slice(0, far + 1), tolerance);
  const second = simplifyLine([...open.slice(far), open[0]], tolerance);
  const simple = [...first.slice(0, -1), ...second];
  return simple.length >= 4 ? simple : ring;
}

function touches(ring, [[south, west], [north, east]]) {
  return ring.some(([lon, lat]) => lat >= south && lat <= north && lon >= west && lon <= east);
}

// → { source, date, url, items: [[id, name, locality, department, province, [encoded ring, ...]]] }
export function prepareSettlements(geojson, bounds, { tolerance = SIMPLIFY_TOLERANCE } = {}) {
  const items = [];
  for (const feature of geojson.features ?? []) {
    const g = feature.geometry;
    const polygons = g?.type === 'MultiPolygon' ? g.coordinates : g?.type === 'Polygon' ? [g.coordinates] : [];
    const outlines = polygons.map((polygon) => polygon[0]).filter(Boolean);
    if (!outlines.some((ring) => touches(ring, bounds))) continue;
    const p = feature.properties ?? {};
    items.push([
      p.id_renabap,
      p.nombre_barrio ?? '',
      p.localidad ?? '',
      p.departamento ?? '',
      p.provincia ?? '',
      outlines.map((ring) => encodeRing(simplifyRing(ring, tolerance))),
    ]);
  }
  return { source: RENABAP_SOURCE, date: RENABAP_DATE, url: RENABAP_URL, items };
}
