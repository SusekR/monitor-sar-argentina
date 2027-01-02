// How far Zárate is from its Evacuation level: a bar from 0 to that level, filled up to the
// latest Reading, with the stretch from the Alert level on in another colour. The last two
// 24-hour peaks are told under it, each with its hour and nothing concluded from them.

import { formatMetres } from './format.js';
import { isOldReading } from './age.js';

const isNumber = Number.isFinite;

// Places along the bar, 0 to 100, or null without a Reading or an Evacuation level to
// measure against.
export function evacuationBar({ reading, alertLevel, evacuationLevel }, now) {
  if (!isNumber(reading?.height) || !(evacuationLevel > 0)) return null;
  const at = (height) => Math.min(100, Math.max(0, (100 * height) / evacuationLevel));
  return {
    old: isOldReading(reading, now),
    water: at(reading.height),
    alert: isNumber(alertLevel) ? at(alertLevel) : null,
  };
}

// "Faltan 1,47 m para el nivel de evacuación", in the past tense when the Reading is old.
export function toEvacuation({ reading, evacuationLevel }, now) {
  if (!isNumber(reading?.height) || !isNumber(evacuationLevel)) return null;
  const old = isOldReading(reading, now);
  const left = Math.round((evacuationLevel - reading.height) * 100) / 100;
  if (left === 0) return `${old ? 'Estaba en' : 'En'} el nivel de evacuación`;
  if (left < 0) return `${old ? 'Estaba ' : ''}${formatMetres(-left)} sobre el nivel de evacuación`;
  return `${old ? 'Faltaban' : 'Faltan'} ${formatMetres(left)} para el nivel de evacuación`;
}
