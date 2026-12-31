// The bar drawn for each Station in the list: from 0 on the Station's own scale up to its
// latest height. Every bar is drawn so that the Evacuation level falls in the same place, and
// that one line runs down the whole list: a bar that crosses it has reached it. Lengths tell
// how near each Station is to its own level, never which river is higher (GLOSSARY.md, Station).

import { hasLevels } from './status.js';
import { formatMetres } from './format.js';

export const EVACUATION_AT = 64;

const isNumber = Number.isFinite;

// Places along the bar, 0 to 100: { water, alert, above }; `above` when the water runs off the
// end. Null without a Reading or an Evacuation level to measure against.
export function gauge({ reading, alertLevel, evacuationLevel }) {
  if (!isNumber(reading?.height) || !(evacuationLevel > 0)) return null;
  const at = (height) => (EVACUATION_AT * height) / evacuationLevel;
  const water = at(reading.height);
  return {
    water: Math.min(100, Math.max(0, water)),
    alert: isNumber(alertLevel) && alertLevel < evacuationLevel ? Math.max(0, at(alertLevel)) : null,
    above: water > 100,
  };
}

// Longest bar first; Stations without one go last, in the order they came.
export function byNearness(stations) {
  const near = ({ reading, evacuationLevel }) => (isNumber(reading?.height) && evacuationLevel > 0 ? reading.height / evacuationLevel : -Infinity);
  return [...stations].sort((a, b) => (near(a) === near(b) ? 0 : near(b) - near(a)));
}

// The Reading's distance to the level that matters next, in words.
export function distanceToLevel(station) {
  if (!hasLevels(station) || !isNumber(station.reading?.height)) return null;
  const { alertLevel, evacuationLevel, reading } = station;
  const over = reading.height - evacuationLevel;
  if (over >= 0) return isZero(over) ? 'En el nivel de evacuación' : `${formatMetres(over)} sobre el nivel de evacuación`;
  if (reading.height >= alertLevel) return `A ${formatMetres(-over)} del nivel de evacuación`;
  return `A ${formatMetres(alertLevel - reading.height)} del nivel de alerta`;
}

const isZero = (metres) => Math.abs(metres) < 0.005;
