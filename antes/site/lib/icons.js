// A circle in the colour of the Station status, hollow when there is no data. The
// status is always also written beside it, or in the marker's name on the map.
export function statusIcon(status) {
  const hollow = status === 'no-data' || !status;
  return `<svg class="status-icon" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><circle cx="8" cy="8" r="${hollow ? 6 : 7}" ${hollow ? 'fill="#fff" stroke="currentColor" stroke-width="2.5"' : 'fill="currentColor"'}/></svg>`;
}
