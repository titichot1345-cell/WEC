# WEC

Independent project workspace: [titichot1345-cell/WEC](https://github.com/titichot1345-cell/WEC).
No changes to GT3 Racing or Experimental-GT3 are authorized by this repository setup.

## Status

This is a provisional engineering baseline, not the game implementation.
The MASTER PROMPT, project-specific attachments, and exact 43-skill manifest are pending receipt.
No game engine, application framework, assets, or application package dependencies have been selected.

## Start here

- [Project rules](AGENTS.md)
- [Intake and acceptance checklist](docs/PROJECT-INTAKE.md)
- [Skill intake](docs/skills/README.md)
- [Research workflow](research/README.md)
- [Security and dependency baseline](SECURITY.md)

## Local checks

Python 3.10+ and Git are sufficient for the current scaffold. No pip or npm install is needed.

```sh
python3 -m unittest discover -s tests -v
python3 tools/check_baseline.py
python3 tools/research.py validate
python3 tools/research.py summary
```

GitHub Actions runs the same checks on pushes and pull requests. Dependabot is configured
for Actions updates. Add a locked dependency inventory and ecosystem-specific audit before
introducing a game/runtime stack. A green baseline check does not prove the future game is secure.
