import { STATUSES, stationStatus } from './status.js';
import { trend } from './trend.js';

const byName = new Intl.Collator('es-AR', { sensitivity: 'base' });

// Worst first: evacuation, alert, normal, no data (ADR 0004: Trend never
// moves a Station across statuses). Within no data, Stations that have levels
// but no Reading come before Stations without levels.
//
// Within a status: rising Stations first, fastest first; then steady ones and
// those with nothing to compare; then falling ones, slowest fall first.
// Ties are alphabetical. Returns a new array.
export function rankStations(stations) {
  return stations
    .map((station) => ({ station, status: statusKey(station), motion: motionKey(station) }))
    .sort(
      (a, b) =>
        a.status - b.status ||
        b.motion - a.motion ||
        byName.compare(a.station.name, b.station.name),
    )
    .map(({ station }) => station);
}

function statusKey(station) {
  const status = stationStatus(station);
  const key = STATUSES.indexOf(status) * 2;
  return status === 'no-data' && station.reading ? key + 1 : key;
}

// Larger ranks higher: the change in metres, with nothing to compare as 0.
function motionKey(station) {
  return trend(station.readings)?.change ?? 0;
}
