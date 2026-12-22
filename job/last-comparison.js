// The differences read from Prefectura on 21 December 2026, used when its page
// cannot be read. Station id → Prefectura's levels.

export const LAST_COMPARISON = {
  readAt: '2026-12-22T00:57:00.000Z',
  compared: 79,
  differing: {
    21: { alertLevel: 6.5, evacuationLevel: 7 }, // Empedrado
    32: { alertLevel: 4.6, evacuationLevel: 4.9 }, // Victoria
    34: { alertLevel: 5, evacuationLevel: 5.3 }, // Rosario
    40: { alertLevel: 2.2, evacuationLevel: 2.45 }, // Zárate
    59: { alertLevel: 6.2, evacuationLevel: 6.8 }, // Isla del Cerrito
    61: { alertLevel: 11, evacuationLevel: 13 }, // El Soberbio
    63: { alertLevel: 8, evacuationLevel: 12 }, // Alba Posse
    64: { alertLevel: 7, evacuationLevel: 9 }, // Panambí
    66: { alertLevel: 16.5, evacuationLevel: 17.5 }, // Puerto Concepción
    77: { alertLevel: 35.8, evacuationLevel: 36.3 }, // Salto Grande Arriba
    5430: { alertLevel: 36.15, evacuationLevel: 36.45 }, // Federación Embalse
  },
};
