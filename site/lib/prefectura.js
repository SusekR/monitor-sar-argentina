// Joins what Prefectura Naval and INA publish for each Station (ADR 0011).
//
// The height is the newest of the two. The levels are Prefectura's, or INA's where it publishes
// none. Where INA's levels put that same height in a worse status, the worse one is shown, with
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

// The Station with the height, levels and status the page shows, and beside them:
// `levelsFrom`, `prefectura` (null where it has no scale) and `ina`, each with its own levels
// and reading and the status its levels give the height shown; `sameLevels`; `differs`, when
// those two statuses are not the same; and `otherScale`, when INA's height had to be left out.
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
    const status = levelStatus(ina);
    return { ...station, reading: ina.reading, levelsFrom: station.prefecturaOnly ? 'Prefectura' : 'INA', status, ina: { ...ina, status }, prefectura: null, sameLevels: true, differs: false, otherScale: false };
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
  const reading = !usable || (prefectura.reading && prefectura.reading.observedAt >= (usable.observedAt ?? '')) ? prefectura.reading : usable;

  prefectura.status = levelStatus({ ...prefectura, reading });
  ina.status = levelStatus({ ...ina, reading });
  const differs = ina.status !== prefectura.status && ina.status !== 'no-data' && prefectura.status !== 'no-data';
  const byIna = (!has(prefectura) && !station.prefecturaOnly) || (differs && worse(ina.status, prefectura.status) && !FOCUS_IDS.includes(station.id));
  const shown = byIna ? ina : prefectura;
  const late = otherScale || (reading?.source === 'Prefectura' && usable && Date.parse(reading.observedAt) - Date.parse(usable.observedAt) > CHANGES_LAST);

  return {
    ...station,
    alertLevel: shown.alertLevel,
    evacuationLevel: shown.evacuationLevel,
    reading,
    status: shown.status,
    levelsFrom: byIna ? 'INA' : 'Prefectura',
    ...(late ? { peak24h: null, change24h: null, change7d: null } : {}),
    ina,
    prefectura,
    sameLevels: Boolean(station.prefecturaOnly) || (alertLevel === inaAlert && evacuationLevel === inaEvacuation),
    differs,
    otherScale,
  };
}
