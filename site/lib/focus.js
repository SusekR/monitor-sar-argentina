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

// Down the Paraná: Corrientes, Goya, Paraná, Rosario, San Nicolás, San Pedro.
export const UPSTREAM_IDS = [19, 23, 29, 34, 36, 38];

// Below it, where the Río de la Plata pushes back up: San Fernando.
export const DOWNSTREAM_ID = 52;
