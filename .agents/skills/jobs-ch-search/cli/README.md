# jobs-ch-cli

Zero-dependency Bun CLI for searching [jobs.ch](https://www.jobs.ch), Switzerland's
largest general job board.

> **Personal use only.** Search uses the public JSON API behind the jobs.ch results
> page; `robots.txt` disallows `/api/` for crawlers. Keep volume low and don't use this
> commercially or for bulk collection.

## Install

```bash
bun install   # dev types only — `dependencies` is empty
```

## Usage

```bash
bun run src/cli.ts search -q "Nachhaltigkeit" -l "Zürich" --jobage 14 --format table
bun run src/cli.ts detail e6fc12a9-77b8-41e8-a5a3-ad7c5972f6e6 --format plain
bun run src/cli.ts --help
```

## Layout

| File | Role |
|---|---|
| `src/core.ts` | **Shared portal-skill core — keep byte-identical across every `*-search` skill.** Fetch with backoff, entity/HTML text handling, JSON-LD extraction, flag parsing, output rendering. |
| `src/helpers.ts` | jobs.ch-specific: endpoint URLs, field mapping, JSON-LD detail parsing. |
| `src/cli.ts` | Flags, help text, command dispatch. |
| `src/commands/` | `search` and `detail` implementations. |
| `tests/` | Contract tests (arg validation, error shape) and pure-function parsing tests. |

`core.ts` is duplicated rather than packaged so each skill stays a single
self-contained directory. Fix it here first, then `cp` to the other skills.

## Scripts

```bash
bun run typecheck   # tsc --noEmit
bun test            # 30 tests, all offline
```

Endpoint contract and parsing anchors: [`../url-reference.md`](../url-reference.md).
