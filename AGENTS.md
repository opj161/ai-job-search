---
framework_version: 1.0.0
---

# Agent Guidelines: AI Job Search

This workspace is structured to manage job search activities, scraper tools, CVs, cover letters, and interview preparation.

## Thin-Pointer Design (Single Source of Truth)

To prevent duplication and configuration drift across different AI agent frameworks (Claude Code, Google Antigravity, Codex, Cursor, Gemini CLI, etc.), this workspace uses a unified thin-pointer design. All agent runtimes should load the canonical specifications and candidate profiles from the files and directories below:

1. **Personal Candidate Profile:**
   - The candidate profile, contact details, education, and target preferences are defined in [CLAUDE.md](CLAUDE.md) and the individual profile methodology files under [.claude/skills/job-application-assistant/](.claude/skills/job-application-assistant/) (specifically `01-*.md` etc.).
2. **Canonical Workflow Specifications:**
   - The step-by-step instructions and triggers for tasks (setup, scrape, rank, apply, upskill, interview) are defined in the [.claude/](.claude/) directory (specifically under `.claude/skills/` and `.claude/commands/`).
   - Do not duplicate these rules or specifications. Treat `.claude/` files as the single source of truth.
3. **Portal Search Skills:**
   - Job-portal search CLIs live under [.agents/skills/](.agents/skills/) in the portable Agent Skills format (with a `SKILL.md` per portal). Codex and Antigravity discover these automatically; the `/scrape` workflow in [.claude/skills/job-scraper/](.claude/skills/job-scraper/) orchestrates them.
4. **Codex Workflow Adapters:**
   - Codex discovers the command-named adapters under [.agents/skills/](.agents/skills/). Invoke them explicitly as `$setup`, `$scrape`, `$apply`, and so on; see [.agents/codex-workflows/README.md](.agents/codex-workflows/README.md) for the complete map.
   - Every adapter is a thin pointer. Read its declared canonical `.claude` workflow completely before acting, treat input supplied with the Codex skill as the source workflow's `$ARGUMENTS`, and resolve repository paths from the repository root.
   - When a canonical workflow names a Claude Code tool, use the Codex equivalent documented in [.agents/codex-workflows/tool-mapping.md](.agents/codex-workflows/tool-mapping.md). Connector prefixes are runtime-specific: match Gmail and Notion tools by capability, not by a literal Claude MCP name.
   - Never copy canonical workflow steps into a Codex adapter. Update the `.claude` source and keep the adapter limited to discovery, argument forwarding, tool translation, and Codex-specific safety notes.
