# Skill intake

Expected project-specific skill count: **43**. The exact list and versioned sources
are not yet supplied. The platform's currently available skills are not necessarily
the requested set. No requested skill has been verified or installed at this stage.

Use `manifest.json` to record an entry only after its name and origin are known.
For each entry record:
- unique name, canonical source URL or path and pinned revision;
- license, purpose and dependencies;
- required filesystem/network privileges and install command;
- review status, install result and version evidence;
- a safe isolated smoke test and its result.

Review the skill instructions and any executable setup before running. Do not
blanket-install unknown scripts. Do not broaden account permissions automatically.
A skill is "installed" only after verifying its actual version and test success.
Do not commit access tokens or machine-specific private paths.
