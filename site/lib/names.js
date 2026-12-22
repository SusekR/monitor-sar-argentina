// INA writes rivers and provinces as joined-up capital codes ("PARANAMED",
// "ENTRERIOS"). These are only display names; the Snapshot keeps INA's codes.
// A code not listed here is shown exactly as INA writes it.

const RIVERS = {
  IGUAZU: 'Iguazú',
  // INA's code for the middle Paraná also covers Posadas and Iguazú, on the upper one.
  PARANAMED: 'Paraná',
  PARANAINF: 'Paraná',
  PARANADELASPALMAS: 'Paraná de las Palmas',
  PARANAIBICUY: 'Paraná Ibicuy',
  PARANAGUAZU: 'Paraná Guazú',
  BARRANQUERAS: 'Riacho Barranqueras',
  SANJAVIER: 'San Javier',
  VICTORIA: 'Victoria',
  BARADERO: 'Baradero',
  LATINTA: 'La Tinta',
  GUALEGUAY: 'Gualeguay',
  GUALEGUAYCHU: 'Gualeguaychú',
  RIODELAPLATA: 'Río de la Plata',
  LUJAN: 'Luján',
  CHANA: 'Chaná',
  PARAGUAY: 'Paraguay',
  URUGUAY: 'Uruguay',
};

const PROVINCES = {
  MISIONES: 'Misiones',
  CORRIENTES: 'Corrientes',
  CHACO: 'Chaco',
  SANTAFE: 'Santa Fe',
  ENTRERIOS: 'Entre Ríos',
  BUENOSAIRES: 'Buenos Aires',
  FORMOSA: 'Formosa',
  BRASIL: 'Brasil',
};

const lookup = (table) => (code) => {
  if (code === null || code === undefined) return null;
  return table[String(code).toUpperCase()] ?? code;
};

export const riverName = lookup(RIVERS);
export const provinceName = lookup(PROVINCES);
