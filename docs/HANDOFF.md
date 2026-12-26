# Changelog and handoff
## 0.1.0 — 2026-12-27
- Replaced baseline scaffold with a playable original endurance game.
- Added three original class cars and three race courses, deterministic solver,
  AI, wet conditions, procedural WebGL scene/audio and responsive garage/HUD.
- Added real GIS provenance, data generator, research register, skill snapshots,
  tests and release packaging.
- Installed locked npm dependencies. Keep generated build and large tooling
  outside Git; publish packaged assets only with license notices.

## Next engineering work
1. Obtain licensed vehicle measurements and high-resolution road geometry,
   then calibrate axle/wheel/suspension models against telemetry.
2. Implement pit lane, official rules, complete race modes, replay.
3. Introduce authoritative network transport and adversarial input tests.
4. Profile physical PC/mobile GPUs, improve frame times with measured LOD.
5. Expand verified track layouts; candidate venue list is not playable geometry.
6. Independently review quarantined skill scripts, then verify actual runtime
   registration and Python dependency audit; install additional tools only as needed.
