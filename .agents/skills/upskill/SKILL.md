---
name: upskill
description: Analyze tracked jobs or one posting for skill gaps and produce a sourced learning plan. Use when the user asks what to learn, requests gap analysis or a learning plan, or invokes /upskill or $upskill.
compatibility: Requires this repository and web access for current learning resources.
metadata:
  source: .claude/skills/upskill/SKILL.md
---

# Upskill

Canonical workflow: `.claude/skills/upskill/SKILL.md`

Treat a posting URL and other input supplied with `$upskill` as the canonical
invocation arguments. Read the canonical workflow completely before acting
and follow it in order. Resolve all paths from the repository root and
translate Claude-specific tool names with
`.agents/codex-workflows/tool-mapping.md`.

Search for every recommended resource at execution time. Never invent course
names, URLs, authors, or providers.
