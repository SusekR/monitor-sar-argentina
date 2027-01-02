// Prefectura Naval Argentina reads the river scales that INA republishes. We read
// its public table only to check INA against it: the levels each one publishes and,
// for the Focus town, the height both report for the same hour.

export const PREFECTURA_URL = 'https://contenidosweb.prefecturanaval.gob.ar/alturas/';

const MONTHS = {
  JAN: 1, ENE: 1, FEB: 2, MAR: 3, APR: 4, ABR: 4, MAY: 5, JUN: 6, JUL: 7,
  AUG: 8, AGO: 8, SEP: 9, SET: 9, OCT: 10, NOV: 11, DEC: 12, DIC: 12,
};

const number = (text) => (text && Number.isFinite(Number(text)) ? Number(text) : null);

// "21/DEC/26 - 1200", Argentine time → ISO, or null.
export function readTime(text) {
  const [, day, month, year, hour, minute] = /^(\d\d)\/([A-Z]{3})\/(\d\d) - (\d\d)(\d\d)$/.exec(text ?? '') ?? [];
  if (!MONTHS[month]) return null;
  const pad = (n) => String(n).padStart(2, '0');
  return new Date(`20${year}-${pad(MONTHS[month])}-${day}T${hour}:${minute}:00-03:00`).toISOString();
}

// Prefectura's own id for each scale → { alertLevel, evacuationLevel, height, observedAt }.
export function readPrefectura(html) {
  const scales = new Map();
  for (const row of html.split('<tr').slice(1)) {
    const id = /[?&]id=(\d+)/.exec(row)?.[1];
    if (!id) continue;
    const cell = (label) =>
      new RegExp(`data-label="${label}:?"[^>]*>([\\s\\S]*?)</t[dh]>`).exec(row)?.[1].replace(/<[^>]+>/g, '').trim();
    scales.set(id, {
      alertLevel: number(cell('Alerta')),
      evacuationLevel: number(cell('Evacuación')),
      height: number(cell('Ultimo Registro')),
      observedAt: readTime(cell('Fecha Hora')),
    });
  }
  if (!scales.size) throw new Error('la tabla de Prefectura no tiene filas');
  return scales;
}

// INA's `id_externo` is Prefectura's id, except for these Stations, matched by hand: same
// name and river, and the same height at the same hour on 21 December 2026.
const MATCHED = { 58: '520', 59: '530', 63: '532', 64: '533' }; // Bermejo, Isla del Cerrito, Alba Posse, Panambí

export const prefecturaId = ({ id, id_externo }) => MATCHED[id] ?? String(id_externo);

// Every Station found in Prefectura's table, and those whose levels differ:
// { readAt, compared, scales: { [Station id]: scale }, differing: { [Station id]: levels } }.
export function compareLevels(estaciones, scales, readAt) {
  const differing = {};
  const matched = {};
  let compared = 0;
  for (const e of estaciones) {
    const scale = scales.get(prefecturaId(e));
    if (!scale) continue;
    compared++;
    matched[e.id] = scale;
    const { alertLevel, evacuationLevel } = scale;
    if (alertLevel === number(e.nivel_alerta) && evacuationLevel === number(e.nivel_evacuacion)) continue;
    differing[e.id] = { alertLevel, evacuationLevel };
  }
  return { readAt, compared, scales: matched, differing };
}

// The table to show when Prefectura cannot be read now: the newest of those saved before, as
// it was read then, each height with its own hour. `kept` has the page say so.
export function lastRead(...comparisons) {
  const saved = comparisons.filter((c) => Date.parse(c?.readAt) && c.scales && Object.keys(c.scales).length);
  if (!saved.length) return null;
  return { ...saved.reduce((a, b) => (Date.parse(b.readAt) > Date.parse(a.readAt) ? b : a)), kept: true };
}
