# Track data attribution and license

**Real track geometry © OpenTrackData, derived from © OpenStreetMap contributors (ODbL 1.0). Elevation: AWS Terrain Tiles.**

- OpenTrackData: https://github.com/chendo/opentrackdata
- Authoritative data license: https://github.com/chendo/opentrackdata/blob/main/LICENSE-DATA
- Upstream attribution: https://github.com/chendo/opentrackdata/blob/main/ATTRIBUTION.md
- OpenStreetMap attribution and license: https://www.openstreetmap.org/copyright
- ODbL 1.0 full legal text: https://opendatacommons.org/licenses/odbl/1-0/
- Elevation attribution: AWS Terrain Tiles (SRTM, USGS 3DEP, GMTED and other inputs), https://registry.opendata.aws/terrain-tiles/

## Distributed database

The real-circuit records in `catalog.json`, their reduced source
`centerlines-source.json`, and the derivative candidate index `venue-index.json` form an adapted database licensed under the
**Open Database License (ODbL) version 1.0**. Unrestricted machine-readable copies
are included here; they can be regenerated from the source subset using the
original project script `scripts/generate_tracks.py`.

This license notice is for the data. It does not grant any rights to the
project's independently authored game code or art, circuit logos, commercial
simulators, or the unrelated Clayridge fictional track record. No source imagery,
commercial game assets, imagery-derived road width polygons, or commercial
logos were imported. Constant road widths are **assumptions** equal to the
default width metadata on the upstream centerline ways.

If publishing the game or derived database, preserve this license, attribution
and accessible data copies. Display the short attribution above within the game
for the real tracks.
