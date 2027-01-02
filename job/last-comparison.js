// What Prefectura's table said on 21 December 2026, read by hand: the last resort, when the job
// cannot reach it and no later table was saved (`savedComparison`, ADR 0010). Heights too old are left out by the page, levels are kept.
// Station id → Prefectura's levels, height and hour.

const scales = {
  8: { alertLevel: 10.5, evacuationLevel: 13.5, height: 2.6, observedAt: '2026-12-21T15:00:00.000Z' }, // Andresito
  9: { alertLevel: 25, evacuationLevel: 28, height: 33.15, observedAt: '2026-12-21T18:00:00.000Z' }, // Puerto Iguazú
  10: { alertLevel: 29, evacuationLevel: 31, height: 31.6, observedAt: '2026-12-21T15:00:00.000Z' }, // Libertad
  11: { alertLevel: 23, evacuationLevel: 25, height: 23.85, observedAt: '2026-12-21T21:00:00.000Z' }, // El Dorado
  12: { alertLevel: 14.5, evacuationLevel: 15.5, height: 18.8, observedAt: '2026-12-22T00:00:00.000Z' }, // Libertador
  13: { alertLevel: 9.3, evacuationLevel: 9.8, height: 9.92, observedAt: '2026-12-21T03:00:00.000Z' }, // Santa Ana
  14: { alertLevel: 11, evacuationLevel: 12, height: 9.81, observedAt: '2026-12-21T15:00:00.000Z' }, // Posadas
  15: { alertLevel: 3.5, evacuationLevel: 4, height: 4.97, observedAt: '2026-12-22T00:00:00.000Z' }, // Ituzaingó
  16: { alertLevel: 7, evacuationLevel: 7.5, height: 7.28, observedAt: '2026-12-22T01:00:00.000Z' }, // Itá Ibaté
  17: { alertLevel: 6.8, evacuationLevel: 7.5, height: 8.97, observedAt: '2026-12-22T00:00:00.000Z' }, // Itatí
  18: { alertLevel: 6.5, evacuationLevel: 7, height: 8.61, observedAt: '2026-12-22T00:00:00.000Z' }, // Paso de la Patria
  19: { alertLevel: 6.5, evacuationLevel: 7, height: 8.05, observedAt: '2026-12-21T23:00:00.000Z' }, // Corrientes
  20: { alertLevel: 6, evacuationLevel: 6.5, height: 7.83, observedAt: '2026-12-22T01:00:00.000Z' }, // Barranqueras
  21: { alertLevel: 6.5, evacuationLevel: 7, height: 6.5, observedAt: '2026-12-21T23:00:00.000Z' }, // Empedrado
  22: { alertLevel: 6, evacuationLevel: 6.4, height: 6.52, observedAt: '2026-12-22T00:00:00.000Z' }, // Bella Vista
  23: { alertLevel: 5.2, evacuationLevel: 5.7, height: 5.73, observedAt: '2026-12-22T00:00:00.000Z' }, // Goya
  24: { alertLevel: 5.1, evacuationLevel: 5.3, height: 5.42, observedAt: '2026-12-22T00:00:00.000Z' }, // Reconquista
  25: { alertLevel: 5, evacuationLevel: 5.4, height: 5.26, observedAt: '2026-12-21T21:00:00.000Z' }, // Esquina
  26: { alertLevel: 5.8, evacuationLevel: 6.15, height: 6, observedAt: '2026-12-21T21:00:00.000Z' }, // La Paz
  27: { alertLevel: 6.9, evacuationLevel: 7.25, height: 5.85, observedAt: '2026-12-21T15:00:00.000Z' }, // Santa Elena
  28: { alertLevel: 5.5, evacuationLevel: 6, height: 5.68, observedAt: '2026-12-21T21:00:00.000Z' }, // Hernandarias
  29: { alertLevel: 4.7, evacuationLevel: 5, height: 5.21, observedAt: '2026-12-22T00:00:00.000Z' }, // Paraná
  30: { alertLevel: 5.3, evacuationLevel: 5.7, height: 5.31, observedAt: '2026-12-21T15:00:00.000Z' }, // Santa Fe
  31: { alertLevel: 5.3, evacuationLevel: 5.5, height: 5.49, observedAt: '2026-12-21T21:00:00.000Z' }, // Diamante
  32: { alertLevel: 4.6, evacuationLevel: 4.9, height: 5.11, observedAt: '2026-12-22T00:00:00.000Z' }, // Victoria
  33: { alertLevel: 5.2, evacuationLevel: 5.7, height: 5.24, observedAt: '2026-12-21T15:00:00.000Z' }, // San Lorenzo (San Martín)
  34: { alertLevel: 5, evacuationLevel: 5.3, height: 4.89, observedAt: '2026-12-21T15:00:00.000Z' }, // Rosario
  35: { alertLevel: 4, evacuationLevel: 4.5, height: 4.11, observedAt: '2026-12-21T21:00:00.000Z' }, // Villa Constitución
  36: { alertLevel: 4.2, evacuationLevel: 5, height: 3.76, observedAt: '2026-12-21T15:00:00.000Z' }, // San Nicolás
  37: { alertLevel: 3.5, evacuationLevel: 4, height: 3.42, observedAt: '2026-12-21T15:00:00.000Z' }, // Ramallo
  38: { alertLevel: 3.4, evacuationLevel: 3.6, height: 2.84, observedAt: '2026-12-21T15:00:00.000Z' }, // San Pedro
  39: { alertLevel: 2.7, evacuationLevel: 3.1, height: 2.6, observedAt: '2026-12-21T15:00:00.000Z' }, // Baradero
  40: { alertLevel: 2.2, evacuationLevel: 2.45, height: 0.73, observedAt: '2026-12-21T15:00:00.000Z' }, // Zárate
  41: { alertLevel: 2.2, evacuationLevel: 2.45, height: 1, observedAt: '2026-12-21T15:00:00.000Z' }, // Campana
  42: { alertLevel: 3, evacuationLevel: 3.5, height: 0.8, observedAt: '2026-12-21T15:00:00.000Z' }, // Escobar
  43: { alertLevel: 2.3, evacuationLevel: 2.6, height: 1.8, observedAt: '2026-12-21T15:00:00.000Z' }, // Villa Paranacito
  44: { alertLevel: 2.85, evacuationLevel: 3, height: 2.1, observedAt: '2026-12-21T15:00:00.000Z' }, // Canal Nuevo
  45: { alertLevel: 2, evacuationLevel: 2.3, height: 1.65, observedAt: '2026-12-21T15:00:00.000Z' }, // Ibicuy
  46: { alertLevel: 4.5, evacuationLevel: 5, height: 3.86, observedAt: '2026-12-21T15:00:00.000Z' }, // Puerto Ruiz
  47: { alertLevel: 2.5, evacuationLevel: 5, height: 1.18, observedAt: '2026-12-21T15:00:00.000Z' }, // Martín García
  48: { alertLevel: 2.2, evacuationLevel: 2.4, height: 1.6, observedAt: '2026-12-21T15:00:00.000Z' }, // Guazucito
  49: { alertLevel: 3.3, evacuationLevel: 3.8, height: 1, observedAt: '2026-12-21T15:00:00.000Z' }, // Tigre
  50: { alertLevel: 2.3, evacuationLevel: 2.8, height: 0.9, observedAt: '2026-12-21T16:00:00.000Z' }, // Dique Luján
  51: { alertLevel: 3.2, evacuationLevel: 3.8, height: 1.9, observedAt: '2026-12-21T15:00:00.000Z' }, // Chaná Miní
  52: { alertLevel: 3, evacuationLevel: 3.5, height: 0.8, observedAt: '2026-12-21T15:00:00.000Z' }, // San Fernando
  53: { alertLevel: 3, evacuationLevel: 3.5, height: 1, observedAt: '2026-12-21T15:00:00.000Z' }, // San Isidro
  54: { alertLevel: 3, evacuationLevel: 3.8, height: 0.9, observedAt: '2026-12-21T15:00:00.000Z' }, // Olivos
  55: { alertLevel: 5.35, evacuationLevel: 6, height: 8.93, observedAt: '2026-12-22T00:00:00.000Z' }, // Puerto Pilcomayo
  56: { alertLevel: 6, evacuationLevel: 6.4, height: null, observedAt: '2026-12-22T00:00:00.000Z' }, // Bouvier
  57: { alertLevel: 7.8, evacuationLevel: 8.3, height: 9.1, observedAt: '2026-12-22T00:00:00.000Z' }, // Puerto Formosa
  58: { alertLevel: 6.5, evacuationLevel: 7, height: 7.81, observedAt: '2026-12-22T00:00:00.000Z' }, // Bermejo
  59: { alertLevel: 6.2, evacuationLevel: 6.8, height: 8.78, observedAt: '2026-12-21T09:00:00.000Z' }, // Isla del Cerrito
  61: { alertLevel: 11, evacuationLevel: 13, height: 3.3, observedAt: '2026-12-21T15:00:00.000Z' }, // El Soberbio
  63: { alertLevel: 8, evacuationLevel: 12, height: 5.1, observedAt: '2026-12-21T15:00:00.000Z' }, // Alba Posse
  64: { alertLevel: 7, evacuationLevel: 9, height: 4.85, observedAt: '2026-12-21T15:00:00.000Z' }, // Panambí
  65: { alertLevel: 8, evacuationLevel: 10, height: 4.5, observedAt: '2026-12-21T15:00:00.000Z' }, // San Javier
  66: { alertLevel: 16.5, evacuationLevel: 17.5, height: 4.5, observedAt: '2026-12-21T15:00:00.000Z' }, // Puerto Concepción
  67: { alertLevel: 12, evacuationLevel: 14, height: 6.3, observedAt: '2026-12-21T15:00:00.000Z' }, // Garruchos
  68: { alertLevel: 11.5, evacuationLevel: 12.5, height: 7.92, observedAt: '2026-12-21T15:00:00.000Z' }, // Santo Tomé
  69: { alertLevel: 9.5, evacuationLevel: 11, height: 8.73, observedAt: '2026-12-21T15:00:00.000Z' }, // Alvear
  70: { alertLevel: 9.5, evacuationLevel: 11.5, height: 8.64, observedAt: '2026-12-21T15:00:00.000Z' }, // La Cruz
  71: { alertLevel: 9.5, evacuationLevel: 10.5, height: 8.4, observedAt: '2026-12-21T15:00:00.000Z' }, // Yapeyú
  72: { alertLevel: 7.5, evacuationLevel: 8.5, height: 8, observedAt: '2026-12-21T15:00:00.000Z' }, // Paso de los Libres
  73: { alertLevel: 7.9, evacuationLevel: 10.8, height: 7.25, observedAt: '2026-12-21T15:00:00.000Z' }, // Bompland
  74: { alertLevel: 7.5, evacuationLevel: 8.5, height: 5.95, observedAt: '2026-12-21T15:00:00.000Z' }, // Monte Caseros
  75: { alertLevel: 10.3, evacuationLevel: 12, height: 7.24, observedAt: '2026-12-21T15:00:00.000Z' }, // Mocoretá
  76: { alertLevel: 3.9, evacuationLevel: 4.2, height: 0.24, observedAt: '2026-12-21T15:00:00.000Z' }, // Federación
  77: { alertLevel: 35.8, evacuationLevel: 36.3, height: 32.24, observedAt: '2026-12-21T15:00:00.000Z' }, // Salto Grande Arriba
  78: { alertLevel: 17.3, evacuationLevel: 17.8, height: 13.01, observedAt: '2026-12-21T15:00:00.000Z' }, // Salto Grande Abajo
  79: { alertLevel: 11, evacuationLevel: 12.5, height: 9.99, observedAt: '2026-12-21T15:00:00.000Z' }, // Concordia
  80: { alertLevel: 7.1, evacuationLevel: 7.9, height: 6.03, observedAt: '2026-12-21T15:00:00.000Z' }, // Colón
  81: { alertLevel: 5.3, evacuationLevel: 6.3, height: 4.64, observedAt: '2026-12-21T15:00:00.000Z' }, // Concepción del Uruguay
  82: { alertLevel: 5.3, evacuationLevel: 6.3, height: 3.78, observedAt: '2026-12-21T15:00:00.000Z' }, // Campichuelo
  84: { alertLevel: 2.9, evacuationLevel: 3.1, height: 2.2, observedAt: '2026-12-21T15:00:00.000Z' }, // Boca Gualeguaychú
  85: { alertLevel: 3.3, evacuationLevel: 3.9, height: 1.02, observedAt: '2026-12-21T15:00:00.000Z' }, // Buenos Aires
  86: { alertLevel: 2.5, evacuationLevel: 2.8, height: 1.3, observedAt: '2026-12-21T15:00:00.000Z' }, // La Plata
  99: { alertLevel: 3.5, evacuationLevel: 3.8, height: 2.34, observedAt: '2026-12-21T15:00:00.000Z' }, // Gualeguaychú
  131: { alertLevel: 9.5, evacuationLevel: 10, height: 8.95, observedAt: '2026-12-21T15:00:00.000Z' }, // Puerto Maní
  5430: { alertLevel: 36.15, evacuationLevel: 36.45, height: 32.49, observedAt: '2026-12-21T15:00:00.000Z' }, // Federación Embalse
};

export const LAST_COMPARISON = {
  readAt: '2026-12-22T02:05:24.000Z',
  kept: true,
  compared: 79,
  scales,
  differing: Object.fromEntries(
    [21, 32, 34, 40, 59, 61, 63, 64, 66, 77, 5430].map((id) => [id, { alertLevel: scales[id].alertLevel, evacuationLevel: scales[id].evacuationLevel }]),
  ),
};
