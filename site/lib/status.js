// Station status: where a Station's latest Reading sits against INA's own
// Alert level and Evacuation level (ADR 0004). No thresholds of our own.
//
// A Reading on a level counts as having reached it.
// A Station missing a level can still be placed when its Reading reaches the
// level INA does publish; otherwise it has no data ("sin niveles").

export const STATUSES = ['evacuation', 'alert', 'normal', 'no-data'];

const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);

export function stationStatus({ reading, alertLevel, evacuationLevel }) {
  if (!reading || !isNumber(reading.height)) return 'no-data';
  const height = reading.height;
  if (isNumber(evacuationLevel) && height >= evacuationLevel) return 'evacuation';
  if (isNumber(alertLevel) && height >= alertLevel) return 'alert';
  if (isNumber(alertLevel) && isNumber(evacuationLevel)) return 'normal';
  return 'no-data';
}

export function hasLevels({ alertLevel, evacuationLevel }) {
  return isNumber(alertLevel) && isNumber(evacuationLevel);
}

// What the page writes for each status. "no-data" reads differently when the
// Station has a Reading but INA publishes no levels for it.
export function statusLabel(station) {
  const status = stationStatus(station);
  if (status === 'evacuation') return 'Evacuación';
  if (status === 'alert') return 'Alerta';
  if (status === 'normal') return 'Normal';
  return station.reading ? 'Sin niveles' : 'Sin datos';
}
