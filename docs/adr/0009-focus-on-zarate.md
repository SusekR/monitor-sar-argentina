# The page opens on Zárate

The group first uses the Monitor to watch Zárate, so it leads the page. The map opens on every Station, at the group's request, and one button brings it to Zárate. Every other Station is there to tell what is on its way. Campana was part of the Focus at first and was set aside to keep one subject. The map and the full list still cover the whole Corridor.

INA names two causes of flooding in the Delta: high flow coming down the Paraná, and the Río de la Plata rising with a sudestada, whose effect it finds at Zárate and further up (studies of 2017 and 2015, linked on the page). The page therefore shows three things beside the town: the Stations upstream, San Fernando on the Río de la Plata side, and the Rain forecast.

## Consequences

- The Focus is a list of INA ids in `site/lib/focus.js`; changing it changes the page and the hourly job.
- We show no arrival dates of our own, because we found none published for Zárate.
- Zárate uses INA's hourly sensor (series 29437) and the 4-day forecast of INA's Delta model (model 489, series 29534), which INA calls experimental. INA files that forecast under another Station id (5907), so it does not appear on the Prefectura Station (40).
- The tide moves this stretch, so where Readings are hourly the page compares 24-hour peaks, never two moments a day apart.
- Prefectura publishes higher levels for Zárate (alert 2.20, evacuation 2.45) than INA (2.00, 2.20). The page uses Prefectura's (ADR 0011) and says INA's beside them.
- The map is a simplified drawing kept in `site/map/map.json` (Natural Earth, and OpenStreetMap for the lower Paraná), with place names in `site/lib/places.js`, so it needs no tile server.
