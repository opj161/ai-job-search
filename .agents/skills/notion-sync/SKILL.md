---
name: notion-sync
description: Publish ranked jobs and tracked applications to a read-only Notion presentation database. Use when the user asks to sync the job pipeline to Notion or invokes /notion-sync or $notion-sync.
compatibility: Requires this repository and a connected Notion app or MCP integration in Codex.
metadata:
  source: .claude/commands/notion-sync.md
---

# Notion Sync

Canonical workflow: `.claude/commands/notion-sync.md`

Treat flags supplied with `$notion-sync` as `$ARGUMENTS`. Read the canonical
workflow completely before acting and follow it in order. Resolve all paths
from the repository root and translate Claude-specific tool names with
`.agents/codex-workflows/tool-mapping.md`.

References to `mcp__notion__*` mean the connected Notion tools available in
Codex, not a required literal server prefix. If Notion is unavailable, follow
the canonical graceful stop. Keep repository files as the system of record
and never sync data back from Notion.
