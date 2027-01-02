// Where anyone can check each figure, straight at its source.

import { INA_SOURCES, SENSORS } from './focus.js';

const INA_PORTAL = 'https://alerta.ina.gob.ar/pub/gui';

export const LINKS = {
  prefectura: 'https://contenidosweb.prefecturanaval.gob.ar/alturas/',
  inaMap: 'https://alerta.ina.gob.ar/pub/mapa',
  inaDelta: 'https://ina.gob.ar/alerta/index.php?seccion=10',
  // The same place and the same three models as job/rain.js, in Argentine time.
  openMeteo:
    'https://open-meteo.com/en/docs?latitude=-34.10&longitude=-59.01&hourly=precipitation&models=ecmwf_ifs025,gfs_seamless,icon_seamless&forecast_days=4&timezone=America%2FSao_Paulo',
  openMeteoLicence: 'https://open-meteo.com/en/licence',
  smn: 'https://www.smn.gob.ar/alertas',
  study2017: 'https://www.ina.gob.ar/delta/pdf/CONAGUA2017_DeltaParana-Interinstitucional.pdf',
  study2015: 'https://www.ina.gob.ar/delta/pdf/Estadistica_Delta_Parana_modelacion_hidrodinamica.pdf',
  code: 'https://github.com/susekr/monitor-sar-argentina',
  // INA reads each date as the start of that day, so it has to end tomorrow to show today.
  sensor: (seriesId, days = 7) => `${INA_PORTAL}/datos&seriesId=${seriesId}&timeStart=now-${days}days&timeEnd=now+1days&auto=true`,
  // A Station's own scale: its height (variable 2), whatever the series behind it.
  station: (id, days = 9) => `${INA_PORTAL}/datos&siteCode=${id}&varId=2&timeStart=now-${days}days&timeEnd=now+1days&auto=true`,
  forecast: (modelId, seriesId) =>
    `${INA_PORTAL}/datosProno&calId=${modelId}&seriesId=${seriesId}&timeStart=now-1days&timeEnd=now+5days&auto=true`,
};

// The page that published the height shown at this moment: { publisher, href }.
export function heightSource({ id, reading, fromSensor, peak24h }) {
  if (reading.source === 'Prefectura') return { publisher: 'Prefectura', href: LINKS.prefectura };
  const days = peak24h ? 2 : 9;
  const sensor = fromSensor && (INA_SOURCES[id]?.sensor ?? SENSORS[id]);
  return { publisher: 'el INA', href: sensor ? LINKS.sensor(sensor, days) : LINKS.station(id, days) };
}

// The one page that lists a Station's levels. INA's are on its map.
export const levelsSource = ({ levelsFrom }) =>
  levelsFrom === 'Prefectura' ? { publisher: 'Prefectura', href: LINKS.prefectura } : { publisher: 'el INA', href: LINKS.inaMap };

const attribute = (text) => text.replace(/[&"<>]/g, (c) => `&#${c.charCodeAt(0)};`);

// The small arrow beside a figure. One press opens the source itself, in another tab. `after` is
// the last word before it, kept on the same line.
export const origin = ({ publisher, href }, what, after = '') =>
  `<span class="keep">${after}<a class="origin" href="${attribute(href)}" target="_blank" rel="noopener" title="Ver en ${publisher}" aria-label="Ver ${attribute(what)} en ${publisher} (abre otra pestaña)"><svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l6-6M4.2 3H9v4.8"/></svg></a></span>`;
