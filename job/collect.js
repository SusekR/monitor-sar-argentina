// The hourly job: reads every source once and writes one Snapshot.
//
//   node job/collect.js [--out site/data/snapshot.json]

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { buildStations, inaUrls, seriesIndex } from './ina.js';

const DAY = 24 * 60 * 60 * 1000;
// Readings are asked for this far back; a Station with nothing newer has no data.
const READINGS_WINDOW_DAYS = 8;

export async function fetchJson(url, { timeoutMs = 60_000, attempts = 3 } = {}) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(timeoutMs),
        headers: { accept: 'application/json', 'user-agent': 'monitor-sar (GitHub Actions)' },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status} en ${url}`);
      return await response.json();
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await new Promise((r) => setTimeout(r, 2000 * attempt));
    }
  }
  throw lastError;
}

export async function collectIna(now) {
  const [estaciones, series] = await Promise.all([
    fetchJson(inaUrls.estaciones()),
    fetchJson(inaUrls.series()),
  ]);
  const seriesIds = [...seriesIndex(series).keys()];
  const observaciones = await fetchJson(
    inaUrls.observaciones(seriesIds, new Date(now - READINGS_WINDOW_DAYS * DAY), new Date(now + DAY)),
  );
  return buildStations({ estaciones, series, observaciones });
}

export async function collectSnapshot(now = Date.now()) {
  const stations = await collectIna(now);
  const readAt = new Date().toISOString();
  return {
    collectedAt: readAt,
    sources: {
      ina: { name: 'INA', readAt },
    },
    stations,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({
    options: { out: { type: 'string', default: 'site/data/snapshot.json' } },
  });
  const snapshot = await collectSnapshot();
  await mkdir(dirname(values.out), { recursive: true });
  await writeFile(values.out, JSON.stringify(snapshot));
  const withReading = snapshot.stations.filter((s) => s.reading).length;
  console.log(
    `Snapshot ${snapshot.collectedAt}: ${snapshot.stations.length} Stations, ${withReading} with a Reading → ${values.out}`,
  );
}
