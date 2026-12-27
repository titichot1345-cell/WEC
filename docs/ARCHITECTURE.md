# Design, architecture and requirements coverage
DIAO is an original fictional endurance racer. The design uses clay-like soft
colors and low-poly 3D geometry, a garage and race setup, legible telemetry and
touch-oriented controls. The game is a local single-player simulation.

| Module | Implemented |
|---|---|
| src/core | deterministic 120 Hz solver, race timing, standings, AI, collision, weather, pit service, replay frames |
| src/tracks | closed metric track segments, nearest projection, progress and synthetic pit corridor |
| src/rendering | Three.js WebGL2 track/terrain, instanced decoration, cars, cameras, lighting |
| src/audio | procedural Web Audio engine, drivetrain/road responses, no samples |
| src/input | keyboard, touch, mapped gamepad |
| src/ui, src/main.js | garage, selection, HUD, map, pause, settings, pit request, race results, replay, CSV telemetry |
| data | fictional cars and metric tracks, provenance, physics assumptions |
| research, scripts, tests | reproducible track data, skill inventory, research registry, test and release tooling |

**Data contract:** game loads local JSON catalog via Vite; coordinates are
[x,z,elevation] in meters. Simulation state is separate from renderer and UI;
a future server could reuse createSimulation and snapshot. No transport or
online authentication implemented. Local records do not imply a full database
of actual championships.

**Decisions:** native JS/Three.js, custom dynamic bicycle rather than Rapier
(as wheel-level 6DOF needs validated data), local browser storage, procedural
geometry/audio, no paid services. No live weather API, external requests or
commercial game assets. Moderate mesh density, instancing and bounded physics
steps are implemented; GPU profiling and true mobile measurements pending.

**Not complete:** 6DOF, wheel-specific tire/suspension/pressure/thermal models,
accurate measured torque/aero maps, full hybrid/ERS, surveyed road camber/pits,
official regulations, safety car, flags, penalties beyond recovery, pit/driver
service, qualifying/championship, advanced tire/fuel strategy, live weather,
official pit geometry, dedicated multiplayer, matchmaking, ratings, wheel FFB,
official licensed car models, full GIS worldwide coverage and validated real
device frame budgets. Three original car classes are not real homologations.
