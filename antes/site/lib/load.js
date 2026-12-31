// Reads the Snapshot and keeps the last good one on the phone, so that the page opens without
// signal (ADR 0002). `store` is a Cache, or null where the browser gives none.

const SNAPSHOT_URL = 'https://susekr.github.io/monitor-sar-argentina/data/snapshot.json';

export async function fetchSnapshot(fetch, store, timeoutMs = 30_000) {
  const response = await fetch(SNAPSHOT_URL, { cache: 'no-cache', signal: AbortSignal.timeout?.(timeoutMs) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const copy = response.clone();
  const snapshot = await response.json();
  // A full phone must not keep anyone from the data just read.
  await store?.put(SNAPSHOT_URL, copy).catch((error) => console.warn(error));
  return snapshot;
}

export async function savedSnapshot(store) {
  try {
    const response = await store?.match(SNAPSHOT_URL);
    return response ? await response.json() : null;
  } catch (error) {
    console.warn(error);
    return null;
  }
}

// A server's copy can lag behind the one shown; the page never goes back in time.
export const isNewer = (next, current) =>
  !current || Date.parse(next.collectedAt) > Date.parse(current.collectedAt);
