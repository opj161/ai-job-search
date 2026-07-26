import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


REPO_ROOT = Path(__file__).resolve().parent.parent
LINTER_SCRIPT = REPO_ROOT / "tools" / "lint_skills.py"


def run_linter(root: Path) -> subprocess.CompletedProcess:
    return subprocess.run(
        [sys.executable, str(root / "tools" / "lint_skills.py")],
        capture_output=True,
        text=True,
    )


class LinterRepoFixture(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.root, ignore_errors=True)

        tools = self.root / "tools"
        tools.mkdir()
        shutil.copy(LINTER_SCRIPT, tools / "lint_skills.py")
        # The Python-test CI job does not install PyYAML; the separate lint job
        # does. These settings-focused tests only need a valid frontmatter map.
        (tools / "yaml.py").write_text(
            "class YAMLError(Exception):\n"
            "    pass\n\n"
            "def safe_load(text):\n"
            "    data = {}\n"
            "    parent = None\n"
            "    for raw_line in text.splitlines():\n"
            "        if not raw_line.strip() or ':' not in raw_line:\n"
            "            continue\n"
            "        key, value = raw_line.strip().split(':', 1)\n"
            "        value = value.strip()\n"
            "        if raw_line.startswith('  ') and parent:\n"
            "            data[parent][key] = value\n"
            "        elif value:\n"
            "            data[key] = value\n"
            "            parent = None\n"
            "        else:\n"
            "            data[key] = {}\n"
            "            parent = key\n"
            "    return data\n",
            encoding="utf-8",
        )

        command = self.root / ".claude" / "commands" / "setup.md"
        command.parent.mkdir(parents=True)
        command.write_text("# /setup - Test setup command\n", encoding="utf-8")

        skill = self.root / ".claude" / "skills" / "example" / "SKILL.md"
        skill.parent.mkdir(parents=True)
        skill.write_text(
            "---\nname: example\ndescription: Example skill\n---\n",
            encoding="utf-8",
        )

        self.settings = self.root / ".claude" / "settings.json"
        self.write_settings({"permissions": {"allow": []}})

    def write_settings(self, data):
        self.settings.write_text(json.dumps(data), encoding="utf-8")


class SettingsShapeTests(LinterRepoFixture):
    def test_valid_settings_pass(self):
        result = run_linter(self.root)

        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("lint_skills: OK", result.stdout)

    def test_invalid_json_fails_cleanly(self):
        self.settings.write_text("{not json", encoding="utf-8")

        result = run_linter(self.root)

        self.assertEqual(result.returncode, 1)
        self.assertIn(".claude/settings.json", result.stdout)
        self.assertNotIn("Traceback", result.stderr)

    def test_non_object_root_fails_cleanly(self):
        for data in ([], "settings", 1, None):
            with self.subTest(data=data):
                self.write_settings(data)

                result = run_linter(self.root)

                self.assertEqual(result.returncode, 1)
                self.assertIn("top-level JSON value to be an object", result.stdout)
                self.assertNotIn("Traceback", result.stderr)

    def test_non_object_permissions_fails_cleanly(self):
        for permissions in ([], "permissions", 1, None):
            with self.subTest(permissions=permissions):
                self.write_settings({"permissions": permissions})

                result = run_linter(self.root)

                self.assertEqual(result.returncode, 1)
                self.assertIn("expected permissions to be an object", result.stdout)
                self.assertNotIn("Traceback", result.stderr)

    def test_non_list_allow_fails_cleanly(self):
        for allow in ({}, "Bash(bun run:*)", 1, None):
            with self.subTest(allow=allow):
                self.write_settings({"permissions": {"allow": allow}})

                result = run_linter(self.root)

                self.assertEqual(result.returncode, 1)
                self.assertIn("expected permissions.allow to be a list", result.stdout)
                self.assertNotIn("Traceback", result.stderr)


class CodexWorkflowAdapterTests(LinterRepoFixture):
    def setUp(self):
        super().setUp()
        workflow_docs = self.root / ".agents" / "codex-workflows"
        workflow_docs.mkdir(parents=True)
        (workflow_docs / "README.md").write_text(
            "# Codex Workflow Compatibility\n",
            encoding="utf-8",
        )
        self.write_adapter("setup", ".claude/commands/setup.md")

    def write_adapter(self, name: str, canonical: str):
        skill = self.root / ".agents" / "skills" / name / "SKILL.md"
        skill.parent.mkdir(parents=True, exist_ok=True)
        skill.write_text(
            "---\n"
            f"name: {name}\n"
            f"description: Run {name} when the user requests it.\n"
            "metadata:\n"
            f"  source: {canonical}\n"
            "---\n\n"
            f"Canonical workflow: `{canonical}`\n",
            encoding="utf-8",
        )

    def test_valid_adapter_passes(self):
        result = run_linter(self.root)

        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_broken_canonical_pointer_fails(self):
        self.write_adapter("setup", ".claude/commands/missing.md")

        result = run_linter(self.root)

        self.assertEqual(result.returncode, 1)
        self.assertIn("canonical workflow does not exist", result.stdout)
        self.assertIn("no .agents/skills adapter points to .claude/commands/setup.md", result.stdout)

    def test_new_claude_command_requires_an_adapter(self):
        command = self.root / ".claude" / "commands" / "rank.md"
        command.write_text("# /rank - Rank jobs\n", encoding="utf-8")

        result = run_linter(self.root)

        self.assertEqual(result.returncode, 1)
        self.assertIn("no .agents/skills adapter points to .claude/commands/rank.md", result.stdout)

    def test_adapter_name_must_match_directory(self):
        skill = self.root / ".agents" / "skills" / "setup" / "SKILL.md"
        skill.write_text(
            skill.read_text(encoding="utf-8").replace("name: setup", "name: onboarding"),
            encoding="utf-8",
        )

        result = run_linter(self.root)

        self.assertEqual(result.returncode, 1)
        self.assertIn("must match parent directory", result.stdout)


if __name__ == "__main__":
    unittest.main()
