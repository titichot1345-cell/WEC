"""Validate a public research evidence registry; Python standard library only."""
import argparse
import json
import re
import sys
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
DEFAULT = ROOT / "research" / "registry.json"
ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_-]*$")


def validate(data):
    errors = []
    if not isinstance(data, dict) or data.get("schema_version") != 1:
        return ["Expected registry object with schema_version 1."]

    def entries(key):
        rows = data.get(key)
        if not isinstance(rows, list):
            errors.append(f"{key}: expected array")
            return {}
        result = {}
        for row in rows:
            if not isinstance(row, dict):
                errors.append(f"{key}: expected object")
                continue
            ident = row.get("id")
            if not isinstance(ident, str) or not ID.fullmatch(ident):
                errors.append(f"{key}: invalid ID")
                continue
            if ident in result:
                errors.append(f"{key}: duplicate ID {ident}")
                continue
            result[ident] = row
        return result

    def nonblank(row, field, context):
        v = row.get(field)
        if not isinstance(v, str) or not v.strip():
            errors.append(f"{context}: missing {field}")
            return False
        return True

    def iso(row, field, context, optional=False):
        value = row.get(field)
        if optional and value is None:
            return
        try:
            if not isinstance(value, str) or date.fromisoformat(value).isoformat() != value:
                raise ValueError
        except ValueError:
            errors.append(f"{context}: {field} must be YYYY-MM-DD")

    questions = entries("questions")
    sources = entries("sources")
    claims = entries("claims")
    for qid, row in questions.items():
        nonblank(row, "question", qid)
        if row.get("status") not in ("open", "in_progress", "complete"):
            errors.append(f"{qid}: invalid question status")
    for sid, row in sources.items():
        for key in ("title", "rights"):
            nonblank(row, key, sid)
        if row.get("type") not in ("primary", "secondary", "dataset", "documentation"):
            errors.append(f"{sid}: invalid source type")
        try:
            url = urlsplit(row.get("url", ""))
            if url.scheme != "https" or not url.hostname or url.username or url.password:
                raise ValueError
        except (ValueError, TypeError, AttributeError):
            errors.append(f"{sid}: expected HTTPS source URL without credentials")
        iso(row, "accessed_on", sid)
        iso(row, "published_on", sid, optional=True)
    supported = set()
    for cid, row in claims.items():
        qid = row.get("question_id")
        valid_question = isinstance(qid, str) and qid in questions
        if not valid_question:
            errors.append(f"{cid}: unknown question ID")
        nonblank(row, "statement", cid)
        nonblank(row, "limitations", cid)
        status = row.get("status")
        if status not in ("hypothesis", "supported", "disputed"):
            errors.append(f"{cid}: invalid claim status")
        refs = row.get("source_ids")
        if not isinstance(refs, list) or not all(isinstance(s, str) for s in refs):
            errors.append(f"{cid}: source_ids must be a list of strings")
            refs = []
        if len(refs) != len(set(refs)):
            errors.append(f"{cid}: duplicate source references")
        if any(ref not in sources for ref in refs):
            errors.append(f"{cid}: unknown source ID")
        if status in ("supported", "disputed"):
            if not refs:
                errors.append(f"{cid}: evidence claim needs at least one source")
            has_evidence = nonblank(row, "evidence", cid)
            if status == "supported" and valid_question and refs and has_evidence and all(ref in sources for ref in refs):
                supported.add(qid)
    for qid, row in questions.items():
        if row.get("status") == "complete" and qid not in supported:
            errors.append(f"{qid}: completed question requires a supported claim")
    return errors


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["validate", "summary"])
    parser.add_argument("--registry", type=Path, default=DEFAULT)
    args = parser.parse_args(argv)
    try:
        data = json.loads(args.registry.read_text(encoding="utf-8"))
    except (OSError, UnicodeError, json.JSONDecodeError) as exc:
        print(f"Registry read failed: {exc}", file=sys.stderr)
        return 1
    errors = validate(data)
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    if args.command == "validate":
        print("Research registry structure valid (not a truth or source-quality audit).")
    else:
        for key in ("questions", "sources", "claims"):
            print(f"{key}: {len(data[key])}")
        print("supported claims:", sum(c["status"] == "supported" for c in data["claims"]))
        if not data["questions"]:
            print("Scope awaiting project input; no research findings.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
