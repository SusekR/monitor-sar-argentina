// The Corridor: the Paraná, Paraguay and Uruguay rivers, the Delta and the
// Río de la Plata. The map opens framed on it.
// [[south, west], [north, east]] in degrees.
export const CORRIDOR_BOUNDS = [
  [-35.3, -61.2],
  [-24.9, -53.4],
];

export function inCorridor({ lat, lon }) {
  const [[south, west], [north, east]] = CORRIDOR_BOUNDS;
  return lat >= south && lat <= north && lon >= west && lon <= east;
}
