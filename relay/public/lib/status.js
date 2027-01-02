// Station status: where a Station's latest Reading sits against the Alert level and the
// Evacuation level its source publishes (ADR 0011). No thresholds of our own.
//
// A Reading on a level counts as having reached it.
// A Station missing a level can still be placed when its Reading reaches the
// level that is published; otherwise it has no data ("sin niveles").

export const STATUSES = ['evacuation', 'alert', 'normal', 'no-data'];

const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);

// The status one set of levels gives one height.
export function levelStatus({ reading, alertLevel, evacuationLevel }) {
  if (!reading || !isNumber(reading.height)) return 'no-data';
  const height = reading.height;
  if (isNumber(evacuationLevel) && height >= evacuationLevel) return 'evacuation';
  if (isNumber(alertLevel) && height >= alertLevel) return 'alert';
  if (isNumber(alertLevel) && isNumber(evacuationLevel)) return 'normal';
  return 'no-data';
}

// The status the page shows: the one lib/prefectura.js chose, once the sources are joined.
export const stationStatus = (station) => station.status ?? levelStatus(station);

export function hasLevels({ alertLevel, evacuationLevel }) {
  return isNumber(alertLevel) && isNumber(evacuationLevel);
}

// What the page writes for each status. "no-data" reads differently when the
// Station has a Reading but nobody publishes levels for it.
export function statusLabel(station) {
  const status = stationStatus(station);
  if (status === 'evacuation') return 'Evacuación';
  if (status === 'alert') return 'Alerta';
  if (status === 'normal') return 'Normal';
  return station.reading ? 'Sin niveles' : 'Sin datos';
}
