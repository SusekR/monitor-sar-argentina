// CONAE's daily Flood extent (joint VIIRS/ABI flood product). The page loads
// the images straight from CONAE's WMS, which allows it (ADR 0003); the job
// only records which layer holds which day, read from the layer titles
// ("FL diario ABI/VIIRS 2026-12-20").

const BASE = process.env.CONAE_WMS ?? 'https://geoservicios2.conae.gov.ar/geoserver/Inundaciones/wms';
export const CONAE_CAPABILITIES = `${BASE}?service=WMS&version=1.3.0&request=GetCapabilities`;

// → [{ layer, date: 'YYYY-MM-DD' }], most recent first
export function parseFloodDays(xml) {
  const days = [];
  for (const match of xml.matchAll(/<Name>([^<]*_FLD_(\d+))<\/Name>\s*<Title>([^<]*)<\/Title>/g)) {
    const date = /(\d{4}-\d{2}-\d{2})/.exec(match[3])?.[1];
    if (date) days.push({ layer: match[1], date });
  }
  return days.sort((a, b) => (a.date < b.date ? 1 : -1));
}
