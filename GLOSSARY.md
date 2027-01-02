# Monitor SAR

A working map of floods and severe weather for the coordinators of Cuerpo Argentino de Rescate SAR. It answers one question: where is it bad, and where is it getting worse.

## Language

### People and place

**Coordinator**:
A member of the group who decides where to stage people and equipment. The Monitor is built for this person.
_Avoid_: User, visitor, reader

**Corridor**:
The area the Monitor covers first: the Paraná, Paraguay and Uruguay rivers, the Delta and the Río de la Plata.
_Avoid_: Litoral, region, basin

**Focus**:
The town the group watches first, today Zárate. The other Stations are shown for what they announce about it.
_Avoid_: Priority zone, target

### Rivers

**Station**:
A fixed point on a river where the water height is read against that point's own zero. Heights at two Stations cannot be compared with each other.
_Avoid_: Port, gauge, city

**Reading**:
One water height observed at a Station at a stated time.
_Avoid_: Level, measurement, value

**Alert level** (nivel de alerta):
The height above which the river is considered in alert at a Station. Prefectura and INA each publish one; the page uses Prefectura's first (ADR 0011). It belongs to rivers only.
_Avoid_: Warning, threshold, alarm

**Evacuation level** (nivel de evacuación):
The height above which evacuation may be needed at a Station, published by the same two. Reaching it is not an evacuation order.
_Avoid_: Evacuation order, red level

**Station status**:
Where a Station's latest Reading sits against its levels: normal, alert, evacuation, or no data.
_Avoid_: Risk, severity, alarm state

**Trend**:
Whether a Station's Reading rose, fell or held over the previous 24 hours. Where Readings are hourly, it compares the highest of each 24 hours, so the tide does not count.
_Avoid_: Tendency, direction

**River forecast** (pronóstico):
INA's projected heights for a Station on coming dates, given as a low, middle and high estimate. Only some Stations have one.
_Avoid_: Prediction, projection

### Weather

**Warning** (alerta SMN):
An official SMN notice that severe weather is expected over an area in the coming days. It belongs to SMN and to weather only.
_Avoid_: Alert, alarm

**Short-term notice** (aviso a corto plazo):
An official SMN notice of a storm expected over an area within the next hours.
_Avoid_: Nowcast, storm alert

### Maps and data

**Flood extent**:
An area a satellite saw covered by water on a given day. It is not live and says nothing about depth.
_Avoid_: Flood map, flooded zone, inundation

**Settlement** (barrio popular):
An informal neighbourhood listed in the Renabap register.
_Avoid_: Slum, villa, asentamiento

**Snapshot**:
The state of every source as collected at one moment. The Monitor always shows exactly one Snapshot.
_Avoid_: Feed, cache, dump

**Data age**:
The time elapsed since a source observed what is shown, not since the Monitor collected it.
_Avoid_: Last updated, freshness

**Old**:
A Reading more than 36 hours past its observation, or a Snapshot more than 3 hours past its collection. Old data stays visible, always with its day and hour. An old Reading that is still the last one its source published is not labelled as old: only the source's silence, or ours, is told (ADR 0011).
_Avoid_: Stale, expired, outdated

**Rain forecast**:
The lowest and highest rain totals three weather models expect over the next 24, 48 and 72 hours. It is not an SMN product and carries no official weight.
_Avoid_: Precipitation, rain map, SMN forecast
