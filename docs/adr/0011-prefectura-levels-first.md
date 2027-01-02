# Prefectura's levels and newest height come first

People in Zárate objected that the Monitor was not valid: it measured the town against INA's levels (2.00 / 2.20) and not against Prefectura's (2.20 / 2.45), which are the ones the municipality told them. A check against Prefectura's table of 25 December 2026, 19:44, found eight more Stations with another status than Prefectura's. Mostly INA's daily Reading was behind the height Prefectura already had, which the job had read and the page did not use. At Victoria INA's Evacuation level is a metre higher. This replaces ADR 0004.

- The height is the newest of INA's and Prefectura's, always with its hour and who publishes it.
- Since 2 January 2027 the sensors beside eleven scales count too, as Zárate's always did, while the job finds them within 0.15 m of the scale. That day Villa Constitución showed Prefectura's 4.45 m of 02:00, on alert, with its sensor at 4.56 m at 07:00, over the Evacuation level of 4.50. So a Station close to a level can change status when the newest height passes from the scale to the sensor or back. The change in a week is still worked out on the scale alone.
- The levels are Prefectura's, or INA's where Prefectura publishes none.
- Where INA's levels put the same height in a worse status, the worse one is shown, with INA's levels, and the map marks every Station where the two give different statuses (≠). An older height never counts for this: it is not a difference between sources but between hours.
- Zárate is the exception: its status, bar, chart and distance always use Prefectura's levels, with INA's told beside them.
- We still add no thresholds, scores or rankings of our own.

## Consequences

- It is worked out in the page (`site/lib/prefectura.js`, `joinSources`); the Snapshot keeps both sources as they came.
- At Federación INA gives the reservoir's height (32.56 m) with the levels of the town's scale (3.90 / 4.20). A height of INA's more than 20 m away from Prefectura's is left out, and "De dónde salen los datos" says so.
- INA's daily changes end at INA's own Reading, so where the height is Prefectura's the page says until when they run.
- If Prefectura cannot be read, its last known levels still hold, and its last known height counts like any other: with its hour, and only until INA has a newer one. The page says since when it cannot read Prefectura, which is not the same as a source that has published nothing new: INA loads most scales once a day and may skip a holiday, as on 1 January 2027, so its last height is not labelled as old.
- INA's list of Prefectura's scales lacks some ports. On 2 January 2027 San Javier (Santa Fe) and Las Palmas (Chaco) were over their Evacuation level in Prefectura's table and absent from the page, so Susek had them added from Prefectura alone: no changes, sensor or forecast, and placed where INA puts the Red Hidrológica Nacional's station of the same town. Yeruá and La Calera, on alert that day, followed; INA has no station there, so they are placed by OpenStreetMap. Others with levels are still missing: Embalse Río Hondo, Braga, Santa Teresita and Atalaya.
