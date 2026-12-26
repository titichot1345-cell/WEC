# Track geometry research and implementation

## Scope

Three playable track records are selected from a local JSON database, with
geometry in a metric Three.js coordinate convention (`[x, z, y]` = east, south,
relative elevation in meters). All track lengths below are **horizontal**
centerline lengths for the closed polygons; no length-normalizing scale factors
are used. The resampling step interpolates and lightly smooths the centerline
for consistent mesh segment lengths but is not a substitute for surveying.

| Track | Layout | Published length | Raw joined centerline | Processed closed centerline | Difference | Width |
|---|---|---:|---:|---:|---:|---:|
| Clayridge | Original training loop | n/a | n/a | 1,290.2 m | n/a | 14 m (design) |
| Laguna Seca | Full road course | 3,602 m | 3,599.2 m | 3,595.2 m | -0.189% | 12 m (estimated constant) |
| Spa-Francorchamps | GP circuit, excluding motorcycle alternate | 7,004 m | 7,004.0 m | 6,997.6 m | -0.091% | 13 m (estimated constant) |

## Provenance

- Laguna Seca published length: [IMSA event circuit information](https://www.imsa.com/events/2026-weathertech-raceway-laguna-seca?tab=circuit) lists 2.238 mi / 3.602 km; [official venue history](https://weathertechraceway.com/pages/track-information) also reports 2.238 mi.
- Laguna Seca racing direction: IMSA [2024 event supplementary regulations](https://imsa.results.alkamelcloud.com/Results_NoticeBoard/24_2024/07_WeatherTech%20Raceway%20Laguna%20Seca/00_Official%20Schedule.pdf), §9.4.9, counterclockwise; §25.7/25.8 start/finish on front straight.
- Spa published length: [official circuit article](https://www.spa-francorchamps.be/fr/news/96_les-virages-du-circuit-de-spa-francorchamps) lists 7,004 m and circuit sequence; [venue access map](https://www.spa-francorchamps.be/sites/default/files/pdf/en/SF_access-organiser.pdf) labels the start/finish and distance marks.
- Laguna GIS: [OpenTrackData track data](https://github.com/chendo/opentrackdata/blob/main/data/tracks/laguna-seca.geojson), Git blob `0a2f049dba2319cc9cdbbf76003f7296648689f0`.
- Spa GIS: [OpenTrackData track data](https://github.com/chendo/opentrackdata/blob/main/data/tracks/spa.geojson), Git blob `967730f3b8fbd0049668d879ff8f6823520496e1`.
- GIS access date for sources: 2026-12-27. Official web pages contain cited factual reference measurements; no official illustration or diagram was copied.
- GIS data license: ODbL 1.0. See [the separate attribution and data license](../data/tracks/ATTRIBUTION.md).

The downloaded files include unrelated way types. The retained source subset
contains only each primary group's `track_centerline` ways, their identifiers,
default width, and coordinates. The Spa motorcycle alternate is explicitly
excluded from loop assembly. Endpoints must match exactly and each selected
endpoint must have degree two; disconnected or ambiguous cycles are rejected.
The reduced source is stored locally as an unrestricted ODbL database.

## Value status

| Field | Status | Unit / accuracy |
|---|---|---|
| Venue's published main-layout length | Published reference | meters; survey method not independently known |
| Horizontal centerline points | Estimated | WGS84 local metric projection; source geometry from OSM |
| Start/finish line | Estimated | nearest sampled point on manually chosen front straight; no timing-line survey |
| Track direction | Reference | CCW Laguna / CW Spa; verified sequence rather than source vertex order |
| Width | Estimated | fixed 12/13 m modeled from upstream centerline default; no measured per-segment width |
| Elevation | Estimated | DEM, relative meters; source resolution ~10–30 m; gradients are approximate and can contain sampling noise |
| Banking and camber | Unknown | cannot be established from this DEM |
| Curvature / grade | Calculated | derived from smoothed points, not directly surveyed |
| Pit lane / sector positions | Unknown | not imported; timing checkpoints may be simulation-generated |
| Kerbs / barriers / runoff / vegetation | Approximate or fictional | renderer-generated scenery, not measured GIS |
| Track condition / roughness | Unknown | no surveyed or scanned information |

Upstream start/finish annotations were not accepted blindly because their
coordinates appear on the wrong segments. This release instead places clearly
approximate start lines on each published front-straight region. Actual
homologation or official timing alignment is **not claimed**.

DEM heights yield a ~55 m elevation range at Laguna and ~107 m range at Spa.
These are source-derived estimates, and local elevation slopes should not be
treated as road-surface or suspension calibration measurements. Track geometry
is not laser-scanned.

## Rebuild and QA

```
python3 scripts/generate_tracks.py
python3 scripts/generate_tracks.py --check
python3 -m unittest discover -s tests -p 'test_track_data.py' -v
```

The deterministic generation script uses only the Python standard library.
It stitches exact endpoints, projects to meters on a local WGS84 tangent plane,
densifies, applies short-range smoothing, resamples, checks direction, places
the approximate start line at vertex zero and rejects published-length deviations
greater than 2%. All points are finite and the last point does not duplicate the
first; game code must explicitly close the loop. Width and height fidelity,
actual road banking, buildings, pit routes and barrier placement remain
unverified.


## Venue discovery catalog

`data/tracks/venue-index.json` also records 67 candidate real venues across
31 source-reported countries, based on OpenTrackData's distinct
[venue index](https://github.com/chendo/opentrackdata/blob/main/web/data/index.json)
(Git blob `c233d85d08f056bffffb5bbd36bf35462d74b94b`).
These are **discovery candidates**, not independently verified active venues;
the upstream series tags are not verified championship calendars, and all
season and historical-layout identifiers are unset. Only Laguna Seca and Spa
have independently compared geometry in the playable track catalog.
Upstream closure status is retained to prioritize candidates for review,
including warnings such as open laps or alternate ways.
