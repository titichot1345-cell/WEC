# AI collaboration workflow

## Purpose
Use this repository as the single source of truth for work shared by ChatGPT, Grok (chat/research), and Grok Build (coding agent). These are separate sessions and do not share uncommitted files or private context. Only commits and pull requests pushed to GitHub are visible to the other participants.

## Roles
- **ChatGPT:** architecture, vehicle-dynamics reasoning, test design, code review, research synthesis, and integration review.
- **Grok (chat):** independent technical critique, source discovery, alternative derivations, and review of assumptions. Return findings with primary-source URLs and explicit uncertainty.
- **Grok Build:** repository-aware implementation, local builds/tests, refactoring, and pull-request preparation.
- **Project owner:** decides priorities, supplies licensed telemetry/assets when needed, reviews cross-agent tradeoffs, and approves merges/releases.

Roles are suggestions, not claims that an agent has access to another agent's session or can act without its configured GitHub permissions.

## Git workflow
1. Fetch the latest `main` before starting.
2. Create one task branch: `agent/<agent>/<short-task>`, e.g. `agent/grok/vehicle-model-review`, `agent/grok-build/4wheel-suspension`, `agent/chatgpt/steering-regression`.
3. Keep the task narrow. Avoid concurrent edits to the same files; agree on file ownership before parallel work.
4. Commit small, reviewable changes. Do not commit secrets, tokens, local credentials, generated browser binaries, or `node_modules`.
5. Push the branch and open a PR to `main`. Do not push feature work directly to `main`, force-push shared branches, or merge your own PR.
6. Run relevant tests locally and let GitHub Actions run. A green CI is necessary but not sufficient for physical correctness.
7. A separate reviewer checks the diff, tests, assumptions, data provenance, and regressions. Merge only after owner approval and successful CI.

## Recommended parallel work packages
- **Vehicle dynamics:** coordinate-frame/sign convention document, rigid-body 6DOF equations, per-wheel contact/suspension, tire forces, stability and conservation checks.
- **Telemetry calibration:** define a telemetry schema; accept only licensed/user-provided datasets; normalize SI units and timestamps; fit parameters on training laps and validate on held-out laps; report residuals and confidence intervals.
- **Pit and race control:** state-machine design for pit request, pit entry gate, pit speed, pit-box target, service, pit exit merge, yellow/VSC/safety-car phases, penalties and restart rules.
- **Independent review:** Grok reviews equations, regulations and edge cases without editing the same implementation files as Grok Build.

## Evidence required in every PR
- Problem statement and acceptance criteria.
- Exact files changed and design decisions.
- Tests run and their actual result (commands and summaries).
- For physics: units, coordinate axes, positive directions, timestep, numerical tolerances, invariants and regression cases.
- For telemetry: dataset owner/source URL, license/permission, sensor channels, sample rate, units, synchronization, filtering, train/validation split, fitted parameters and error metrics.
- For race control: state-transition table and tests for legal/illegal transitions.
- Known limitations and follow-up work.

## Safety and integrity
- Never place API keys, tokens, cookies, or private telemetry in GitHub.
- Do not scrape restricted data or reuse copyrighted game assets.
- Do not treat generated/synthetic telemetry as real-world calibration evidence.
- Do not label an estimated track, vehicle or pit-lane value as measured.
- Keep GT3 Racing and Experimental-GT3 repositories out of this project.
