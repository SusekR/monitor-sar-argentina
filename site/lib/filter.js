import { riverName, provinceName } from './names.js';
import { stationStatus } from './status.js';

// Without accents or case, so "parana" finds "Paraná".
const plain = (text) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

// Every word typed must appear in the Station's name, river or province.
export function matchesSearch(station, query) {
  const text = plain([station.name, riverName(station.river), provinceName(station.province)].join(' '));
  return plain(query)
    .split(/\s+/)
    .every((word) => text.includes(word));
}

// Prefectura's levels, or the status they give, are not INA's (see joinSources).
export const sourcesDiffer = (station) => Boolean(station.differs || station.sameLevels === false);

// `only`: 'all', a Station status, or 'differ'.
export function matchesOnly(station, only) {
  if (only === 'all') return true;
  return only === 'differ' ? sourcesDiffer(station) : stationStatus(station) === only;
}
