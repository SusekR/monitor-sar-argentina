// Where anyone can check each figure, straight at its source.

const INA_PORTAL = 'https://alerta.ina.gob.ar/pub/gui';

export const LINKS = {
  prefectura: 'https://contenidosweb.prefecturanaval.gob.ar/alturas/',
  inaMap: 'https://alerta.ina.gob.ar/pub/mapa',
  inaDelta: 'https://ina.gob.ar/alerta/index.php?seccion=10',
  openMeteo: 'https://open-meteo.com/en/docs',
  openMeteoLicence: 'https://open-meteo.com/en/licence',
  smn: 'https://www.smn.gob.ar/alertas',
  study2017: 'https://www.ina.gob.ar/delta/pdf/CONAGUA2017_DeltaParana-Interinstitucional.pdf',
  study2015: 'https://www.ina.gob.ar/delta/pdf/Estadistica_Delta_Parana_modelacion_hidrodinamica.pdf',
  code: 'https://github.com/susekr/monitor-sar-argentina',
  sensor: (seriesId) => `${INA_PORTAL}/datos&seriesId=${seriesId}&timeStart=now-14days&timeEnd=now&auto=true`,
  forecast: (modelId, seriesId) =>
    `${INA_PORTAL}/datosProno&calId=${modelId}&seriesId=${seriesId}&timeStart=now-1days&timeEnd=now+4days&auto=true`,
};
