# The page reads one hourly Snapshot instead of calling each source

A scheduled job collects every source once an hour into one small file, and the page reads only that file. We chose this over letting each phone call INA, SMN and the rest because it is a single small download on a weak signal, SMN's feeds cannot be read from a browser, and the last good Snapshot survives when a source is down. Hourly is enough: 75 of the 77 Stations La Nación shows report once a day.

## Consequences

- Flood extent images are the exception. The page loads them straight from CONAE and the Sentinel-1 service, which both allow it.
- The page must show when the Snapshot itself is old, since a stopped job would otherwise look like calm rivers. A strip says so from 3 hours on (`site/lib/notice.js`).
- An open page reads the Snapshot again every 10 minutes, and when the person comes back to it.
