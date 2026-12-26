# Security baseline

Status: the initial repository contained only README.md. There is no application stack,
lockfile, or runtime dependency graph to audit. The scaffold uses Python's standard library.
The CI workflow uses the official checkout action pinned to the verified upstream release
commit, read-only contents permission, and no persisted checkout credentials. Dependabot
configuration covers GitHub Actions updates; alert settings and hosted run outcomes must
be checked separately.

## Checks

`python3 tools/check_baseline.py` rejects common credential files, a limited set of
recognizable credential patterns, symlinks, unpinned workflow actions and new common
dependency manifests until a proper stack audit is added. It is an early guardrail, not
a secret scanner, full software-composition analysis or security guarantee. It scans
tracked files plus non-ignored untracked regular files; git history and binaries are not audited.

Before adding dependencies: choose an approved registry, record exact versions, commit
lockfiles, audit transitive dependencies against current advisories, check licenses,
and add the appropriate audit and build/test commands to CI. Review dependency
install scripts, third-party actions and permissions; verify their provenance.
Do not suppress findings merely to pass CI.

## Vulnerability reporting

Do not open public issues containing credentials or exploit details; privately contact
the repository owner. Never commit credentials; revoke exposed credentials immediately.
Inspect GitHub repository settings for secret scanning, push protection, dependency
alerts and branch protection. These settings have not been changed by this scaffold.
