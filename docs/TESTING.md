# Verification — 2026-12-27
Local environment Node 22.24, Python 3.12; Chromium software rendering.
- Vitest: 19 physics/track/race/pit/replay tests passed. Includes wet
  mixed-class full AI laps at Laguna Seca, Spa, Fuji, Portimão,
  Barcelona-Catalunya and Le Mans, plus pit service and endurance wear.
- Chromium Playwright: 3/3 passed (19.4 s); WebGL2 desktop, race speed,
  camera, settings, manual gear, pit request, pause/restart; touch mobile
  viewport acceleration, layout, weather chip above the classification panel;
  actual frame progress without JS errors.
- Performance sample after the render change: 24 animation frames over 1514 ms
  (~15.9 FPS) on the headless software-rendered Clayridge session. A separate
  2.5 s sample measured about 15.1 FPS on Clayridge and about 6.6 FPS on Le Mans.
  Before that render change, the same 2.5 s sample was about 5.6 FPS on
  Clayridge and 2.7 FPS on Le Mans. Not a real PC GPU or phone benchmark;
  60/30 FPS targets remain unverified.
- Skill snapshot checker: 43/43 verified; executable references quarantined.
- Track data tests check metric lengths, geometry continuity, attribution and
  reproducible generator. No laser-scan accuracy or surveyed barriers verified.
- Automated tests do not prove real-world handling, subjective audio quality,
  all input hardware, network security or full feature coverage. Real driver
  and hardware testing is required. Browser replay playback was not exercised
  by finishing a full race in Playwright; replay frames are covered by Vitest.
See commands in README; hosted GitHub Actions results must be checked separately.
- Python unittest: 19/19 passed (6 track, 13 security/research).
- npm audit: 0 known vulnerabilities reported at audit time; baseline 188
  text files scanned, no binary/large files skipped at that run.
