# Research workflow

This is an empty evidence registry and validation system. Research scope and questions
remain pending the MASTER PROMPT. No findings have been fabricated.

1. Add a specific question to `registry.json` with an ID, question and status
   (open, in_progress, complete).
2. Record each reviewed source with unique ID, title, public HTTPS URL,
   source type (primary, secondary, dataset, documentation), publication date if known,
   access date and rights/limitations. Prefer authoritative primary sources. Verify dates
   and versions, and record uncertainty.
3. Connect claims to question IDs and evidence source IDs. Use statuses
   hypothesis, supported, disputed. Supported claims require explicit evidence
   and at least one source; completed questions require a supported claim.
4. Summarize findings and conflicting evidence; preserve open uncertainties.
   Paraphrase and quote only within permission limits. Public Git is not a private data store.
5. Run `python3 tools/research.py validate` and `python3 tools/research.py summary`.
   Structural validity does not establish that a source is reliable or a claim is true.

A source may use fields: id, title, url, type, accessed_on (YYYY-MM-DD),
published_on (YYYY-MM-DD or null), rights. A claim uses id, question_id,
statement, status, source_ids, evidence, limitations.
Never store private materials, secrets, copyrighted music or assets fetched without
authorization. Store approved references rather than copying third-party content.
