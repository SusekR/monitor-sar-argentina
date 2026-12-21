// Reads the prepared Renabap file (job/renabap.js): each Settlement is
// [id, name, locality, department, province, [encoded outline, ...]].

const SCALE = 1e5;

// [lon0, lat0, dlon1, dlat1, ...] → [[lat, lon], ...] for the map.
export function decodeRing(flat) {
  const ring = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i < flat.length; i += 2) {
    x += flat[i];
    y += flat[i + 1];
    ring.push([y / SCALE, x / SCALE]);
  }
  return ring;
}

export function settlementOutlines(item) {
  return item[5].map(decodeRing);
}

// The middle of the Settlement's outlines' bounding box, [lat, lon].
export function settlementCentre(item) {
  let south = Infinity;
  let north = -Infinity;
  let west = Infinity;
  let east = -Infinity;
  for (const ring of settlementOutlines(item)) {
    for (const [lat, lon] of ring) {
      south = Math.min(south, lat);
      north = Math.max(north, lat);
      west = Math.min(west, lon);
      east = Math.max(east, lon);
    }
  }
  return [(south + north) / 2, (west + east) / 2];
}
