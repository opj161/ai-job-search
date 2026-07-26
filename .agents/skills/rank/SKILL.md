---
name: rank
description: Batch-score newly scraped jobs and return a ranked shortlist. Use when the user asks to rank, score, prioritize, or shortlist job matches, or invokes /rank or $rank.
compatibility: Requires this repository, web access for postings, and optional Codex subagent support for parallel scoring.
metadata:
  source: .claude/commands/rank.md
---

# Rank

Canonical workflow: `.claude/commands/rank.md`

Treat focus text and flags supplied with `$rank` as `$ARGUMENTS`. Read the
canonical workflow completely before acting and follow it in order. Resolve
all paths from the repository root and translate Claude-specific tool names
with `.agents/codex-workflows/tool-mapping.md`.

Rank only from fetched posting content and the canonical rubric. Do not invent
content for expired or inaccessible postings, and do not apply to jobs from
this workflow.
