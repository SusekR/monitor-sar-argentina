// Trend: whether a Station's Reading rose, fell or held over the previous
// 24 hours, and by how much. Shown beside the Station status, never changing
// it (ADR 0004).
//
// readings: [[observedAt ISO, height m], ...] as kept in the Snapshot.

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
// How far from exactly 24 hours before the latest Reading the earlier one
// may be. INA's daily Readings are all at the same hour.
const TOLERANCE = 3 * HOUR;

export function trend(readings) {
  if (!readings || readings.length < 2) return null;
  const sorted = readings
    .map(([at, height]) => [Date.parse(at), height])
    .sort((a, b) => a[0] - b[0]);
  const [latestAt, latestHeight] = sorted.at(-1);
  const target = latestAt - DAY;

  let earlier = null;
  for (const reading of sorted) {
    const distance = Math.abs(reading[0] - target);
    if (distance <= TOLERANCE && (!earlier || distance < Math.abs(earlier[0] - target))) {
      earlier = reading;
    }
  }
  if (!earlier) return null;

  // Heights are read to the centimetre: a change that rounds to 0 cm held.
  const change = Math.round((latestHeight - earlier[1]) * 100) / 100;
  if (change === 0) return { direction: 'steady', change: 0 };
  return { direction: change > 0 ? 'rising' : 'falling', change };
}
