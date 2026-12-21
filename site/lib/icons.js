// One shape per Station status, so status never depends on colour alone:
// evacuation an octagon, alert a triangle, normal a circle with a tick,
// no data a dashed circle with a dash. The inner mark takes --icon-mark,
// so an icon drawn on its own status colour (in a badge) stays readable.

const svg = (body) =>
  `<svg class="status-icon" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">${body}</svg>`;

const ICONS = {
  evacuation: svg(
    '<polygon points="7.2,1 16.8,1 23,7.2 23,16.8 16.8,23 7.2,23 1,16.8 1,7.2" fill="currentColor"/>' +
      '<rect x="10.6" y="5.5" width="2.8" height="8.5" rx="1" style="fill:var(--icon-mark,#fff)"/>' +
      '<circle cx="12" cy="17.6" r="1.7" style="fill:var(--icon-mark,#fff)"/>',
  ),
  alert: svg(
    '<path d="M12 1.5 23.2 21.5H.8Z" fill="currentColor" stroke="#1a1a1a" stroke-width="1.4" stroke-linejoin="round"/>' +
      '<rect x="10.7" y="8" width="2.6" height="7.2" rx="1" style="fill:var(--icon-mark,#1a1a1a)"/>' +
      '<circle cx="12" cy="18.2" r="1.5" style="fill:var(--icon-mark,#1a1a1a)"/>',
  ),
  normal: svg(
    '<circle cx="12" cy="12" r="11" fill="currentColor"/>' +
      '<path d="M6.5 12.5 10.3 16.2 17.6 8.3" fill="none" style="stroke:var(--icon-mark,#fff)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
  ),
  'no-data': svg(
    '<circle cx="12" cy="12" r="10" fill="#fff" stroke="currentColor" stroke-width="2.4" stroke-dasharray="4 3"/>' +
      '<rect x="7" y="10.8" width="10" height="2.6" rx="1" fill="currentColor"/>',
  ),
};

export function statusIcon(status) {
  return ICONS[status] ?? ICONS['no-data'];
}

// Marks an Old Reading wherever it appears.
export const clockIcon =
  '<svg class="clock-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">' +
  '<circle cx="12" cy="12" r="10" fill="#fff" stroke="currentColor" stroke-width="2.6"/>' +
  '<path d="M12 6.5V12l3.8 2.6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>' +
  '</svg>';

// Marks a Station forecast to exceed a level: an upward arrow in a circle.
export const forecastIcon =
  '<svg class="forecast-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">' +
  '<circle cx="12" cy="12" r="10.5" fill="#fff" stroke="currentColor" stroke-width="2.4"/>' +
  '<path d="M12 17.5V7M7.5 11 12 6.5 16.5 11" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
  '</svg>';
