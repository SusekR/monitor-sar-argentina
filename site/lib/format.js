// How numbers and times are written on screen, in Argentine Spanish.

const metres = new Intl.NumberFormat('es-AR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatMetres(height) {
  if (height === null || height === undefined || !Number.isFinite(height)) return '—';
  return `${metres.format(height)} m`;
}

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// Data age: time since the source observed what is shown.
export function formatDataAge(ms) {
  if (ms < MINUTE) return 'hace menos de 1 min';
  if (ms < HOUR) return `hace ${Math.floor(ms / MINUTE)} min`;
  if (ms < 2 * DAY) return `hace ${Math.floor(ms / HOUR)} h`;
  return `hace ${Math.floor(ms / DAY)} días`;
}

const argentineTime = new Intl.DateTimeFormat('es-AR', {
  timeZone: 'America/Argentina/Buenos_Aires',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function formatArgentineTime(iso) {
  const parts = Object.fromEntries(
    argentineTime.formatToParts(new Date(iso)).map((p) => [p.type, p.value]),
  );
  return `${parts.day}/${parts.month} ${parts.hour}:${parts.minute}`;
}
