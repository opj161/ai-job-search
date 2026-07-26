---
name: outcome
description: Record application progress, results, interview feedback, or draft a bounded follow-up for a quiet application. Use for status updates, offers, rejections, follow-ups, or /outcome and $outcome.
compatibility: Requires this repository and Codex file capabilities.
metadata:
  source: .claude/commands/outcome.md
---

# Outcome

Canonical workflow: `.claude/commands/outcome.md`

Treat the company, role, outcome, follow-up request, and other text supplied
with `$outcome` as `$ARGUMENTS`. Read the canonical workflow completely
before acting and follow it in order. Resolve all paths from the repository
root and translate Claude-specific tool names with
`.agents/codex-workflows/tool-mapping.md`.

Write only the state and archive data owned by this workflow. Do not
recalibrate profile or evaluation files here.
