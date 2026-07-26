#!/usr/bin/env python3
"""Lint the repo's skill, command, and settings files.

Run from anywhere: python tools/lint_skills.py

Checks:
- Every SKILL.md (.claude/skills/*, .agents/skills/*) has YAML frontmatter that
  parses, with non-empty `name` and `description` keys
- Codex workflow adapters use portable names, point at existing canonical
  `.claude` workflows, and cover every current Claude command
- `allowed-tools` entries of the form `Bash(bun run <path> *)` point at files
  that exist (skill paths resolve relative to the repo root and to .agents/)
- Every .claude/commands/*.md starts with a `# /<name>` title
- .claude/settings.json is valid JSON with a permissions.allow list

Exit code 0 on success, 1 with a failure list otherwise.
"""

import json
import re
import sys
from pathlib import Path

try:
    import yaml
except ImportError:
    sys.exit("lint_skills.py requires PyYAML: pip install pyyaml")

ROOT = Path(__file__).resolve().parent.parent
errors: list[str] = []
SKILL_NAME_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
CANONICAL_WORKFLOW_RE = re.compile(r"^Canonical workflow: `([^`]+)`$", re.MULTILINE)
CODEX_WORKFLOW_MARKER = ROOT / ".agents" / "codex-workflows" / "README.md"


def rel(path: Path) -> str:
    return str(path.relative_to(ROOT))


def check_skill(path: Path) -> None:
    text = path.read_text(encoding="utf-8")
    if not text.startswith("---\n"):
        errors.append(f"{rel(path)}: missing YAML frontmatter (file must start with ---)")
        return
    end = text.find("\n---", 4)
    if end == -1:
        errors.append(f"{rel(path)}: unterminated YAML frontmatter")
        return
    try:
        data = yaml.safe_load(text[4:end])
    except yaml.YAMLError as exc:
        errors.append(f"{rel(path)}: frontmatter is not valid YAML: {exc}")
        return
    if not isinstance(data, dict):
        errors.append(f"{rel(path)}: frontmatter did not parse to a mapping")
        return
    for key in ("name", "description"):
        if not data.get(key):
            errors.append(f"{rel(path)}: frontmatter missing required key '{key}'")

    name = data.get("name")
    if isinstance(name, str) and path.is_relative_to(ROOT / ".agents" / "skills"):
        if len(name) > 64 or not SKILL_NAME_RE.fullmatch(name):
            errors.append(
                f"{rel(path)}: Agent Skills name must be <=64 lowercase letters, numbers, or hyphens"
            )
        if name != path.parent.name:
            errors.append(
                f"{rel(path)}: Agent Skills name {name!r} must match parent directory {path.parent.name!r}"
            )

    canonical_match = CANONICAL_WORKFLOW_RE.search(text)
    if canonical_match:
        canonical = canonical_match.group(1)
        target = ROOT / canonical
        if not canonical.startswith(".claude/"):
            errors.append(f"{rel(path)}: canonical workflow must be under .claude/: {canonical}")
        if not target.is_file():
            errors.append(f"{rel(path)}: canonical workflow does not exist: {canonical}")

        metadata = data.get("metadata", {})
        source = metadata.get("source") if isinstance(metadata, dict) else None
        if source != canonical:
            errors.append(
                f"{rel(path)}: metadata.source must match canonical workflow {canonical!r}"
            )

        description = data.get("description")
        if isinstance(description, str) and len(description) > 1024:
            errors.append(f"{rel(path)}: Codex adapter description exceeds 1024 characters")

    allowed = data.get("allowed-tools", "")
    if isinstance(allowed, str):
        for match in re.finditer(r"bun run ([^\s)]+)", allowed):
            target = match.group(1).rstrip("*")
            if not target or target.endswith("/"):
                continue
            # Targets may contain globs (e.g. .agents/skills/*/cli/src/cli.ts);
            # require at least one existing file to match.
            if "*" in target:
                if not list(ROOT.glob(target)) and not list((ROOT / ".agents").glob(target)):
                    errors.append(f"{rel(path)}: allowed-tools glob matches no files: {target}")
            else:
                candidates = [ROOT / target, ROOT / ".agents" / target]
                if not any(c.is_file() for c in candidates):
                    errors.append(f"{rel(path)}: allowed-tools references a missing file: {target}")


def check_codex_workflow_coverage(skills: list[Path]) -> None:
    """Ensure the opt-in Codex adapter layer tracks the current Claude workflows."""
    if not CODEX_WORKFLOW_MARKER.is_file():
        return

    referenced: dict[str, list[Path]] = {}
    for path in skills:
        text = path.read_text(encoding="utf-8")
        match = CANONICAL_WORKFLOW_RE.search(text)
        if match:
            referenced.setdefault(match.group(1), []).append(path)

    expected = {
        rel(path)
        for path in (ROOT / ".claude" / "commands").glob("*.md")
    }
    for standalone in (
        ".claude/skills/job-scraper/SKILL.md",
        ".claude/skills/upskill/SKILL.md",
    ):
        if (ROOT / standalone).is_file():
            expected.add(standalone)

    for canonical in sorted(expected - referenced.keys()):
        errors.append(
            f"Codex workflow coverage: no .agents/skills adapter points to {canonical}"
        )


def check_command(path: Path) -> None:
    lines = path.read_text(encoding="utf-8").lstrip().splitlines()
    first = lines[0] if lines else ""
    if not first.startswith("# /"):
        errors.append(f"{rel(path)}: command file must start with a '# /<name>' title (found: {first[:50]!r})")


def check_settings() -> None:
    path = ROOT / ".claude" / "settings.json"
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        errors.append(f".claude/settings.json: {exc}")
        return
    if not isinstance(data, dict):
        errors.append(".claude/settings.json: expected top-level JSON value to be an object")
        return
    permissions = data.get("permissions", {})
    if not isinstance(permissions, dict):
        errors.append(".claude/settings.json: expected permissions to be an object")
        return
    if not isinstance(permissions.get("allow"), list):
        errors.append(".claude/settings.json: expected permissions.allow to be a list")


def main() -> int:
    skills = sorted(ROOT.glob(".claude/skills/*/SKILL.md")) + sorted(ROOT.glob(".agents/skills/*/SKILL.md"))
    commands = sorted((ROOT / ".claude" / "commands").glob("*.md"))
    if not skills:
        errors.append("no SKILL.md files found - glob roots are wrong or the tree moved")
    if not commands:
        errors.append("no command files found under .claude/commands/")

    for skill in skills:
        check_skill(skill)
    check_codex_workflow_coverage(skills)
    for command in commands:
        check_command(command)
    check_settings()

    if errors:
        print(f"lint_skills: {len(errors)} failure(s)")
        for err in errors:
            print(f"  - {err}")
        return 1
    print(f"lint_skills: OK ({len(skills)} skills, {len(commands)} commands, settings.json)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
