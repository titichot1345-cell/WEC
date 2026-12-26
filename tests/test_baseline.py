import unittest
from pathlib import Path
from tools.check_baseline import check_file


class BaselineTests(unittest.TestCase):
    def test_env_block(self):
        self.assertTrue(check_file(Path(".env"), ""))
        self.assertFalse(check_file(Path(".env.example"), ""))

    def test_secret_redaction(self):
        sample = "gh" + "p_" + "A" * 36
        result = check_file(Path("notes.txt"), sample)
        self.assertTrue(result)
        self.assertNotIn(sample, str(result))

    def test_manifest_requires_audit(self):
        self.assertTrue(check_file(Path("app/package.json"), "{}"))

    def test_pinned_action(self):
        path = Path(".github/workflows/ci.yml")
        self.assertFalse(check_file(path, "uses: actions/checkout@" + "a" * 40))
        self.assertTrue(check_file(path, "uses: actions/checkout@v7"))
        self.assertFalse(check_file(path, "uses: ./local-action"))

    def test_clean_text(self):
        self.assertFalse(check_file(Path("README.md"), "WEC"))
