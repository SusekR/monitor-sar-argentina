import { STATUSES, stationStatus } from './status.js';
import { riverName, provinceName } from './names.js';

const byName = new Intl.Collator('es-AR', { sensitivity: 'base' });

const NAME_OF = {
  river: (station) => riverName(station.river) ?? 'Sin río indicado',
  province: (station) => provinceName(station.province) ?? 'Sin provincia indicada',
};

// Splits Stations by 'status', 'river' or 'province', keeping their order inside
// each group: [{ key, stations, counts }], counts being how many have each status.
// Rivers and provinces go worst first, by how many Stations are in the worst status.
export function groupStations(stations, by) {
  const keyOf = by === 'status' ? stationStatus : NAME_OF[by];
  const groups = new Map();
  for (const station of stations) {
    const key = keyOf(station);
    if (!groups.has(key)) {
      groups.set(key, { key, stations: [], counts: Object.fromEntries(STATUSES.map((s) => [s, 0])) });
    }
    const group = groups.get(key);
    group.stations.push(station);
    group.counts[stationStatus(station)]++;
  }

  const list = [...groups.values()];
  if (by === 'status') return list.sort((a, b) => STATUSES.indexOf(a.key) - STATUSES.indexOf(b.key));
  return list.sort((a, b) => {
    for (const status of STATUSES) {
      if (a.counts[status] !== b.counts[status]) return b.counts[status] - a.counts[status];
    }
    return byName.compare(a.key, b.key);
  });
}
