# Design

How the page looks and why. Domain words are in [GLOSSARY.md](GLOSSARY.md).

**Scene.** A Coordinator, outdoors, on a phone with a weak signal, deciding where to send people. Hence a light page, large text, high contrast and few bytes.

**The gauge.** Each Station's water is drawn on a straight scale in metres where the Alert level and the Evacuation level always stand in the same two places, so both lines run unbroken down each group (`site/lib/gauge.js`). The scale's unit is the distance between that Station's own levels, so it shows which side of a line the water is on, and never compares heights between Stations. Water beyond the high end gets a chevron; beyond the low end, a sliver.

**Order.** One question per level. Is Zárate all right now: the panel, whose ground is navy while normal and takes the colour of an alert or evacuation. What has it done: the chart, which goes after the map where there is one column. How are the other cities: the map, and under it its subject and its legend, worded as in LA NACION's monitor. Above Zárate, one thin row counts the Stations in each status and opens their list; nothing else goes there. What each source publishes about the next days: three tables. The Paraná city by city. Then every other Station in groups that start closed (ADR 0009), and last where each figure comes from, closed too (ADR 0010).

**Rivers.** The Stations measure several rivers, so the page never says "el río" for the whole: it names the river, or speaks of cities and Stations, as LA NACION's monitor does. "Antes de Zárate" was not understood. "Aguas arriba" was not either at first; the group chose it later as the name of the section that goes city by city. The map names each river in blue.

**Words.** Say it once, shortest true form, figure first. How a figure is worked out belongs in "De dónde salen los datos", not beside it. Two warnings are never cut: the site is not official, and an Evacuation level is not an order (ADR 0008). Where Prefectura's levels differ, both stay beside the Station in the list and in the sources (ADR 0010). Where the sensor or Prefectura gives another status, it is said with the Station too, not in a summary under the map, which was not understood. The map's popup and the card of Zárate have the same rows, for every Station alike.

**The chart.** Seven days measured, solid, and INA's model, dashed, over the same days and the next ones, with INA's range shaded from now on. The group asked for both together, so that the gap between them is seen; a key under the chart names each line, and a table below still gives each day's maximum. The page shows each source's figures and draws no conclusion from them: it does not name jumps or faults in a sensor, which the group cannot confirm, nor say which source is right. daisyUI has no chart, so it is our own SVG, drawn at the width it gets (`site/lib/chart.js`); a finger or the mouse reads any hour.

**Type.** Inter, drawn for interfaces and with figures of equal width for tables (daisyUI brings no font of its own), one variable file of 48 KB with the system font until it loads. Five sizes, each with one job: the height of Zárate; `xl` for section titles; `l` for card titles, Station names and heights; `m` for reading and table figures; `s` for sources, table heads and anything said about a figure.

**Colour.** Each colour has one job. Navy is the SAR's own: the name, the normal panel, what can be pressed, the Focus; and, in figures, what a model says. Blue-green (`--measured`) is what was measured: figures, the chart, the gauges and the river. Section titles are plain ink, so that navy keeps its meaning. Greys lean to the navy. Red, amber and green only mean a Station status, one tone of each everywhere, always with the status written beside it (on the map, in the marker's name and its popup). Amber is too light on white, so its circle has a darker edge and its line on the chart is the darker tone. The green leans to blue and is lighter than the red, so the two also differ for a person who cannot tell the hues apart. A hollow grey circle is a Station with no data. In the list the rows are white with an edge in the colour of the status. On a phone a row is three short lines, with the levels in words instead of the gauge, and its notes under them. Text has at least 4.5:1 contrast, and circles and lines 3:1.

**Map.** Solid lines are countries and coasts, dotted lines are provinces and Brazilian states. Countries, provinces and cities are named in grey (`site/lib/places.js`), always under the Stations; a name that would touch a Station or another name is left out until there is room.

**Depth.** Three heights (`--rest`, `--lifted`, `--floating`): cards lie on the page, what is pressed lifts under the mouse, the card of a Station chosen on the map floats. That card always takes the same corner of the map, whole, so its close button never moves; the map moves to keep the Station in sight beside it. A small arrow says there is more below in that card while some of its text is hidden.

**Going on.** Many who use the page are not used to scrolling. On a phone a wide button with words leads to the map and another from the map to the chart, and the head of the map shows at the foot of the first screen where the screen is tall enough. The page never scrolls by itself, and what looks like a button is one. Zárate's panel and the water under the chart's line are gradients of their own colour, so a colour keeps its meaning.

**Motion.** What is pressed answers, and the water moves. Low waves run along the foot of Zárate's panel, always at the same height, since they measure nothing. The first screen arrives in order, once, and the cards below come up as they are reached; they only move and never fade in, so a figure is there from the first frame. In `site/motion.js`: the chart is drawn from left to right when it comes into view, first the measured river up to its last height, then INA's model; the two pushes run towards Zárate once, when the river comes into view; the decimals of the heights on the cards roll into place in about a second while the metres stay still, so that no one glimpses a flood that is not there, once on arrival and each time a Station is opened on the map, never when the page redraws itself; gauges fill when a group is opened; the list and the map move when their view changes. On the map a Station in Evacuation sends out a red pulse that spreads and fades to nothing, the one thing on the map that loops, so it is found first; without motion it is a still disc. Nothing waits for it, and with reduced motion none of it runs.

**Components.** daisyUI, themed at the top of `site/styles.css`. The SAR logo (`site/logo-sar.png`, from sar-argentina.org.ar) goes on white. Nothing else may look official (ADR 0008).

## Vendored libraries

Kept in `site/vendor/` so the page has no build step and calls no other server.

- `daisyui.css`: daisyUI 5.8.3 (MIT), these files from `components/` joined in order: navbar, alert, badge, button, input, list, link, footer, skeleton, collapse, card, table, stat (after join), and `utilities/join.css`. Follow the daisyUI guide for each; there is no Tailwind here, so its utility classes do nothing.
- `inter.woff2`: Inter variable (SIL OFL 1.1), the Latin weight file of `@fontsource-variable/inter` 5.3.2.
- `motion-mini.js`: Motion 15.0.3 (MIT), the `motion/mini` entry as bundled by esm.sh (`/motion@15.0.3/es2022/mini.bundle.mjs`).
- `leaflet.js`, `leaflet.css`: Leaflet 1.9.4 (BSD-2-Clause), for the map.
