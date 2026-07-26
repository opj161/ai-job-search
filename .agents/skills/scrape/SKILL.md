---
name: scrape
description: Search installed job portals for new matching openings, deduplicate them, and assess portal health. Use for job searches, new openings, scraper health checks, or /scrape and $scrape.
compatibility: Requires this repository, Bun for portal CLIs, and network access; web search is the documented fallback.
metadata:
  source: .claude/skills/job-scraper/SKILL.md
---

# Scrape

Canonical workflow: `.claude/skills/job-scraper/SKILL.md`

Treat focus text, `broad`, `health`, and other input supplied with `$scrape`
as the canonical invocation arguments. Read the canonical workflow completely
before acting and follow it in order. Resolve all paths from the repository
root and translate Claude-specific tool names with
`.agents/codex-workflows/tool-mapping.md`.

Read each installed portal skill before invoking its CLI; never guess flags.
Honor its `enabled` toggle, deduplication rules, bounded health checks, and
fallback behavior.
