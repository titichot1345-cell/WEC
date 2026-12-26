# Skill inventory and usage
All 43 requested definitions are project-local source snapshots under
.agents/skills, with upstream MIT licenses, blob hashes, and reference status
in manifest.json. 72 direct Markdown references were retrieved; 20 executable
references from seven skills were quarantined under .tools/skill-review and
were not run. One filename/name mismatch was normalized and recorded.
`npm run test:skills` checks 43 unique names, YAML, hashes, direct references
and license presence. This is not validation of transitive references, hooks,
dependencies, global IDE registration or executable skill availability.

Applied workflow: research (source register, metrics and track provenance);
architecture/domain-modeling (separation of solver, data and renderer);
TDD, diagnosing-bugs/systematic-debugging (AI instability regression);
implementation and code review (functional game plus automated checks);
UI/UX design principles (garage, HUD and touch controls); Ponytail/Karpathy
principles (small modules, no unused cloud stack); verification-before-completion
(actual build, tests, failure disclosure). No claim that all skills were
invoked, or that script-dependent skills are fully functional.
