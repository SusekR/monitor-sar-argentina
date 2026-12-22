// The gauge drawn on each Station: a straight scale in metres on which INA's
// Alert level and Evacuation level always fall in the same two places, so the
// two lines run unbroken down the list. Its unit is the distance between the
// Station's own two levels, so only the side of a line the water is on can be
// read across Stations, never a height (see GLOSSARY.md, Station).

import { hasLevels } from './status.js';
import { formatMetres } from './format.js';

const UNITS_BELOW_ALERT = 3;
const UNITS_ABOVE_ALERT = 4.5;
const SPAN = UNITS_BELOW_ALERT + UNITS_ABOVE_ALERT;

export const ALERT_AT = (100 * UNITS_BELOW_ALERT) / SPAN;
export const EVACUATION_AT = (100 * (UNITS_BELOW_ALERT + 1)) / SPAN;

// Where the water reaches, 0 to 100, and whether it runs off either end.
// Null when the Station lacks a level or a Reading, or the levels are not in order.
export function gauge(station) {
  if (!hasLevels(station) || !Number.isFinite(station.reading?.height)) return null;
  const unit = station.evacuationLevel - station.alertLevel;
  if (unit <= 0) return null;
  const units = (station.reading.height - station.alertLevel) / unit;
  const at = (100 * (units + UNITS_BELOW_ALERT)) / SPAN;
  return { at: Math.min(100, Math.max(0, at)), below: at < 0, above: at > 100 };
}

// The Reading's distance to the level that matters next, in words.
export function distanceToLevel(station) {
  if (!hasLevels(station) || !Number.isFinite(station.reading?.height)) return null;
  const { alertLevel, evacuationLevel, reading } = station;
  const over = reading.height - evacuationLevel;
  if (over >= 0) return isZero(over) ? 'En el nivel de evacuación' : `${formatMetres(over)} sobre evacuación`;
  if (reading.height >= alertLevel) return `A ${formatMetres(-over)} de evacuación`;
  return `A ${formatMetres(alertLevel - reading.height)} de alerta`;
}

const isZero = (metres) => Math.abs(metres) < 0.005;
