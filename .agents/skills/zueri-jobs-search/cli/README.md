# zueri-jobs-cli

Zero-dependency Bun CLI for [zueri.jobs](https://www.zueri.jobs), a Zürich-focused job
board. Every posting is in or around Zürich, so results are commutable by construction.

`robots.txt` allows `/jobs` and sets `Crawl-delay: 1`, which this CLI honours.

## Install

```bash
bun install   # dev types only — `dependencies` is empty
```

## Usage

```bash
bun run src/cli.ts search -q "Nachhaltigkeit" --format table
bun run src/cli.ts search -q "data" -l "Zürich" --jobage 30 --format table
bun run src/cli.ts detail "https://www.zueri.jobs/jobs/517677890-data-generalist-…"
bun run src/cli.ts --help
```

## Parsing approach

Reads the page's `window.jobsList = window.jobsList.concat([...])` hydration blob rather
than the rendered cards. The blob carries the real location, posting date, and the
**full description**; the visible markup carries none of those and its location line is a
category tag (`"💼 Jobs in Zürich"`). Details in [`../url-reference.md`](../url-reference.md).

Because descriptions ship with search results, `detail` is rarely needed.

## Layout

| File | Role |
|---|---|
| `src/core.ts` | **Shared portal-skill core — byte-identical across every `*-search` skill.** |
| `src/helpers.ts` | zueri.jobs-specific: blob extraction, field mapping, emoji/date cleanup. |
| `src/cli.ts` | Flags, help text, command dispatch. |
| `src/commands/` | `search` and `detail`. |
| `tests/` | Contract tests and pure-function parsing tests. |

## Scripts

```bash
bun run typecheck   # tsc --noEmit
bun test            # 38 tests, all offline
```
