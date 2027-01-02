// Joins what Prefectura Naval and INA publish for each Station (ADR 0011).
//
// The height is the newest there is: Prefectura's, INA's for the same scale, or that of a sensor
// beside it that the job has checked against it (`checkSensor`, job/ina.js). The levels are
// Prefectura's, or INA's where it publishes none. Where INA's levels put that same height in a worse status, the worse one is shown, with
// the levels it comes from, except in the Focus, which always goes by Prefectura's.

import { STATUSES, levelStatus } from './status.js';
import { FOCUS_IDS } from './focus.js';

const HOUR = 60 * 60 * 1000;
// Two heights of one scale are never this far apart: INA's is then measured from another zero.
// It happens at Federación, where INA gives the reservoir's height with the town's levels.
const OTHER_SCALE = 20;
// INA's changes are not told beside a height this much newer.
const CHANGES_LAST = 36 * HOUR;

const has = ({ alertLevel, evacuationLevel }) => alertLevel != null || evacuationLevel != null;
const worse = (a, b) => STATUSES.indexOf(a) < STATUSES.indexOf(b);

const NO_CHANGES = { peak24h: null, change24h: null, change7d: null };
const isLate = (reading, ina) => Boolean(reading && ina && Date.parse(reading.observedAt) - Date.parse(ina.observedAt) > CHANGES_LAST);

// The scale's height, or the sensor's where that is newer. The Focus brings its sensor's already.
function newest({ sensor, fromSensor = false }, scaleReading) {
  if (!sensor || sensor.observedAt <= (scaleReading?.observedAt ?? '')) return { reading: scaleReading, fromSensor: fromSensor && scaleReading?.source === 'INA' };
  return { reading: { height: sensor.height, observedAt: sensor.observedAt, source: 'INA' }, fromSensor: true };
}

// The Station with the height, levels and status the page shows, and beside them:
// `levelsFrom`, `prefectura` (null where it has no scale) and `ina`, each with its own levels
// and reading and the status its levels give the height shown; `sameLevels`; `differs`, when
// those two statuses are not the same; and `otherScale`, when INA's height had to be left out.
// `scaleReading` is the newest height of the scale itself, for what is measured against its past;
// `fromSensor` tells that the height shown is a sensor's.
// A Station INA does not list (`prefecturaOnly`) has no levels of INA's to differ from.
// `prefectura.unreadSince` is when its table was last read, if it could not be read this time.
export function joinSources(station, comparison) {
  const scale = comparison?.scales?.[station.id] ?? comparison?.differing?.[station.id];
  const { alertLevel: inaAlert = null, evacuationLevel: inaEvacuation = null } = station;
  const ina = {
    alertLevel: inaAlert,
    evacuationLevel: inaEvacuation,
    reading: station.reading ? { ...station.reading, source: 'INA' } : null,
  };
  if (!scale) {
    const { reading, fromSensor } = newest(station, ina.reading);
    const status = levelStatus({ ...ina, reading });
    return { ...station, reading, fromSensor, scaleReading: ina.reading, ...(isLate(reading, ina.reading) ? NO_CHANGES : {}), levelsFrom: station.prefecturaOnly ? 'Prefectura' : 'INA', status, ina: { ...ina, status }, prefectura: null, sameLevels: true, differs: false, otherScale: false };
  }

  const { alertLevel = null, evacuationLevel = null, height = null, observedAt = null } = scale;
  const prefectura = {
    alertLevel,
    evacuationLevel,
    reading: height !== null && observedAt ? { height, observedAt, source: 'Prefectura' } : null,
    unreadSince: comparison.kept ? comparison.readAt : null,
  };
  const otherScale = Boolean(ina.reading && prefectura.reading && Math.abs(ina.reading.height - height) > OTHER_SCALE);
  const usable = otherScale ? null : ina.reading;
  const scaleReading = !usable || (prefectura.reading && prefectura.reading.observedAt >= (usable.observedAt ?? '')) ? prefectura.reading : usable;
  const { reading, fromSensor } = newest(station, scaleReading);

  prefectura.status = levelStatus({ ...prefectura, reading });
  ina.status = levelStatus({ ...ina, reading });
  const differs = ina.status !== prefectura.status && ina.status !== 'no-data' && prefectura.status !== 'no-data';
  const byIna = (!has(prefectura) && !station.prefecturaOnly) || (differs && worse(ina.status, prefectura.status) && !FOCUS_IDS.includes(station.id));
  const shown = byIna ? ina : prefectura;
  const late = otherScale || isLate(reading, usable);

  return {
    ...station,
    alertLevel: shown.alertLevel,
    evacuationLevel: shown.evacuationLevel,
    reading,
    fromSensor,
    scaleReading,
    status: shown.status,
    levelsFrom: byIna ? 'INA' : 'Prefectura',
    ...(late ? NO_CHANGES : {}),
    ina,
    prefectura,
    sameLevels: Boolean(station.prefecturaOnly) || (alertLevel === inaAlert && evacuationLevel === inaEvacuation),
    differs,
    otherScale,
  };
}
