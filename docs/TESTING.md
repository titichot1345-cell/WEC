# Verification — 2026-12-27
Local environment Node 24.24, Python 3.12; Chromium 158 software rendering.
- Vitest: 11 physics/track/race regression tests passed. Includes wet
  mixed-class full AI laps at the real courses and deterministic integration.
- Chromium Playwright: 3/3 passed (43.9 s); actual WebGL2 desktop, race speed,
  camera, settings, manual gear, pause/restart; touch mobile viewport acceleration,
  layout, buttons; actual frame progress without JS errors.
- Performance sample: 21 animation frames over 1688 ms (~12.4 FPS) on headless
  software-rendered browser. Not a real PC GPU or phone benchmark; 60/30 FPS
  targets unverified. No CPU/GPU memory profile on physical hardware.
- Skill snapshot checker: 43/43 verified; executable references quarantined.
- Track data tests check metric lengths, geometry continuity, attribution and
  reproducible generator. No laser-scan accuracy or surveyed barriers verified.
- Automated tests do not prove real-world handling, subjective audio quality,
  all input hardware, network security or full feature coverage. Real driver
  and hardware testing is required.
See commands in README; hosted GitHub Actions results must be checked separately.
- Python unittest: 19/19 passed (6 track, 13 security/research).
- npm audit: 0 known vulnerabilities reported at audit time; baseline 187
  text files scanned, no binary/large files skipped at that run.
