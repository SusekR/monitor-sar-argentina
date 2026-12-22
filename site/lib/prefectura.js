// What Prefectura Naval itself publishes for a Station, read beside INA's. The Station
// status of the page never comes from here (ADR 0004); this says where the two differ.

import { stationStatus } from './status.js';
import { isOldReading } from './age.js';

// { alertLevel, evacuationLevel, reading, status, sameLevels, differs } or null when
// Prefectura has no scale there or it could not be read. The status takes Prefectura's
// levels and its own latest height, or the height on the page where that one is newer.
export function atPrefectura(station, comparison, now) {
  const scale = comparison?.scales?.[station.id] ?? comparison?.differing?.[station.id];
  if (!scale) return null;
  const { alertLevel = null, evacuationLevel = null, height = null, observedAt = null } = scale;
  const own = height !== null && observedAt ? { height, observedAt } : null;
  const reading = own && !isOldReading(own, now) ? own : null;
  // Of its height and the page's, the status takes the newer one.
  const newer = reading && !(station.reading && station.reading.observedAt > reading.observedAt) ? reading : station.reading;
  const status = stationStatus({ alertLevel, evacuationLevel, reading: newer });
  return {
    alertLevel,
    evacuationLevel,
    reading,
    status,
    sameLevels: alertLevel === (station.alertLevel ?? null) && evacuationLevel === (station.evacuationLevel ?? null),
    differs: status !== 'no-data' && status !== stationStatus(station),
  };
}
