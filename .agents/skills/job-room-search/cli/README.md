# job-room-cli

Zero-dependency Bun CLI for [job-room.ch](https://www.job-room.ch), the public
job-advertisement API of the Swiss federal employment service (SECO / arbeit.swiss).

This is a public service API, not a scrape — `robots.txt` disallows the `/job-search/`
browser UI but not the `/jobadservice/api/` endpoints used here. Keep volume modest anyway.

## Install

```bash
bun install   # dev types only — `dependencies` is empty
```

## Usage

```bash
bun run src/cli.ts search -q "Nachhaltigkeit" -c ZH --jobage 30 --format table
bun run src/cli.ts search -q "Projektleiter" -c "ZH,ZG,AG" --workload-min 80
bun run src/cli.ts detail 55f8e5ad-07b3-4085-83a4-f9cf68dc3bbf --format plain
bun run src/cli.ts --help
```

## What makes this portal different

Server-side **canton** and **recency** filters, plus workload, contract type, deadline,
named contact, and application channel — none of which the scraped Swiss boards expose.

## Layout

| File | Role |
|---|---|
| `src/core.ts` | **Shared portal-skill core — byte-identical across every `*-search` skill.** |
| `src/helpers.ts` | job-room-specific: filter-document builder, field mapping, title/Markdown cleanup. |
| `src/cli.ts` | Flags, help text, command dispatch. |
| `src/commands/` | `search` and `detail`. |
| `tests/` | Contract tests and pure-function parsing tests. |

## Scripts

```bash
bun run typecheck   # tsc --noEmit
bun test            # 36 tests, all offline
```

Endpoint contract and field paths: [`../url-reference.md`](../url-reference.md).
