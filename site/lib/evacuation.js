// How far Zárate is from its Evacuation level: a bar from 0 to that level, filled up to the
// latest Reading, with a tick at the Alert level. Two marks tell whether the water gained or
// lost ground: the highest height of the last 24 hours and that of the 24 before. Never two
// loose Readings, since the tide moves them (ADR 0009).

import { formatMetres } from './format.js';
import { isOldReading } from './age.js';

const isNumber = Number.isFinite;

// Places along the bar, 0 to 100, or null without a Reading or an Evacuation level to
// measure against. An old Reading has no marks: its "yesterday" is not yesterday.
export function evacuationBar({ reading, alertLevel, evacuationLevel, peak24h }, now) {
  if (!isNumber(reading?.height) || !(evacuationLevel > 0)) return null;
  const at = (height) => Math.min(100, Math.max(0, (100 * height) / evacuationLevel));
  const old = isOldReading(reading, now);
  const marks = !old && isNumber(peak24h?.height) && isNumber(peak24h.change);
  return {
    old,
    water: at(reading.height),
    alert: isNumber(alertLevel) ? at(alertLevel) : null,
    today: marks ? at(peak24h.height) : null,
    before: marks ? at(peak24h.height - peak24h.change) : null,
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

// It names the peak: it stands near the latest height, which moves with the tide.
export function peakChange(peak24h) {
  if (!isNumber(peak24h?.change)) return null;
  const { change } = peak24h;
  if (change === 0) return 'La máxima de 24 h no cambió';
  return `${change > 0 ? '▲ La máxima de 24 h subió' : '▼ La máxima de 24 h bajó'} ${formatMetres(Math.abs(change))}`;
}
