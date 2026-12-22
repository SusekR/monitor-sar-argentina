import { riverName, provinceName } from './names.js';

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
