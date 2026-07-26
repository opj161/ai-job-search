---
name: gmail-sync
description: Propose application-status updates from Gmail and write only approved changes. Use when the user asks to sync recruiting email, scan Gmail for interview or rejection updates, or invokes /gmail-sync or $gmail-sync.
compatibility: Requires this repository and a connected Gmail app or MCP integration in Codex.
metadata:
  source: .claude/commands/gmail-sync.md
---

# Gmail Sync

Canonical workflow: `.claude/commands/gmail-sync.md`

Treat everything supplied with `$gmail-sync` as `$ARGUMENTS`. Read the
canonical workflow completely before acting and follow it in order. Resolve
all paths from the repository root and translate Claude-specific tool names
with `.agents/codex-workflows/tool-mapping.md`.

References to `mcp__claude_ai_Gmail__*` mean the connected Gmail tools
available in Codex, not a required literal tool prefix. If Gmail is not
connected, follow the canonical prerequisite stop. Never write classified
changes before the user approves the proposed batch.
