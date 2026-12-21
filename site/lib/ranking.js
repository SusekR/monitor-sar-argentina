import { STATUSES, stationStatus } from './status.js';

const byName = new Intl.Collator('es-AR', { sensitivity: 'base' });

// Worst first: evacuation, alert, normal, no data. Within no data, Stations
// that have levels but no Reading come before Stations without levels.
// Otherwise alphabetical by name. Returns a new array.
export function rankStations(stations) {
  return stations
    .map((station) => ({ station, key: rankKey(station) }))
    .sort((a, b) => a.key - b.key || byName.compare(a.station.name, b.station.name))
    .map(({ station }) => station);
}

function rankKey(station) {
  const status = stationStatus(station);
  const key = STATUSES.indexOf(status) * 2;
  return status === 'no-data' && station.reading ? key + 1 : key;
}
