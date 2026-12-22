// "De dónde salen los datos": every figure on the page, who publishes it, how it
// was checked and where to see it at the source. Figures come from the Snapshot,
// so the comparison is redone every hour.

import { stationStatus, statusLabel } from './lib/status.js';
import { statusIcon } from './lib/icons.js';
import { formatMetres, formatArgentineTime } from './lib/format.js';
import { ZARATE, INA_SOURCES, SENSORS } from './lib/focus.js';
import { atPrefectura } from './lib/prefectura.js';
import { suddenJump } from './lib/trend.js';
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
  reading?.observedAt ? `${formatMetres(reading.height)}, ${formatArgentineTime(reading.observedAt)}` : 'Sin lectura';
const statusCell = (station) =>
  `<span class="status-${stationStatus(station)}">${statusIcon(stationStatus(station))}${statusLabel(station)}</span>`;

// Stations where Prefectura publishes other levels than INA, or its own figures give
// another status: Zárate first and then those whose status changes.
export function differences({ stations, comparison, collectedAt }) {
  const now = Date.parse(collectedAt);
  return stations
    .map((station) => ({ station, prefectura: atPrefectura(station, comparison, now) }))
    .filter(({ prefectura }) => prefectura && (!prefectura.sameLevels || prefectura.differs))
    .map(({ station, prefectura }) => {
      const withPrefectura = { ...station, alertLevel: prefectura.alertLevel, evacuationLevel: prefectura.evacuationLevel, reading: prefectura.reading ?? station.reading };
      return { station, prefectura, withPrefectura, changes: prefectura.differs };
    })
    .sort((a, b) => (b.station.id === ZARATE) - (a.station.id === ZARATE) || b.changes - a.changes);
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
  const zarate = list.find(({ station }) => station.id === ZARATE);
  return item(
    'Niveles de alerta y evacuación',
    list.length ? `INA y Prefectura difieren en ${list.length} de ${comparison.compared} estaciones, en niveles o en estado` : 'INA y Prefectura coinciden',
    `
    <p><b>Esta página usa los niveles de INA</b> en todas las estaciones. ${zarate ? `En Zárate, el nivel de alerta de INA es más ${zarate.station.alertLevel < zarate.prefectura.alertLevel ? 'bajo' : 'alto'} que el de Prefectura.` : ''}</p>
    <p>Donde los datos de Prefectura son otros, se muestran los dos.</p>
    ${
      list.length
        ? table(
            ['Estación', 'INA<br>alerta / evacuación', 'Prefectura<br>alerta / evacuación', 'Altura INA', 'Altura Prefectura', 'Estado con INA', 'Estado con Prefectura'],
            list.map(({ station, prefectura, withPrefectura }) => [
              station.name, levels(station), levels(prefectura), heightCell(station.reading), heightCell(prefectura.reading), statusCell(station), statusCell(withPrefectura),
            ]),
          )
        : ''
    }
    <p>Cada estado usa la altura y los niveles de su fuente; si Prefectura no tiene altura, se usa la de INA. Datos de Prefectura leídos el ${formatArgentineTime(comparison.readAt)}.${comparison.kept ? ' En esta actualización su sitio no respondió: son los últimos que pudimos leer.' : ''}
    Las otras ${snapshot.stations.length - comparison.compared} estaciones no se encontraron en la tabla de Prefectura.</p>
    <p>Verificar: ${link(LINKS.prefectura, 'tabla de Prefectura')} · ${link(LINKS.inaMap, 'mapa de INA')}</p>`,
  );
}

function heightItem(zarate, { check, history = [] }, { stations, collectedAt }) {
  const jump = suddenJump(history, Date.parse(collectedAt));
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
           y el sensor midió ${formatMetres(check.sensor)}. Diferencia: ${formatMetres(Math.abs(check.prefectura - check.sensor))}.
           ${check.prefectura === check.sensor ? 'Si coinciden al centímetro, puede ser el mismo instrumento: no descarta una falla.' : ''}</p>`
        : '<p>No se pudo comparar con Prefectura en esta actualización.</p>'
    }
    ${jump ? `<p><b>Salto en los datos:</b> el ${formatArgentineTime(jump.at)} el sensor ${jump.change < 0 ? 'bajó' : 'subió'} ${formatMetres(Math.abs(jump.change))} en una hora, más de lo que mueve la marea. Puede ser una falla del sensor.</p>` : ''}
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

function othersItem({ stations, collectedAt }) {
  const read = stations.filter((station) => station.reading).length;
  const sensors = stations.filter((station) => station.sensor);
  return item(
    'Las demás estaciones',
    'En su mayoría, escalas de Prefectura publicadas por INA',
    `
    <p>En esta actualización, ${read} de ${stations.length} estaciones tienen una lectura de los últimos 9 días. La mayoría informa a INA una vez por día,
    a las 00 h; Prefectura suele tener una lectura más nueva. Cada estación muestra hace cuánto se midió.</p>
    ${
      sensors.length
        ? `<p><b>Sensores automáticos:</b> en ${sensors.length} estaciones mostramos además un sensor de la Red Hidrológica Nacional, publicado por INA.
           Tiene horas más nuevas. El color de la estación sigue saliendo de la escala. Un sensor se muestra solo si, en los últimos días y a la misma hora,
           no se apartó más de 0,15 m de la escala; ese límite lo eligió esta página.</p>
           ${table(
             ['Estación', 'Escala', 'Sensor', 'Mayor diferencia'],
             sensors.map((station) => [
               station.name,
               heightCell(station.reading),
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
    <p>El estado (normal, alerta o evacuación) sale de comparar la altura con los niveles de INA. Donde los datos de Prefectura dan otro estado, se dice al lado.</p>
    <p>Verificar: ${link(LINKS.code, 'código de la página')}</p>`,
  );
