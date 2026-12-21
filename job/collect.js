// The hourly job: reads every source once and writes one Snapshot.
//
//   node job/collect.js [--out site/data/snapshot.json] [--previous <url or path>]
//
// --previous is the Snapshot published last time. A source that cannot be
// read keeps its data from there. If no source has anything to show, the job
// exits with an error and writes nothing, so the published Snapshot stays.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { buildStations, inaUrls, seriesIndex } from './ina.js';
import { mergeSnapshot } from './merge.js';
import { FORECAST_URL, parseForecasts } from './ina-forecast.js';
import { SMN_FEEDS, parseRss, parseCap, selectNotices } from './smn.js';
import { CONAE_CAPABILITIES, parseFloodDays } from './conae.js';
import { footprintsUrl, parsePass, passDates } from './gfm.js';
import { RAIN_META_URL, RAIN_STEP, parseRain, rainGrid, rainUrl } from './rain.js';
import { CORRIDOR_BOUNDS } from '../site/lib/corridor.js';

const DAY = 24 * 60 * 60 * 1000;
// Readings are asked for this far back; a Station with nothing newer has no data.
const READINGS_WINDOW_DAYS = 8;
// Sentinel-1 passes over each place every few days; this many days back
// always holds some.
const RADAR_DAYS = 12;

export async function fetchJson(url, options) {
  return JSON.parse(await fetchText(url, { accept: 'application/json', ...options }));
}

export async function fetchText(url, { timeoutMs = 60_000, attempts = 3, accept = '*/*' } = {}) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(timeoutMs),
        headers: { accept, 'user-agent': 'monitor-sar (GitHub Actions)' },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status} en ${url}`);
      return await response.text();
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await new Promise((r) => setTimeout(r, 2000 * attempt));
    }
  }
  throw lastError;
}

async function collectIna(now) {
  const [estaciones, series] = await Promise.all([
    fetchJson(inaUrls.estaciones()),
    fetchJson(inaUrls.series()),
  ]);
  const seriesIds = [...seriesIndex(series).keys()];
  const observaciones = await fetchJson(
    inaUrls.observaciones(seriesIds, new Date(now - READINGS_WINDOW_DAYS * DAY), new Date(now + DAY)),
  );
  const stations = buildStations({ estaciones, series, observaciones, now });
  if (!stations.some((s) => s.reading)) throw new Error('INA no devolvió ninguna lectura');
  return { stations };
}

async function collectInaForecasts() {
  return { forecasts: parseForecasts(await fetchJson(FORECAST_URL)) };
}

// Every CAP file linked from both feeds. One unreadable file fails the whole
// source, so a Warning is never dropped silently.
async function collectSmn(now) {
  const notices = [];
  for (const [kind, feed] of Object.entries(SMN_FEEDS)) {
    const links = [...new Set(parseRss(await fetchText(feed)).map((item) => item.link))];
    for (const url of links) notices.push(...parseCap(await fetchText(url), { kind, url, now }));
  }
  return { notices: selectNotices(notices, now) };
}

async function collectConae() {
  const floodDays = parseFloodDays(await fetchText(CONAE_CAPABILITIES));
  if (!floodDays.length) throw new Error('CONAE no lista capas de agua en superficie');
  return { floodDays };
}

// Days on which Sentinel-1 passed over the Corridor, most recent first. One
// unreadable day fails the source, so a pass is never dropped silently.
async function collectGfm(now) {
  const days = passDates(now, RADAR_DAYS);
  const answers = await Promise.all(days.map((date) => fetchJson(footprintsUrl(date), { timeoutMs: 30_000 })));
  return { radarPasses: answers.map((json, i) => parsePass(json, days[i])).filter(Boolean) };
}

// Rain totals for the next 24, 48 and 72 hours on a grid over the Corridor,
// one request for all 130 points.
async function collectRain(now) {
  const points = rainGrid(CORRIDOR_BOUNDS, RAIN_STEP);
  const [forecast, meta] = await Promise.all([
    fetchJson(rainUrl(points)),
    fetchJson(RAIN_META_URL).catch(() => null), // the run time is a label; rain without it still shows
  ]);
  return { rain: parseRain(forecast, { points, meta, now }) };
}

// Each source's collector. A failure in one never stops the others.
const COLLECTORS = {
  conae: collectConae,
  gfm: collectGfm,
  ina: collectIna,
  inaForecast: collectInaForecasts,
  openMeteo: collectRain,
  smn: collectSmn,
};

async function runCollectors(now) {
  const entries = await Promise.all(
    Object.entries(COLLECTORS).map(async ([id, collect]) => {
      try {
        return [id, { ok: true, data: await collect(now) }];
      } catch (error) {
        console.error(`No se pudo leer ${id}: ${error.message}`);
        return [id, { ok: false, error: String(error.message ?? error).slice(0, 200) }];
      }
    }),
  );
  return Object.fromEntries(entries);
}

export async function readPrevious(location) {
  if (!location) return null;
  try {
    if (/^https?:/.test(location)) {
      const url = new URL(location);
      url.searchParams.set('t', Date.now()); // past any cache
      return await fetchJson(url.href, { attempts: 2, timeoutMs: 30_000 });
    }
    return JSON.parse(await readFile(location, 'utf8'));
  } catch (error) {
    console.error(`Sin Snapshot anterior (${location}): ${error.message}`);
    return null;
  }
}

export async function collectSnapshot({ previous = null, now = Date.now() } = {}) {
  const results = await runCollectors(now);
  return mergeSnapshot({ previous, results, collectedAt: new Date().toISOString() });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({
    options: {
      out: { type: 'string', default: 'site/data/snapshot.json' },
      previous: { type: 'string' },
    },
  });
  const previous = await readPrevious(values.previous);
  const snapshot = await collectSnapshot({ previous });
  if (!snapshot) {
    console.error('Ninguna fuente tiene datos: no se escribe un Snapshot nuevo.');
    process.exit(1);
  }
  await mkdir(dirname(values.out), { recursive: true });
  await writeFile(values.out, JSON.stringify(snapshot));
  const failing = Object.values(snapshot.sources).filter((s) => !s.ok).map((s) => s.name);
  const withReading = snapshot.stations.filter((s) => s.reading).length;
  console.log(
    `Snapshot ${snapshot.collectedAt}: ${snapshot.stations.length} Stations, ${withReading} with a Reading` +
      (failing.length ? `; kept last good data for ${failing.join(', ')}` : '') +
      ` → ${values.out}`,
  );
}
