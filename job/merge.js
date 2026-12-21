// Builds a Snapshot from this run's results, keeping the last good data of
// any source that could not be read (issue #4).
//
// results: { [source]: { ok: true, data: { ...keys } } | { ok: false, error } }
// Returns null when no source has anything to show: a run that fails
// completely must not replace the published Snapshot.

// Which Snapshot keys each source owns, its name on screen, and what an
// empty value of each key looks like.
export const SOURCES = {
  ina: { name: 'INA', keys: ['stations'], empty: () => [] },
  inaForecast: { name: 'Pronósticos de INA', keys: ['forecasts'], empty: () => ({}) },
  smn: { name: 'SMN', keys: ['notices'], empty: () => [] },
  conae: { name: 'CONAE', keys: ['floodDays'], empty: () => [] },
  gfm: { name: 'Copernicus GFM', keys: ['radarPasses'], empty: () => [] },
  openMeteo: { name: 'Pronóstico de lluvia (Open-Meteo)', keys: ['rain'], empty: () => null },
};

export function mergeSnapshot({ previous, results, collectedAt }) {
  const snapshot = { collectedAt, sources: {} };
  let anyData = false;

  for (const [id, { name, keys, empty }] of Object.entries(SOURCES)) {
    const result = results[id];
    if (result?.ok) {
      for (const key of keys) snapshot[key] = result.data[key];
      snapshot.sources[id] = { name, ok: true, lastGoodAt: collectedAt };
      anyData = true;
      continue;
    }

    const before = previous?.sources?.[id];
    // Snapshots written before this rule existed carry readAt instead of lastGoodAt.
    const lastGoodAt = before?.lastGoodAt ?? before?.readAt ?? null;
    const hasPrevious = Boolean(lastGoodAt) && keys.every((key) => previous[key] !== undefined);
    for (const key of keys) snapshot[key] = hasPrevious ? previous[key] : empty();
    snapshot.sources[id] = {
      name,
      ok: false,
      lastGoodAt: hasPrevious ? lastGoodAt : null,
      failingSince: before && !before.ok && before.failingSince ? before.failingSince : collectedAt,
      error: result?.error ?? 'sin respuesta',
    };
    if (hasPrevious) anyData = true;
  }

  return anyData ? snapshot : null;
}
