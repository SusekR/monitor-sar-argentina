// The list of SMN Warnings and Short-term notices beside the map.

import { LEVELS, inForce, inForceNow, stationsInArea } from './lib/notices.js';
import { formatArgentineTime } from './lib/format.js';
import { escapeHtml } from './lib/html.js';

const LEVEL_ORDER = { red: 0, orange: 1, yellow: 2 };
const KIND = { warning: 'Alerta', notice: 'Aviso a corto plazo' };

// In force now first, worst level first; then those still to come, soonest first.
export function noticesToShow(notices, now) {
  return (notices ?? [])
    .filter((n) => inForce(n, now))
    .map((n, index) => ({ ...n, index, now: inForceNow(n, now) }))
    .sort(
      (a, b) =>
        Number(b.now) - Number(a.now) ||
        (a.now ? LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] : 0) ||
        (a.onset < b.onset ? -1 : a.onset > b.onset ? 1 : 0) ||
        LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level],
    );
}

export function levelSwatch(level) {
  return `<span class="level-swatch level-${level}" aria-hidden="true"></span>`;
}

function validity(notice) {
  if (notice.now) return `Vigente hasta el ${formatArgentineTime(notice.expires)}`;
  return `Desde el ${formatArgentineTime(notice.onset)} hasta el ${formatArgentineTime(notice.expires)}`;
}

function areaText(notice, stations) {
  if (notice.area) {
    const text = notice.area.length > 220 ? `${notice.area.slice(0, 217)}…` : notice.area;
    return escapeHtml(text);
  }
  const inside = stationsInArea(stations, notice).map((s) => s.name);
  if (inside.length === 0) return 'Zona dibujada en el mapa; no incluye estaciones de los ríos.';
  const names = inside.length > 6 ? `${inside.slice(0, 6).join(', ')} y ${inside.length - 6} más` : inside.join(', ');
  return `Zona dibujada en el mapa. Estaciones dentro: ${escapeHtml(names)}.`;
}

export function renderNotices(notices, stations, now, selectedIndex) {
  if (!notices.length) {
    return '<p class="notices-empty">No hay alertas ni avisos del SMN vigentes que toquen el corredor.</p>';
  }
  return `<ol class="notice-list">${notices
    .map((n) => {
      const level = LEVELS[n.level];
      return `
      <li class="notice level-${n.level}${n.index === selectedIndex ? ' is-selected' : ''}">
        <button type="button" class="notice-button" data-notice="${n.index}">
          <span class="notice-level">${levelSwatch(n.level)}${KIND[n.kind]} ${level.word}${n.now ? '' : ' · próxima'}</span>
          <span class="notice-event">${escapeHtml(n.event)}</span>
          <span class="notice-when">${validity(n)}</span>
          <span class="notice-area">${areaText(n, stations)}</span>
        </button>
      </li>`;
    })
    .join('')}</ol>`;
}

export function noticesSummary(notices) {
  const current = notices.filter((n) => n.now);
  if (!current.length) {
    return notices.length ? `${notices.length} próximas, ninguna vigente ahora` : 'ninguna vigente';
  }
  const worst = current.reduce((w, n) => (LEVEL_ORDER[n.level] < LEVEL_ORDER[w.level] ? n : w));
  const later = notices.length - current.length;
  return (
    `${levelSwatch(worst.level)}${current.length} vigentes, la peor ${LEVELS[worst.level].word}` +
    (later ? ` · ${later} próximas` : '')
  );
}
