// Old: a Reading more than 36 hours past its observation, or a Snapshot more
// than 3 hours past its collection (GLOSSARY.md). Old data stays visible and
// is marked.

const HOUR = 60 * 60 * 1000;
export const READING_OLD_AFTER_MS = 36 * HOUR;
export const SNAPSHOT_OLD_AFTER_MS = 3 * HOUR;

// Data age: time elapsed since the source observed what is shown.
export function dataAgeMs(reading, now) {
  return now - Date.parse(reading.observedAt);
}

export function isReadingOld(reading, now) {
  if (!reading) return false;
  return dataAgeMs(reading, now) > READING_OLD_AFTER_MS;
}

export function snapshotAgeMs(snapshot, now) {
  return now - Date.parse(snapshot.collectedAt);
}

export function isSnapshotOld(snapshot, now) {
  return snapshotAgeMs(snapshot, now) > SNAPSHOT_OLD_AFTER_MS;
}
