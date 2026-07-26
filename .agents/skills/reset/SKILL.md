---
name: reset
description: Reset candidate profile data, source documents, or both. Use only when the user explicitly asks to reset, clear, wipe, or start over, or invokes /reset or $reset.
compatibility: Requires this repository and Codex file capabilities.
metadata:
  source: .claude/commands/reset.md
---

# Reset

Canonical workflow: `.claude/commands/reset.md`

Treat the requested scope supplied with `$reset` as `$ARGUMENTS`. Read the
canonical workflow completely before acting and follow it in order. Resolve
all paths from the repository root and translate Claude-specific tool names
with `.agents/codex-workflows/tool-mapping.md`.

This workflow is destructive. Inventory and display the exact target set, then
require the canonical explicit confirmation token before deleting or
rewriting anything.
