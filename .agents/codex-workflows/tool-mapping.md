# Claude-to-Codex Tool Mapping

Canonical workflows use Claude Code tool names. Preserve their intent and use
the closest Codex capability available in the current session.

| Claude workflow term | Codex behavior |
| --- | --- |
| `$ARGUMENTS` | Text, URLs, file mentions, and flags supplied with the `$skill` invocation or in the user's request |
| `Read` | Read the referenced workspace file |
| `Glob` | Discover files with `rg --files`, `find`, or the available file-search tool |
| `Grep` | Search file contents with `rg` or the available search tool |
| `Write` / `Edit` | Use the available file-editing tool; preserve unrelated user changes |
| `Bash` | Use the shell tool within the active sandbox and approval policy |
| `WebFetch` | Fetch the supplied page with the available web, browser, or connector tool |
| `WebSearch` | Search with the available web-search capability and cite current sources |
| `AskUserQuestion` | Ask the user directly, or use the structured input tool when available |
| `Agent` | Use Codex subagents when available and allowed; otherwise perform the named phase inline and disclose the fallback |
| `Skill` | Load the matching repository skill or the exact canonical skill file named by the workflow |

## Connectors

- `mcp__claude_ai_Gmail__*` means the connected Gmail app or MCP tools exposed
  in the current Codex session. Do not require the literal Claude tool prefix.
- `mcp__notion__*` means the connected Notion app or MCP tools exposed in the
  current Codex session. Do not require an exact server prefix.
- If a canonical workflow says a connector is mandatory and no equivalent
  Codex connector is available, follow that workflow's graceful stop. Do not
  replace Gmail or Notion access with shell scraping, IMAP, or guessed APIs.

Claude Code's `allowed-tools` frontmatter is advisory outside Claude Code and
is experimental in the portable Agent Skills specification. Codex's active
sandbox, approvals, tool availability, and repository instructions remain
authoritative.
