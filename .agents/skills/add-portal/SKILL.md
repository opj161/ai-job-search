---
name: add-portal
description: Investigate and scaffold a job-portal search integration. Use when the user says add portal, add job board, create a portal search skill, or invokes /add-portal or $add-portal.
compatibility: Requires this repository and Codex file, shell, and web capabilities.
metadata:
  source: .claude/commands/add-portal.md
---

# Add Portal

Canonical workflow: `.claude/commands/add-portal.md`

Treat everything supplied with `$add-portal` as `$ARGUMENTS`. Read the
canonical workflow completely before acting and follow it in order. Resolve
all paths from the repository root and translate Claude-specific tool names
with `.agents/codex-workflows/tool-mapping.md`.

Investigate the portal before scaffolding. Never invent endpoints, selectors,
or parser behavior, and stop when the canonical workflow's access checks say
to stop.
