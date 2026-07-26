---
name: setup
description: Run profile onboarding or update one profile section from documents, a CV, or an interview. Use when the user asks to set up, onboard, import a resume, populate the profile, or invokes /setup or $setup.
compatibility: Requires this repository and Codex file capabilities; some setup paths use web search.
metadata:
  source: .claude/commands/setup.md
---

# Setup

Canonical workflow: `.claude/commands/setup.md`

Treat section flags and all other input supplied with `$setup` as
`$ARGUMENTS`. Read the canonical workflow completely before acting and follow
it in order. Resolve all paths from the repository root and translate
Claude-specific tool names with
`.agents/codex-workflows/tool-mapping.md`.

Start at the canonical Step 0 unless a supported section flag was supplied.
Do not invoke scraper workflows during onboarding; only mention job search
when the setup workflow reaches its next-steps section.
