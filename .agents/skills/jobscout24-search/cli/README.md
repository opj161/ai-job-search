# jobscout24-cli

Zero-dependency Bun CLI for [JobScout24.ch](https://www.jobscout24.ch), part of the
JobCloud group and the second-largest Swiss general job board.

## Install

```bash
bun install   # dev types only — `dependencies` is empty
```

## Usage

```bash
bun run src/cli.ts search -q "Nachhaltigkeit" --jobage 14 --format table
bun run src/cli.ts search -q "Digitale Transformation" --limit 10 --enrich
bun run src/cli.ts detail 2cf7df9e-a8cf-48eb-8a03-82a2f5b1f9cf --format plain
bun run src/cli.ts --help
```

## Two things worth knowing

**Keywords go in the URL path, not `?q=`.** The `?q=` parameter is silently ignored and
returns a generic listing — measured relevance was 1/26 via `?q=`, 26/26 via the path
form. Pagination likewise uses `p`, not `page`. Details in
[`../url-reference.md`](../url-reference.md).

**`--enrich` is opt-in.** A plain search is one request and already carries title,
company, location and a relative age. Only the exact date and full description need a
per-result detail fetch, so enriching is explicit and rate-limited — always pair it with
`--limit`.

## Layout

| File | Role |
|---|---|
| `src/core.ts` | **Shared portal-skill core — byte-identical across every `*-search` skill.** |
| `src/helpers.ts` | JobScout24-specific: path slugs, card chunking, relative-age parsing, JSON-LD detail. |
| `src/cli.ts` | Flags, help text, command dispatch. |
| `src/commands/` | `search` and `detail`. |
| `tests/` | Contract tests and pure-function parsing tests (incl. the nested-`<li>` regression). |

## Scripts

```bash
bun run typecheck   # tsc --noEmit
bun test            # 33 tests, all offline
```
