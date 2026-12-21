// SMN Warnings and Short-term notices on the page.

// SMN's own colours for its levels, and the words for them.
export const LEVELS = {
  yellow: { word: 'amarillo', colour: '#ffe014', ink: '#1a1a1a' },
  orange: { word: 'naranja', colour: '#ff8c00', ink: '#1a1a1a' },
  red: { word: 'rojo', colour: '#e00000', ink: '#ffffff' },
};

// Shown while in force or still to come; never once past its validity.
export function inForce(notice, now) {
  return Date.parse(notice.expires) > now;
}

export function inForceNow(notice, now) {
  return Date.parse(notice.onset) <= now && inForce(notice, now);
}

// Even-odd point in polygon; polygon is [[lat, lon], …].
export function pointInPolygon({ lat, lon }, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [yi, xi] = polygon[i];
    const [yj, xj] = polygon[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function stationsInArea(stations, notice) {
  return stations.filter(
    (s) => s.position && notice.polygons.some((polygon) => pointInPolygon(s.position, polygon)),
  );
}
