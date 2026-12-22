// The Focus: the town the group watches first, and the Stations that tell what
// is on its way to it. INA Station ids, in the order the water travels.

export const ZARATE = 40;
export const FOCUS_IDS = [ZARATE];

// INA series for each Focus town, besides its daily Readings: the hourly sensor
// (Paraná Las Palmas - Zárate, same zero and same levels as the Prefectura scale)
// and the 4-day forecast of INA's Delta model.
export const INA_SOURCES = {
  [ZARATE]: { sensor: 29437, model: 489, forecast: 29534 },
};

// Station id → INA series of an automatic sensor of the Red Hidrológica Nacional beside the
// scale. Chosen on 21 December 2026 because over nine days they gave the scale's height at
// the same hour within 0.13 m. The job checks each one again every hour.
export const SENSORS = {
  19: 6764, // Corrientes
  23: 32710, // Goya
  26: 32631, // La Paz
  29: 29440, // Paraná
  30: 34093, // Santa Fe
  31: 29439, // Diamante
  32: 29438, // Victoria
  34: 29435, // Rosario
  35: 29436, // Villa Constitución
  59: 34035, // Isla del Cerrito
  81: 32926, // Concepción del Uruguay
};

// Down the Paraná: Corrientes, Goya, Paraná, Rosario, San Nicolás, San Pedro.
export const UPSTREAM_IDS = [19, 23, 29, 34, 36, 38];

// Below it, where the Río de la Plata pushes back up: San Fernando.
export const DOWNSTREAM_ID = 52;
