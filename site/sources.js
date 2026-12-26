// "De dónde salen los datos": every figure on the page, who publishes it, how it
// was checked and where to see it at the source. Figures come from the Snapshot,
// so the comparison is redone every hour.

import { statusLabel } from './lib/status.js';
import { statusIcon } from './lib/icons.js';
import { formatMetres, formatArgentineTime } from './lib/format.js';
import { ZARATE, INA_SOURCES, SENSORS } from './lib/focus.js';
import { joinSources } from './lib/prefectura.js';
import { LINKS } from './lib/links.js';

const MODEL_NAMES = {
  ecmwf_ifs025: 'ECMWF (centro europeo)',
  gfs_seamless: 'GFS (Estados Unidos)',
  icon_seamless: 'ICON (Alemania)',
};

const link = (href, text) => `<a class="link link-primary" href="${href}" target="_blank" rel="noopener">${text}</a>`;
const levels = ({ alertLevel, evacuationLevel }) =>
  alertLevel === null && evacuationLevel === null
    ? 'No publica'
    : `${formatMetres(alertLevel)} / ${formatMetres(evacuationLevel)}`;
const heightCell = (reading) =>
  reading?.observedAt ? `${formatMetres(reading.height)}, ${formatArgentineTime(reading.observedAt)}${reading.source ? `, ${reading.source}` : ''}` : 'Sin lectura';
const statusCell = (status) =>
  `<span class="status-${status}">${statusIcon(status)}${statusLabel({ status, reading: true })}</span>`;

// Stations where Prefectura publishes other levels than INA: Zárate first and then those
// where the two give another status.
export function differences({ stations, comparison }) {
  return stations
    .map((station) => joinSources(station, comparison))
    .filter((station) => !station.sameLevels || station.differs)
    .sort((a, b) => (b.id === ZARATE) - (a.id === ZARATE) || b.differs - a.differs);
}

const item = (title, says, body) => `
  <details class="collapse collapse-arrow join-item group source">
    <summary class="collapse-title"><h3>${title}</h3><span class="says">${says}</span></summary>
    <div class="collapse-content">${body}</div>
  </details>`;

// On a phone each row becomes a block and every figure carries its heading, so no
// column is left out of sight.
const table = (head, rows) => `
  <div class="table-box">
    <table class="table">
      <thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(([first, ...rest]) => `<tr><th scope="row">${first}</th>${rest.map((c, i) => `<td data-label="${head[i + 1].replace('<br>', ', ')}">${c}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>
  </div>`;

export function renderSources(snapshot) {
  const zarate = snapshot.stations.find((station) => station.id === ZARATE);
  const town = snapshot.focus.find(({ id }) => id === ZARATE) ?? {};
  return [levelsItem(snapshot), heightItem(zarate, town, snapshot), forecastItem(town, zarate), rainItem(town.rain), causesItem(), othersItem(snapshot), oursItem()].join('');
}

function levelsItem(snapshot) {
  const { comparison } = snapshot;
  const list = differences(snapshot);
  const otherScale = snapshot.stations.map((station) => joinSources(station, comparison)).filter((station) => station.otherScale);
  return item(
    'Niveles de alerta y evacuación',
    list.length ? `De Prefectura; los de INA son otros en ${list.length} de ${comparison.compared} estaciones` : 'De Prefectura; los de INA coinciden',
    `
    <p><b>Esta página usa los niveles de Prefectura</b>, y los de INA donde Prefectura no publica. Si con los de INA el estado es más grave, se muestra ese y se marca en el mapa con ≠. En Zárate el estado sale siempre de los niveles de Prefectura.</p>
    <p>La altura es la más nueva de las dos fuentes.</p>
    ${
      list.length
        ? table(
            ['Estación', 'Prefectura<br>alerta / evacuación', 'INA<br>alerta / evacuación', 'Última altura', 'Estado con Prefectura', 'Estado con INA'],
            list.map(({ name, prefectura, ina, reading }) => [
              name, levels(prefectura), levels(ina), heightCell(reading), statusCell(prefectura.status), statusCell(ina.status),
            ]),
          )
        : ''
    }
    ${otherScale.map(({ name, ina, prefectura }) => `<p>En ${name} no se usa la altura de INA (${formatMetres(ina.reading.height)}, ${formatArgentineTime(ina.reading.observedAt)}): no corresponde a la escala de Prefectura, que da ${formatMetres(prefectura.reading.height)}.</p>`).join('')}
    <p>Datos de Prefectura leídos el ${formatArgentineTime(comparison.readAt)}.${comparison.kept ? ' En esta actualización su sitio no respondió: son los últimos que pudimos leer.' : ''}
    Las otras ${snapshot.stations.length - comparison.compared} estaciones no se encontraron en la tabla de Prefectura.</p>
    <p>Verificar: ${link(LINKS.prefectura, 'tabla de Prefectura')} · ${link(LINKS.inaMap, 'mapa de INA')}</p>`,
  );
}

function heightItem(zarate, { check }, { stations }) {
  const byPeak = stations.filter((station) => station.peak24h).map((station) => station.name);
  const { sensor } = INA_SOURCES[ZARATE];
  const { fromSensor } = zarate;
  return item(
    'Altura del río en Zárate',
    fromSensor ? 'Sensor de la Red Hidrológica Nacional, publicado por INA' : 'Medida en la escala de Prefectura, publicada por INA',
    `
    ${fromSensor ? '' : '<p>El sensor horario no respondió en esta actualización; se muestra la lectura diaria.</p>'}
    ${
      check
        ? `<p><b>Control con otra fuente:</b> el ${formatArgentineTime(check.at)}, Prefectura informó ${formatMetres(check.prefectura)}
           y el sensor midió ${formatMetres(check.sensor)}. Diferencia: ${formatMetres(Math.abs(check.prefectura - check.sensor))}.</p>`
        : '<p>No se pudo comparar con Prefectura en esta actualización.</p>'
    }
    <p>En este tramo el río sube y baja con la marea todos los días. Por eso comparamos el máximo de las últimas 24 horas con
    el de las 24 anteriores, y no dos momentos sueltos. ${byPeak.length ? `Se calcula así en las estaciones que miden durante todo el día (hoy: ${byPeak.join(', ')}); en las demás, entre dos lecturas.` : ''}</p>
    <p>Verificar: ${link(LINKS.sensor(sensor), 'mediciones del sensor en INA')} · ${link(LINKS.prefectura, 'tabla de Prefectura')}</p>`,
  );
}

function forecastItem({ forecast, fit }, zarate) {
  const gap = forecast?.expectedNow == null || !zarate.reading ? null : forecast.expectedNow - zarate.reading.height;
  const { model, forecast: series } = INA_SOURCES[ZARATE];
  return item(
    'Pronóstico del río en Zárate',
    'Modelo del Delta de INA, a 4 días',
    `
    <p><b>Es el resultado de un modelo, no una medición.</b> Lo medido puede ser más alto o más bajo.</p>
    <p>La proyección es de INA; esta página la copia sin modificarla. INA la elabora con datos del
    Servicio Meteorológico Nacional y del Servicio de Hidrografía Naval.</p>
    ${forecast ? `<p>Pronóstico emitido el ${formatArgentineTime(forecast.madeAt)}.</p>` : '<p>No se pudo leer en esta actualización, por eso no se muestra.</p>'}
    ${
      fit
        ? `<p><b>Control con lo medido:</b> en las últimas ${fit.hours} horas con datos, la curva del modelo se apartó en promedio
           ${formatMetres(fit.mean)} del sensor${fit.lastDay == null ? '' : `; en las últimas 24, ${formatMetres(fit.lastDay)}`}. Es un ajuste sobre días ya pasados: no garantiza el acierto hacia adelante.</p>`
        : ''
    }
    ${gap === null ? '' : `<p><b>Modelo y medición, a la misma hora:</b> el modelo da ${formatMetres(forecast.expectedNow)} y el sensor midió ${formatMetres(zarate.reading.height)}. Diferencia: ${formatMetres(Math.abs(gap))}.</p>`}
    <p><b>Límite:</b> INA lo presenta como experimental y en desarrollo. La tabla muestra la máxima de cada día y el rango posible para esa hora, que INA llama banda de error. Va entre los valores que INA llama 01 y 99, y mide lo mismo en todas las horas: no se agranda para los días más lejanos. En el gráfico, la curva del modelo para los días ya pasados está ajustada por INA a lo medido.</p>
    <p>Verificar: ${link(LINKS.forecast(model, series), 'valores del pronóstico en INA')} · ${link(LINKS.inaDelta, 'gráfico de INA para Zárate')}</p>`,
  );
}

function rainItem(rain) {
  const rows = Object.entries(rain?.byModel ?? {}).map(([model, totals]) => [
    MODEL_NAMES[model], ...totals.map((mm) => (mm === null ? 'Sin dato' : `${mm} mm`)),
  ]);
  return item(
    'Lluvia prevista en Zárate',
    'Tres modelos meteorológicos internacionales',
    `
    <p>Mostramos el total más bajo y el más alto. Cuando el rango es amplio, los modelos no están de acuerdo y la lluvia es incierta.</p>
    ${rows.length ? table(['Modelo', '24 h', '48 h', '72 h'], rows) : '<p>No se pudo leer en esta actualización, por eso no se muestra.</p>'}
    <p>Los datos son de Open-Meteo (licencia CC BY 4.0). Esta página suma la lluvia de cada hora y redondea al milímetro.</p>
    <p><b>Límite:</b> no es un pronóstico del Servicio Meteorológico Nacional (SMN), el organismo oficial del clima en Argentina.
    Para alertas por tormenta, ver ${link(LINKS.smn, 'smn.gob.ar')}.</p>
    <p>Verificar: ${link(LINKS.openMeteo, 'Open-Meteo')}, para la latitud −34,10 y la longitud −59,01</p>`,
  );
}

const causesItem = () =>
  item(
    'Por qué miramos otras ciudades además de Zárate',
    'Dos estudios sobre el Delta, con participación de INA',
    `
    <p>El estudio de 2017 nombra dos causas principales de inundación en el Delta: las crecidas del Paraná y las sudestadas en el Río de la Plata.
    El de 2015 calcula con un modelo que el efecto de una sudestada llega a Zárate y sigue más allá, Paraná adentro.</p>
    <p><b>Límite:</b> no encontramos publicado cuánto tarda una crecida en llegar a Zárate, así que la página no pone fechas de llegada.</p>
    <p>Verificar: ${link(LINKS.study2017, 'estudio de 2017')} · ${link(LINKS.study2015, 'estudio de 2015')}</p>`,
  );

function othersItem({ stations, comparison, collectedAt }) {
  const read = stations.filter((station) => station.reading).length;
  const sensors = stations.filter((station) => station.sensor);
  return item(
    'Las demás estaciones',
    'En su mayoría, escalas de Prefectura publicadas por INA',
    `
    <p>En esta actualización, ${read} de ${stations.length} estaciones tienen una lectura de los últimos 9 días. La mayoría informa a INA una vez por día,
    a las 00 h; Prefectura suele tener una lectura más nueva, y entonces se muestra esa. Cada estación dice cuándo se midió y quién lo publica.</p>
    ${
      sensors.length
        ? `<p><b>Sensores automáticos:</b> en ${sensors.length} estaciones mostramos además un sensor de la Red Hidrológica Nacional, publicado por INA.
           Tiene horas más nuevas. No cambia el color de la estación. Un sensor se muestra solo si, en los últimos días y a la misma hora,
           no se apartó más de 0,15 m de la escala; ese límite lo eligió esta página.</p>
           ${table(
             ['Estación', 'Escala', 'Sensor', 'Mayor diferencia'],
             sensors.map((station) => [
               station.name,
               heightCell(joinSources(station, comparison).reading),
               link(LINKS.sensor(SENSORS[station.id]), heightCell(station.sensor)),
               formatMetres(station.sensor.gap),
             ]),
           )}`
        : ''
    }
    <p>Los datos se reunieron el ${formatArgentineTime(collectedAt)}. Se actualizan cada hora.</p>
    <p>Verificar: ${link(LINKS.inaMap, 'mapa de INA')} · ${link(LINKS.prefectura, 'tabla de Prefectura')}</p>`,
  );
}

const oursItem = () =>
  item(
    'Qué calcula esta página',
    'Solo restas, máximos y sumas; ninguna proyección propia',
    `
    <ul>
      <li>Cuánto falta para el nivel de alerta o evacuación, o cuánto se pasó.</li>
      <li>El máximo de 24 horas y su diferencia con el día anterior.</li>
      <li>El cambio en 7 días de las ciudades entre Corrientes y San Pedro.</li>
      <li>El total de lluvia de cada modelo en 24, 48 y 72 horas.</li>
    </ul>
    <p>El estado (normal, alerta o evacuación) sale de comparar la última altura con los niveles de Prefectura o de INA, como se explica arriba. Donde dan otro estado, se dice al lado.</p>
    <p>Verificar: ${link(LINKS.code, 'código de la página')}</p>`,
  );
