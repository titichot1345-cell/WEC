# Security and dependency status — 2026-12-27
Runtime: Three.js 0.188.0; Vite 8.4.6, Vitest 5.1.2, Playwright 1.66.1 and
yaml 2.9.1 are dev tooling. Exact versions and transitive registry integrity
are in package-lock.json. Install with npm ci --ignore-scripts; no user data
sent to external APIs by the game. CI has contents:read; checkout credentials
not persisted. Dependabot checks npm and GitHub Actions weekly.

Run npm run test:security (limited credential/config checks and npm audit).
The guard scans tracked and nonignored text; it is not a complete secret scan,
history scan, penetration test or license audit. Third-party skill scripts
are quarantined and not executed. Web browser software fallback used for tests
is not an application dependency and is not shipped.
Python research tools are preinstalled; pip check passed, pip-audit unavailable.
Scrapling and SpannerCG not deployed; Agent Browser replaced by Playwright.
No Google Cloud resources created. Online multiplayer absent; no network
security or production server readiness claims. No GitHub account settings
or branch-protection changes assumed.
Report sensitive issues privately to the owner, never in public issues.

Local npm audit reported 0 vulnerabilities and the baseline scanner passed.
This result covers npm's known advisories at the time, not future risks.
