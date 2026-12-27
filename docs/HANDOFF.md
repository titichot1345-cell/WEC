# Changelog and handoff
## 0.1.0 — 2026-12-27
- Replaced baseline scaffold with a playable original endurance game.
- Added three original class cars and three race courses, deterministic solver,
  AI, wet conditions, procedural WebGL scene/audio and responsive garage/HUD.
- Added real GIS provenance, data generator, research register, skill snapshots,
  tests and release packaging.
- Installed locked npm dependencies. Keep generated build and large tooling
  outside Git; publish packaged assets only with license notices.

## 0.2.0 — 2026-12-27
- Added Le Mans, Fuji, Portimão and Barcelona-Catalunya after closed-loop length
  checks against published references. Sebring was rejected for a >2% length gap.
- Added a synthetic pit corridor, pit service, sprint/endurance/qualifying modes,
  and recorded session replay.
- Reduced software-render cost with coarser long-track meshes, lower default
  pixel ratio and shadows reserved for high quality.

## Next engineering work
1. Obtain licensed vehicle measurements and high-resolution road geometry,
   then calibrate axle/wheel/suspension models against telemetry.
2. Replace synthetic pit corridors with surveyed pit geometry and official rules.
3. Introduce authoritative network transport and adversarial input tests.
4. Profile physical PC/mobile GPUs; software Le Mans frames remain below 30 FPS.
5. Review remaining candidate venues; do not treat the discovery list as playable.
6. Independently review quarantined skill scripts, then verify actual runtime
   registration and Python dependency audit; install additional tools only as needed.
