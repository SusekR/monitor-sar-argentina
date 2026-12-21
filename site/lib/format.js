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

// Trend beside a Reading: an arrow and the change over 24 hours.
export function formatTrend(trend) {
  if (!trend) return null;
  const size = metres.format(Math.abs(trend.change));
  if (trend.direction === 'rising') {
    return { arrow: '↑', text: `+${size} m en 24 h`, spoken: `subió ${size} m en 24 horas` };
  }
  if (trend.direction === 'falling') {
    return { arrow: '↓', text: `−${size} m en 24 h`, spoken: `bajó ${size} m en 24 horas` };
  }
  return { arrow: '→', text: 'sin cambio en 24 h', spoken: 'sin cambio en 24 horas' };
}

// The "forecast to exceed" mark: "Pronóstico: superará evacuación el 22/12".
export function formatForecastMark(mark) {
  const level = mark.level === 'evacuation' ? 'evacuación' : 'alerta';
  const day = formatArgentineTime(mark.date).split(' ')[0];
  return `Pronóstico: superará ${level} el ${day}`;
}
