# The page shows its sources and checks INA against Prefectura

Anyone reading the Monitor must be able to see who publishes each figure and check it there. The section "De dónde salen los datos" says so for every part of the page, with a link to the source, its limits, and what the page works out itself (`site/sources.js`).

INA republishes scales that Prefectura Naval reads, yet the two publish different levels for 11 of the 79 Stations we could match on 21 December 2026, Zárate among them. (Which levels give the status was decided again in ADR 0011: the rest of this paragraph tells how it was before.) ADR 0004 stands: status uses INA's levels. Wherever Prefectura's differ, both are shown on the Station (the Focus card, the list and the map's popup) and in the section, with the status each would give. Prefectura's status takes its own latest height too: INA republishes most scales once a day, so Prefectura is often hours ahead. The Stations where that status is another one are named under the map's counts. Which ones to work with is for Cuerpo Argentino de Rescate SAR to decide.

## Consequences

- Since 31 December 2026 each figure also has a small arrow to its source, so that nobody can take it for invented. The height leads to whoever published the one shown at that moment (`heightSource`). INA has a page for each series and each Station, opened and compared that day; it reads a date as the start of that day, so the links end tomorrow. From Prefectura we link its whole table, which has the height, the hour and the levels in one row.
- The hourly job also reads Prefectura's public table (`job/prefectura.js`). It is an HTML page and may change; if it cannot be read, the Snapshot still goes out with the differences in `job/last-comparison.js`, shown with their date.
- Prefectura's site does not accept connections from GitHub's servers (tested on 21 December 2026 from three of them). Measured on 22 December 2026 from 30 networks: it answers from Argentina, Brazil, Uruguay, Chile, Mexico and Colombia, and not from the United States, Canada or Europe, whoever asks. So the job can read the table through a reader of our own in São Paulo (`relay/`, set in the repository variable `PREFECTURA_READER`), which asks Prefectura at most four times an hour. Without it, the page uses its last table read by hand, dated.
- For eleven Stations the page adds a sensor of the Red Hidrológica Nacional, published by INA, with newer hours. It never sets the colour, and the job drops it when it stops agreeing with the scale (`checkSensor`).
- INA leaves out Prefectura's id for four Stations; they are matched by hand in `job/prefectura.js`.
- The job stops, and the last good Snapshot stays online, when INA answers with few Stations or few Readings.
- A step in Zárate's sensor that no tide makes is told under its chart, with what INA's model gives for the same hour. The page does not say which is right.
- For Zárate the job compares INA's sensor with Prefectura's height for the same hour, and INA's model with the sensor. The second is a fit to days already past, and the page says it is no proof of the forecast.
