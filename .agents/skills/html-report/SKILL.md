---
name: html-report
description: Generate a self-contained offline HTML dashboard from the application tracker. Use when the user asks for a job-search dashboard, tracker report, HTML report, or invokes /html-report or $html-report.
compatibility: Requires this repository and Codex file capabilities.
metadata:
  source: .claude/commands/html-report.md
---

# HTML Report

Canonical workflow: `.claude/commands/html-report.md`

Treat the output path and flags supplied with `$html-report` as `$ARGUMENTS`.
Read the canonical workflow completely before acting and follow it in order.
Resolve all paths from the repository root and translate Claude-specific tool
names with `.agents/codex-workflows/tool-mapping.md`.

Keep the report self-contained and offline. Preserve the canonical escaping,
normalization, filtering, and output-validation requirements.
