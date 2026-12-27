# DIAO Motorsport Simulator — WEC

Original browser racing game, playable build v0.2.0 (2026-12-27).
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
