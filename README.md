# monitor-sar-argentina

Mapa operativo de inundaciones y clima severo para el Cuerpo Argentino de Rescate SAR.
No es un servicio oficial.

Página: https://susekr.github.io/monitor-sar-argentina/

## Cómo funciona

Una tarea de GitHub Actions corre cada hora ([`.github/workflows/snapshot.yml`](.github/workflows/snapshot.yml)):
lee las fuentes públicas originales, escribe un único Snapshot en `site/data/snapshot.json` y publica
la página con GitHub Pages. La página solo lee ese archivo.

- `site/` — la página: HTML y JavaScript sin paso de compilación.
- `site/vendor/` — daisyUI, Motion y Leaflet, copiadas en el repositorio (ver [DESIGN.md](DESIGN.md)).
- `site/lib/` — reglas compartidas por la página y la tarea horaria (estado de la estación, orden, formato).
- `site/lib/links.js` — la dirección de cada fuente y la flechita que lleva de cada dato a ella.
- `site/sw.js` — guarda la página en el teléfono para que abra sin señal.
- `job/` — la tarea horaria y los lectores de cada fuente.
- `site/sources.js` — la sección "De dónde salen los datos": fuente, control y límites de cada dato.
- `test/` — pruebas, con copias guardadas de respuestas reales en `test/fixtures/`.

El mapa (`site/map/map.json`) usa datos de Natural Earth, GeoNames (CC BY 4.0) y © colaboradores de OpenStreetMap
([ODbL](https://www.openstreetmap.org/copyright)). La lluvia es de [Open-Meteo](https://open-meteo.com/en/licence) (CC BY 4.0).

Las palabras del dominio están en [GLOSSARY.md](GLOSSARY.md) y las decisiones en [docs/adr/](docs/adr/).

## En la computadora

Hace falta Node 22 o más nuevo. No hay dependencias que instalar.

```bash
npm test                 # pruebas
npm run collect          # reúne un Snapshot en site/data/snapshot.json
npm run serve            # sirve la página en http://localhost:8080/
```
