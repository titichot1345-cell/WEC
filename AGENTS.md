# WEC repository instructions

- Work only in titichot1345-cell/WEC. Do not alter or merge into GT3 Racing, Experimental-GT3 or their branches without explicit separate authorization.
- The MASTER PROMPT received 2026-12-27 is the project requirement source. Prioritize a playable, tested build; proceed autonomously with incremental commits, no approval gates for authorized work.
- Keep SI units, a deterministic 120 Hz simulation independent of rendering, data-driven catalogs and testable modules. Mark measured, estimated and unknown values; cite sources and record data rights.
- Use original art/audio and properly licensed datasets. Never import another commercial game's assets. Preserve ODbL data notices and MIT notices.
- Project-local skill snapshots are not evidence of platform registration. Consult relevant SKILL.md files, review scripts and dependencies before execution.
- Never commit secrets, private attachments, node_modules, generated browser binaries or credentials. No paid cloud service without consent.
- Use locked dependencies, pinned CI actions, tests and npm audit. Inspect existing status and do not overwrite unrelated work.
- Report in Thai, code in English. Report actual tests and outstanding limitations, not speculative completion.


## Multi-agent collaboration (ChatGPT, Grok, Grok Build)
- Treat GitHub as the shared source of truth; never assume another agent's unpushed workspace is visible.
- Each agent works on a dedicated branch named `agent/<agent>/<short-task>` (for example `agent/grok/telemetry-review` or `agent/grok-build/pit-strategy`). Never work directly on `main` for feature changes.
- Keep one active writer per file at a time. Split physics, race-control, track-data and UI changes into separate branches when possible.
- Open a Pull Request for every change. Include task scope, root cause/design rationale, changed files, tests actually run, limitations, data provenance and license notes.
- Require CI success and an independent review before merging. An agent must not approve or merge its own PR. Do not force-push, rewrite history, or merge unrelated work.
- Resolve conflicts by fetching the latest `main`, rebasing/merging only the agent branch, rerunning affected tests, and updating the PR. Never overwrite another agent's changes to make a conflict disappear.
- For vehicle physics, document coordinate conventions, SI units, sign conventions, fixed timestep, numerical stability evidence and regression tests. For race control, document state transitions and scenario tests. For telemetry, record source, license, sampling rate, units, synchronization, calibration method and residual/error metrics.
- If a tool or agent cannot access GitHub, it must return a patch/diff and test evidence; do not claim the repository was updated.
