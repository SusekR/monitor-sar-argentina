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
  // For Argentina the browser writes "1/1" even when asked for two digits, and the rest of the
  // page reads the day and the hour by their place.
  const two = (value) => value.padStart(2, '0');
  return `${two(parts.day)}/${two(parts.month)} ${two(parts.hour)}:${two(parts.minute)}`;
}

const yearName = new Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric' });

// "21/12/2026 22:05"
export function formatDateTime(iso) {
  const [day, time] = formatArgentineTime(iso).split(' ');
  return `${day}/${yearName.format(new Date(iso))} ${time}`;
}

const dayName = new Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', weekday: 'short' });

// "lun 21", for the days along the chart.
export function formatDay(at) {
  return `${dayName.format(new Date(at)).replace('.', '')} ${formatArgentineTime(at).slice(0, 2)}`;
}

// "hoy 22:00", "mañana 10:00" or "mié 23/12 10:00".
export function formatWhen(iso, now) {
  const text = formatArgentineTime(iso);
  const day = text.slice(0, 5);
  const word =
    day === formatArgentineTime(now).slice(0, 5)
      ? 'hoy'
      : day === formatArgentineTime(now + DAY).slice(0, 5)
        ? 'mañana'
        : `${dayName.format(new Date(iso)).replace('.', '')} ${day}`;
  return `${word} ${text.slice(6)}`;
}
