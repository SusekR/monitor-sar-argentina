// Reads SMN's Warnings (alertas) and Short-term notices (avisos a corto
// plazo). Each RSS feed links one CAP 1.2 file per item; each CAP file has
// one <info> block per time window, each with its own severity, validity
// and polygons. SMN's feeds send no CORS header, which is why the hourly job
// reads them (ADR 0003).
//
// Level: the colour word in the headline ("AVISO NARANJA") when there is
// one, otherwise CAP severity as SMN uses it: Moderate yellow, Severe
// orange, Extreme red.

import { CORRIDOR_BOUNDS } from '../site/lib/corridor.js';

const SMN = process.env.SMN_BASE ?? 'https://ssl.smn.gob.ar';
export const SMN_FEEDS = {
  warning: `${SMN}/feeds/CAP/alertas/rss_alertaCAP.xml`,
  notice: `${SMN}/feeds/CAP/avisocortoplazo/rss_acpCAP.xml`,
};

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (text) =>
  text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (whole, code) => {
      if (code[0] === '#') {
        const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
        return String.fromCodePoint(n);
      }
      return ENTITIES[code] ?? whole;
    })
    .trim();

// Namespace prefixes (cap:) are dropped before reading.
const plain = (xml) => xml.replace(/<(\/?)[a-z]+:/gi, '<$1');
const tag = (xml, name) => {
  const match = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(xml);
  return match ? decode(match[1]) : null;
};
const tags = (xml, name) =>
  [...xml.matchAll(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'g'))].map((m) => m[1]);

export function parseRss(xml) {
  return tags(plain(xml), 'item').map((item) => ({ title: tag(item, 'title'), link: tag(item, 'link') }));
}

const LEVEL_WORDS = { AMARILL: 'yellow', NARANJA: 'orange', ROJ: 'red' };
const SEVERITY_LEVELS = { Moderate: 'yellow', Severe: 'orange', Extreme: 'red' };

function levelOf(headline, severity) {
  const upper = (headline ?? '').toUpperCase();
  for (const [word, level] of Object.entries(LEVEL_WORDS)) {
    if (new RegExp(`\\b(ALERTA|AVISO)\\s+${word}`).test(upper)) return level;
  }
  return SEVERITY_LEVELS[severity] ?? null;
}

// SMN's CAP files on 21 December 2026 wrote UTC times with a "-03:00"
// label: read as labelled, notices were sent hours in the future, and
// Warning periods only fell on SMN's local day quarters (00–06, 06–12…)
// when read as UTC. A file whose `sent` time, as labelled, lies more than
// 30 minutes ahead of the moment it was read, but not when read as UTC, is
// read as UTC throughout. A file with honest labels is read as labelled.
const asUtc = (text) => Date.parse(text.replace(/([+-]\d\d:\d\d|Z)$/, '') + 'Z');

function timeReader(sentText, now) {
  const slack = 30 * 60 * 1000;
  const mislabelled =
    sentText && Date.parse(sentText) > now + slack && asUtc(sentText) <= now + slack;
  return (text) => {
    if (!text) return null;
    const t = mislabelled ? asUtc(text) : Date.parse(text);
    return Number.isFinite(t) ? new Date(t).toISOString() : null;
  };
}

function polygon(text) {
  return text
    .trim()
    .split(/\s+/)
    .map((pair) => pair.split(',').map(Number))
    .filter(([lat, lon]) => Number.isFinite(lat) && Number.isFinite(lon))
    .map(([lat, lon]) => [Math.round(lat * 100) / 100, Math.round(lon * 100) / 100]);
}

export function parseCap(xml, { kind, url, now = Date.now() }) {
  const alert = plain(xml);
  const iso = timeReader(tag(alert, 'sent'), now);
  const sent = iso(tag(alert, 'sent'));
  return tags(alert, 'info')
    .map((info) => {
      const headline = tag(info, 'headline');
      const areas = tags(info, 'area');
      const areaText = areas.map((a) => tag(a, 'areaDesc')).filter(Boolean).join(' ');
      return {
        kind,
        event: tag(info, 'event'),
        level: levelOf(headline, tag(info, 'severity')),
        headline,
        description: tag(info, 'description'),
        area: areaText || null,
        onset: iso(tag(info, 'onset') ?? tag(info, 'effective')) ?? sent,
        expires: iso(tag(info, 'expires')),
        polygons: areas.flatMap((a) => tags(a, 'polygon').map(polygon)).filter((p) => p.length >= 3),
        url,
      };
    })
    .filter((n) => n.level && n.expires && n.polygons.length);
}

function touchesCorridor(notice) {
  // The Corridor frame widened by a degree, so storms at its edge count.
  const [[south, west], [north, east]] = CORRIDOR_BOUNDS;
  return notice.polygons.some((p) =>
    p.some(([lat, lon]) => lat >= south - 1 && lat <= north + 1 && lon >= west - 1 && lon <= east + 1),
  );
}

// In force or still to come, touching the Corridor, each kept once.
export function selectNotices(notices, now, { corridorOnly = true } = {}) {
  const seen = new Set();
  return notices
    .filter((n) => Date.parse(n.expires) > now)
    .filter((n) => !corridorOnly || touchesCorridor(n))
    .filter((n) => {
      const key = JSON.stringify([n.kind, n.event, n.level, n.onset, n.expires, n.polygons[0]]);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => (a.onset < b.onset ? -1 : a.onset > b.onset ? 1 : 0));
}
