// What the map names so a reader can find their way: [name, latitude, longitude, first
// zoom, last zoom]. When two names would touch, the one listed first stays.
// Cities: Natural Earth and GeoNames. Countries and provinces are placed by hand.

const FAR = 5;
const NEAR = 12;

export const PLACES = [
  ...group('country', [
    ['Argentina', -30.4, -62.4, FAR, 8.25],
    ['Uruguay', -32.8, -55.4, FAR, 8.25],
    ['Paraguay', -26.0, -56.5, FAR, 8.25],
    ['Brasil', -28.3, -53.2, FAR, 8.25],
    ['Uruguay', -34.06, -58.13, 8.5, NEAR],
  ]),
  // A river has several spots, each beside its own water and no other, and takes the
  // first where its name fits.
  ...group('river', [
    ['Río Paraná', -31.03, -61.4, FAR, 8.25],
    ['Río Paraná', -22.7, -55.9, FAR, 8.25],
    ['Río Uruguay', -30.2, -56.0, FAR, 8.25],
    ['Río Uruguay', -29.7, -55.2, FAR, 8.25],
    ['Río Uruguay', -29.0, -55.0, FAR, 8.25],
    ['Río Uruguay', -29.4, -54.6, FAR, 8.25],
    ['Río Uruguay', -28.7, -53.6, FAR, 8.25],
    ['Río Paraguay', -23.6, -58.7, FAR, 8.25],
    ['Río Paraguay', -25.6, -59.3, FAR, 8.25],
    ['Río Paraguay', -25.3, -56.3, FAR, 8.25],
    ['Paraná de las Palmas', -34.15, -58.72, 8.5, NEAR],
    ['Paraná de las Palmas', -34.2, -58.65, 8.5, NEAR],
    ['Río Uruguay', -33.75, -58.45, 8.5, NEAR],
  ]),
  ...group('water', [['Río de la Plata', -34.75, -57.6, 6.5, NEAR]]),
  ...group('city', [
    ['Buenos Aires', -34.6, -58.4, FAR, NEAR],
    ['Asunción', -25.29, -57.64, FAR, NEAR],
    ['Montevideo', -34.86, -56.17, FAR, NEAR],
    ['Posadas', -27.36, -55.89, FAR, NEAR],
    ['Santa Fe', -31.62, -60.69, FAR, NEAR],
    ['Formosa', -26.17, -58.18, FAR, NEAR],
    ['Porto Alegre', -30.05, -51.2, FAR, NEAR],
    ['Córdoba', -31.4, -64.18, FAR, NEAR],
    ['Concordia', -31.39, -58.02, FAR, NEAR],
    ['Florianópolis', -27.58, -48.52, FAR, NEAR],
    ['Foz do Iguaçu', -25.52, -54.53, 5.5, NEAR],
    ['Resistencia', -27.46, -58.99, 6.5, NEAR],
    ['La Plata', -34.91, -57.96, 6.5, NEAR],
    ['Reconquista', -29.15, -59.65, 6, NEAR],
    ['Pelotas', -31.75, -52.33, FAR, NEAR],
    ['Mar del Plata', -38.0, -57.58, FAR, NEAR],
    ['Paysandú', -32.32, -58.08, 6.5, NEAR],
    ['Gualeguaychú', -33.01, -58.52, 6.5, NEAR],
    ['Pergamino', -33.89, -60.57, 7, NEAR],
    ['Colonia', -34.46, -57.84, 7, NEAR],
    ['Luján', -34.57, -59.11, 8, NEAR],
    ['Pilar', -34.46, -58.91, 8, NEAR],
    ['San Antonio de Areco', -34.25, -59.47, 8, NEAR],
    ['Escobar', -34.35, -58.79, 9, NEAR],
    ['Carmelo', -34.0, -58.28, 8, NEAR],
    ['Nueva Palmira', -33.87, -58.41, 8, NEAR],
    ['Gualeguay', -33.14, -59.31, 7.5, NEAR],
  ]),
  ...group('province', [
    ['Buenos Aires', -36.0, -60.2, 5.25, 8.25],
    ['Santa Fe', -30.3, -61.0, 5.25, 8.25],
    ['Entre Ríos', -32.1, -59.2, 5.25, 8.25],
    ['Corrientes', -28.8, -57.8, 5.25, 8.25],
    ['Chaco', -26.6, -60.5, 5.25, 8.25],
    ['Formosa', -24.9, -60.0, 5.25, 8.25],
    ['Misiones', -26.9, -54.6, 5.25, 8.25],
    ['Córdoba', -32.2, -63.6, 5.25, 8.25],
    ['Santiago del Estero', -28.0, -62.9, 5.25, 8.25],
    ['Rio Grande do Sul', -29.7, -53.9, 5.25, 8.25],
    ['Santa Catarina', -27.2, -50.8, 5.25, 8.25],
    ['Buenos Aires', -34.4, -59.28, 8.5, NEAR],
    ['Entre Ríos', -33.78, -58.95, 8.5, NEAR],
  ]),
];

function group(kind, rows) {
  return rows.map(([name, lat, lon, from, to]) => ({ kind, name, position: [lat, lon], from, to }));
}
