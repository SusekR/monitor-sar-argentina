// "Old" as GLOSSARY.md defines it. Old data stays visible and is marked.

const HOUR = 60 * 60 * 1000;

export const isOldReading = (reading, now) => now - Date.parse(reading.observedAt) > 36 * HOUR;
export const isOldSnapshot = (snapshot, now) => now - Date.parse(snapshot.collectedAt) > 3 * HOUR;
