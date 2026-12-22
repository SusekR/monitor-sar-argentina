import { riverName, provinceName } from './names.js';
import { stationStatus } from './status.js';
import { atPrefectura } from './prefectura.js';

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

// Prefectura's levels, or the status its data give, are not INA's.
export function sourcesDiffer(station, comparison, now) {
  const prefectura = atPrefectura(station, comparison, now);
  return Boolean(prefectura && (!prefectura.sameLevels || prefectura.differs));
}

// `only`: 'all', a Station status, or 'differ'.
export function matchesOnly(station, only, comparison, now) {
  if (only === 'all') return true;
  return only === 'differ' ? sourcesDiffer(station, comparison, now) : stationStatus(station) === only;
}
