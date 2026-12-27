# DIAO Motorsport Simulator — WEC

Original browser racing game, playable build v0.3.0 (2026-12-27).
Three fictional endurance cars and seven courses: Clayridge, Laguna Seca,
Spa-Francorchamps, Le Mans, Fuji, Portimão and Barcelona-Catalunya. Real-track
geometry is derived from openly licensed GIS, not a laser scan. See
[data attribution](data/tracks/ATTRIBUTION.md).

## Play
Open the standalone release HTML in a modern WebGL2 browser, or run:
```sh
npm ci --ignore-scripts
npm run dev
```
Production: `npm run build && npm run preview`. Open the printed local URL.
Use W/up for throttle, S/down for brake, A/D or arrows for steering, Q/E for
manual shift, B to request a pit stop, C for camera, R for recovery, Esc for
pause. Touch controls and standard gamepad mapping are available. Choose class,
circuit, session mode, weather and laps in the garage. Pit lanes are synthetic
corridors beside the start straight, not surveyed pit geometry. After a session,
results can play a recorded replay. Start audio by interacting with the game.

## Verify
```sh
npx playwright install chromium
npm run release:check
python3 scripts/generate_tracks.py --check
```
Linux browser setup may need `npx playwright install --with-deps chromium`.
The release check runs build, actual simulation tests, Python tests, skill
snapshots, research registry, browser tests and npm audit. CI independently
runs the same checks. See [test results](docs/TESTING.md).

## Engineering
- [Design, architecture and known limitations](docs/ARCHITECTURE.md)
- [Physics](docs/PHYSICS.md) · [Track data](docs/TRACK-DATA.md)
- [Research registry](research/registry.json) · [Skills](docs/skills/README.md)
- [Security](SECURITY.md) · [Changelog and handoff](docs/HANDOFF.md) · [AI collaboration workflow](docs/AI-COLLABORATION.md)
- [Third-party notices](THIRD-PARTY.md)
No online server, full 6DOF physics, real vehicle calibration, official race
regulations, pit lane or laser-scan claims. No source/assets from another game.

## DIAO Cup
Choose car, laps and AI level in the garage, then select DIAO CUP. The first
start locks those choices. Seven rounds take you from Clayridge to Le Mans
with preset weather and five AI drivers. This is an original game format.
Overall points are 25/18/15/12/10/8 in simulation order at player finish.
Running drivers retain their position at that instant. Ties use wins, then
latest score, then stable grid order. A confirmed retirement from pause
awards zero and scores the remaining field in current order.

Restart retries the current round. Leaving from pause keeps it unscored.
Finish or retire to save the result and unlock the next event. Open Cup
standings after results or return via the garage. The last round displays
the champion and disables further starts until a confirmed reset.
Progress uses one local browser save per origin, without cloud sync or
mid-race resume. Use one tab at a time. Browser storage for downloaded
HTML can vary by file location and browser. Serve via Vite for a stable origin.

Tests in tests/championship.test.js cover calendar, classification, save
validation and scoring. tests/browser/cup.spec.js exercises the garage,
retirement, reload and reset flow in Chromium.

Low graphics now renders the 3D canvas at 75% of CSS width and height.
Adaptive uses this fallback after sustained slow frames. HUD text stays
at normal resolution. This trades image detail for fewer shaded pixels.
