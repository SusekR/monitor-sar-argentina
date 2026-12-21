// Rain forecast shading: millimetres to a class, light blue to deep purple.
// Under 1 mm is left unshaded. Each class also has a label for the legend.

export const RAIN_CLASSES = [
  { min: 1, label: '1 a 5', colour: '#c6dbef' },
  { min: 5, label: '5 a 10', colour: '#85bcdb' },
  { min: 10, label: '10 a 25', colour: '#4292c6' },
  { min: 25, label: '25 a 50', colour: '#1c5fa8' },
  { min: 50, label: '50 a 100', colour: '#6a3d9a' },
  { min: 100, label: 'más de 100', colour: '#3f007d' },
];

export function rainClass(mm) {
  if (mm === null || mm === undefined) return null;
  let found = null;
  for (const rainClass of RAIN_CLASSES) if (mm >= rainClass.min) found = rainClass;
  return found;
}
