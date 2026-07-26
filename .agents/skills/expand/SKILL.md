---
name: expand
description: Enrich the candidate profile from documents and linked public sources. Use when the user asks to expand or enrich the profile, find hidden skills, scan documents, or invokes /expand or $expand.
compatibility: Requires this repository and Codex file and web capabilities.
metadata:
  source: .claude/commands/expand.md
---

# Expand

Canonical workflow: `.claude/commands/expand.md`

Treat everything supplied with `$expand` as `$ARGUMENTS`. Read the canonical
workflow completely before acting and follow it in order. Resolve all paths
from the repository root and translate Claude-specific tool names with
`.agents/codex-workflows/tool-mapping.md`.

This workflow is additive only. Present sourced proposed additions and obtain
the confirmation required by the canonical workflow before writing.
