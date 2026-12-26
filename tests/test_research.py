import copy
import unittest
from tools.research import validate


def valid_registry():
    return {
        "schema_version": 1,
        "questions": [{"id": "q1", "question": "Fixture question", "status": "complete"}],
        "sources": [{"id": "s1", "title": "Fixture", "url": "https://example.org/",
                     "type": "primary", "accessed_on": "2026-12-27",
                     "published_on": None, "rights": "test fixture"}],
        "claims": [{"id": "c1", "question_id": "q1", "statement": "Fixture only",
                    "status": "supported", "source_ids": ["s1"],
                    "evidence": "Synthetic test", "limitations": "Not a real finding"}],
    }


class ResearchTests(unittest.TestCase):
    def test_empty_is_valid(self):
        self.assertEqual([], validate({"schema_version": 1, "questions": [], "sources": [], "claims": []}))

    def test_supported_claim(self):
        self.assertEqual([], validate(valid_registry()))

    def test_duplicate_source(self):
        data = valid_registry()
        data["sources"].append(copy.deepcopy(data["sources"][0]))
        self.assertIn("sources: duplicate ID s1", validate(data))

    def test_missing_evidence(self):
        data = valid_registry()
        data["claims"][0]["evidence"] = ""
        self.assertIn("c1: missing evidence", validate(data))

    def test_unknown_reference(self):
        data = valid_registry()
        data["claims"][0]["source_ids"] = ["missing"]
        self.assertIn("c1: unknown source ID", validate(data))

    def test_complete_needs_support(self):
        data = valid_registry()
        data["claims"][0]["status"] = "hypothesis"
        self.assertIn("q1: completed question requires a supported claim", validate(data))

    def test_url_and_date(self):
        data = valid_registry()
        data["sources"][0].update(url="http://example.org", accessed_on="not a date")
        errors = validate(data)
        self.assertTrue(any("HTTPS" in e for e in errors))
        self.assertTrue(any("YYYY-MM-DD" in e for e in errors))

    def test_bad_types(self):
        data = valid_registry()
        data["claims"][0]["question_id"] = []
        data["sources"][0]["url"] = []
        self.assertTrue(validate(data))
