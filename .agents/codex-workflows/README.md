# Codex Workflow Compatibility

Codex discovers repository skills from `.agents/skills/`. The command-named
skills in this repository are thin adapters: they make the Claude workflows
discoverable without copying or rewriting them.

Use `/skills` to inspect available skills, then invoke a workflow with `$`:

| Claude Code | Codex |
| --- | --- |
| `/setup` | `$setup` |
| `/scrape` | `$scrape` |
| `/rank` | `$rank` |
| `/apply <posting>` | `$apply <posting>` |
| `/interview` | `$interview` |
| `/outcome` | `$outcome` |
| `/expand` | `$expand` |
| `/upskill` | `$upskill` |
| `/gmail-sync` | `$gmail-sync` |
| `/notion-sync` | `$notion-sync` |
| `/html-report` | `$html-report` |
| `/add-template` | `$add-template` |
| `/add-portal` | `$add-portal` |
| `/reset` | `$reset` |

The `.claude/commands/*.md` and `.claude/skills/*` files remain the behavioral
source of truth. Each adapter must read its canonical workflow completely
before acting, treat text after the `$skill` mention as `$ARGUMENTS`, and use
[tool-mapping.md](tool-mapping.md) when the source names a Claude-specific
tool.

Codex may also invoke a skill implicitly when the request matches its
description. If a newly added or changed skill does not appear, restart Codex.
