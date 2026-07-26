---
name: add-template
description: Register, list, or switch custom LaTeX CV and cover-letter templates. Use when the user says add template, list templates, use a custom template, or invokes /add-template or $add-template.
compatibility: Requires this repository, a supported LaTeX engine for validation, and Codex file and shell capabilities.
metadata:
  source: .claude/commands/add-template.md
---

# Add Template

Canonical workflow: `.claude/commands/add-template.md`

Treat everything supplied with `$add-template` as `$ARGUMENTS`. Read the
canonical workflow completely before acting and follow it in order. Resolve
all paths from the repository root and translate Claude-specific tool names
with `.agents/codex-workflows/tool-mapping.md`.

Do not activate a template until the canonical validation and test-compile
steps pass.
