// The hourly job: reads every source once and writes one Snapshot.
//
//   node job/collect.js [--out site/data/snapshot.json]

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import {
  addChanges,
  addHistory,
  addSensors,
  buildForecast,
  buildStations,
  checkComplete,
  inaUrls,
  modelFit,
  notAhead,
  readSensor,
  seriesIndex,
  withSensor,
} from './ina.js';
import { buildRain, rainUrl } from './rain.js';
import { PREFECTURA_URL, addPrefecturaOnly, compareLevels, lastRead, prefecturaId, readPrefectura } from './prefectura.js';
import { LAST_COMPARISON } from './last-comparison.js';
import { FOCUS_IDS, INA_SOURCES, SENSORS } from '../site/lib/focus.js';

const DAY = 24 * 60 * 60 * 1000;
// Readings are asked for this far back: enough for a 7-day change on a day-old
// Reading. A Station with nothing newer has no data.
const READINGS_WINDOW_DAYS = 9;
const HISTORY_DAYS = 14;
// The Snapshot online now, where each run finds the last Prefectura table that could be read.
const PUBLISHED_URL = 'https://susekr.github.io/monitor-sar-argentina/data/snapshot.json';

export async function fetchJson(url, { timeoutMs = 60_000, attempts = 3, as = 'json' } = {}) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(timeoutMs),
        headers: { accept: 'application/json', 'user-agent': 'monitor-sar (GitHub Actions)' },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status} en ${url}`);
      return await response[as]();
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
  const observaciones = notAhead(
    await fetchJson(inaUrls.observaciones(seriesIds, new Date(now - READINGS_WINDOW_DAYS * DAY), new Date(now + DAY))),
    now,
  );
  const daily = addHistory(addChanges(buildStations({ estaciones, series, observaciones }), { series, observaciones }), { series, observaciones }, now);
  checkComplete(daily, FOCUS_IDS);
  const stations =
    (await optional('sensores', async () => {
      const readings = await fetchJson(
        inaUrls.observaciones(Object.values(SENSORS), new Date(now - READINGS_WINDOW_DAYS * DAY), new Date(now + DAY)),
      );
      return addSensors(daily, SENSORS, { series, observaciones }, notAhead(readings, now));
    })) ?? daily;
  const scales = await optional('Prefectura', async () =>
    // GitHub's servers cannot reach Prefectura; PREFECTURA_READER is our own reader of its table (`relay/`).
    readPrefectura(await fetchJson(process.env.PREFECTURA_READER || PREFECTURA_URL, { as: 'text', timeoutMs: 30_000, attempts: 2 })),
  );
  const comparison = scales ? compareLevels(estaciones, scales, new Date(now).toISOString()) : await savedComparison();
  const focus = [];
  for (const id of FOCUS_IDS) {
    const i = stations.findIndex((station) => station.id === id);
    if (i < 0) continue;
    const { station, ...town } = await collectFocus(
      now,
      stations[i],
      scales?.get(prefecturaId(estaciones.find((e) => e.id === id))),
    );
    // Its chart draws the sensor's `history` below, not the daily scale.
    stations[i] = { ...station, history: [] };
    focus.push(town);
  }
  return { stations: addPrefecturaOnly(stations, estaciones), focus, comparison };
}

// Without Prefectura the page keeps the last table it could read, with its hours. It is in the
// Snapshot online, which this run is about to replace: if that cannot be read either, this run
// fails and the page stays as it is, so the table is not lost for the following ones.
// RECOVERED_SNAPSHOT is the file of an earlier run, when someone asks the workflow for it.
export async function savedComparison({ published = PUBLISHED_URL, recovered = process.env.RECOVERED_SNAPSHOT } = {}) {
  const earlier = recovered ? JSON.parse(await readFile(recovered, 'utf8')) : null;
  const comparison = lastRead(LAST_COMPARISON, earlier?.comparison, (await fetchJson(published)).comparison);
  console.log(`Prefectura: se muestra la tabla leída el ${comparison.readAt}`);
  return comparison;
}

// What only the Focus town gets: its hourly sensor, INA's River forecast and the
// Rain forecast. Each part is optional: if it cannot be read, the Snapshot still
// goes out and the page leaves that part out. One request at a time, since INA
// turns away several at once.
async function collectFocus(now, station, scale) {
  const { id, position } = station;
  const source = INA_SOURCES[id];
  const from = new Date(now - HISTORY_DAYS * DAY);
  const until = new Date(now + DAY);

  const sensor =
    (await optional(`sensor ${id}`, async () =>
      readSensor(await fetchJson(inaUrls.observaciones([source.sensor], from, until))).filter((o) => o.at <= now),
    )) ?? [];
  const updated = withSensor(station, sensor);
  const readingAt = updated.reading && Date.parse(updated.reading.observedAt);

  const [forecast, fit] =
    (await optional(`pronóstico ${id}`, async () => {
      const run = await fetchJson(inaUrls.forecast(source.model, source.forecast));
      return [buildForecast(run, now, readingAt), modelFit(run, sensor)];
    })) ?? [];
  const rain = position && (await optional(`lluvia ${id}`, async () => buildRain(await fetchJson(rainUrl(position)), now)));

  // What each source gives for the hour of Prefectura's latest height.
  const atScale = scale?.height != null && sensor.find((o) => o.at === Date.parse(scale.observedAt));

  return {
    station: updated,
    id,
    history: sensor.map(({ at, height }) => [at / 1000, height]),
    check: atScale ? { at: scale.observedAt, prefectura: scale.height, sensor: atScale.height } : null,
    forecast: forecast ?? null,
    fit: fit ?? null,
    rain: rain ?? null,
  };
}

async function optional(what, read) {
  try {
    return await read();
  } catch (error) {
    console.warn(`No se pudo leer ${what}: ${error.message}${error.cause?.code ? ` (${error.cause.code})` : ''}`);
    return null;
  }
}

export async function collectSnapshot(now = Date.now()) {
  const { stations, focus, comparison } = await collectIna(now);
  const readAt = new Date().toISOString();
  return {
    collectedAt: readAt,
    sources: {
      ina: { name: 'INA', readAt },
    },
    stations,
    focus,
    comparison,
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
