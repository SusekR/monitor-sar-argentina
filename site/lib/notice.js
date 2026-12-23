// What the strip at the top says when the data shown may not be the present: the Snapshot is
// old (a stopped job would otherwise look like a calm river, ADR 0003), or it is a copy kept
// on the phone because no newer one could be read. Null when there is nothing to warn of.

import { formatDataAge, formatDateTime } from './format.js';
import { isOldSnapshot } from './age.js';

export function snapshotNotice(snapshot, now, reached) {
  const old = isOldSnapshot(snapshot, now);
  if (!old && reached) return null;
  const age = formatDataAge(now - Date.parse(snapshot.collectedAt));
  return {
    old,
    title: old ? `Datos viejos, de ${age}.` : `Datos guardados, de ${age}.`,
    text: [
      old ? 'No muestran la situación actual.' : '',
      reached ? '' : 'No se pudo leer una actualización.',
      `Reunidos el ${formatDateTime(snapshot.collectedAt)}.`,
    ].filter(Boolean).join(' '),
  };
}
