// What INA expects around Zárate further ahead than its 4-day forecast, as the group worded it
// (2 January 2027). It is copied by hand from INA's daily report and nothing renews it: when INA
// changes the date, change it here, with the report's day and its link. It has no end of its own,
// so that it does not vanish on the very day it speaks of: set OUTLOOK to null to take it away,
// or give it an `until` (an ISO date) from which it is no longer shown.

export const OUTLOOK = {
  text: 'La crecida se sentiría con más fuerza en la zona de Zárate desde el 18 de enero.',
  source: 'Previsión del INA del 30/12 para el tramo San Pedro - Escobar.',
  href: 'https://alerta.ina.gob.ar/a5/diario/pdf/reporte_diario_2026-12-30.pdf',
  until: null,
};

export const outlookAt = (now, outlook = OUTLOOK) => (outlook && !(now >= Date.parse(outlook.until)) ? outlook : null);
