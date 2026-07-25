#!/usr/bin/env bun
// Self-contained CLI for job-room.ch — the Swiss federal employment service
// (SECO / arbeit.swiss) public job-advertisement API. No CLI framework and no
// runtime dependencies.
//
// This is a public service API, not a scrape: robots.txt disallows the /job-search/
// browser UI but not the /jobadservice/api/ endpoints this CLI uses. Still, keep
// request volume modest.

import { intFlag, parseFlags, pickFormat, strFlag, writeError } from "./core.js"
import { runSearch, type SearchOpts } from "./commands/search.js"
import { runDetail, type DetailOpts } from "./commands/detail.js"

const HELP = `job-room-cli — search job-room.ch (Swiss federal employment service, arbeit.swiss)

USAGE
  bun run src/cli.ts search [flags]
  bun run src/cli.ts detail <uuid|url> [--format json|plain] [--lang de|fr|it|en]

SEARCH FLAGS
  --query, -q <text>      Keywords. Space-separated terms are sent as separate keywords.
  --canton, -c <codes>    Comma-separated canton codes, e.g. "ZH", "ZH,ZG,AG". Server-side.
  --jobage <days>         Only ads online within the last N days. Server-side.
  --page <n>              1-indexed page. Default 1. (API is 0-indexed; converted for you.)
  --size <n>              Results per page. Default 20.
  --limit, -n <n>         Cap results emitted (client-side).
  --sort <order>          date_desc (newest first, default) | date_asc.
  --permanent <bool>      true = permanent roles only, false = temporary only.
  --workload-min <pct>    Minimum workload percentage, e.g. 80.
  --workload-max <pct>    Maximum workload percentage, e.g. 100.
  --lang <iso>            Preferred description language: de | fr | it | en.
  --format <fmt>          json (default) | table | plain.

EXAMPLES
  bun run src/cli.ts search -q "Nachhaltigkeit" -c ZH --jobage 30 --format table
  bun run src/cli.ts search -q "Projektleiter Digitalisierung" -c "ZH,ZG,AG" --format table
  bun run src/cli.ts search -q Umwelt -c ZH --workload-min 80 --jobage 14 --limit 10
  bun run src/cli.ts search -q "Data Analyst" -c ZH --permanent true --format json
  bun run src/cli.ts detail 55f8e5ad-07b3-4085-83a4-f9cf68dc3bbf --format plain

NOTES
  Search returns FULL descriptions inline, so the detail command is only needed for
  contact details and application channels — not to read the posting.
  Canton codes are the standard two-letter abbreviations (ZH, ZG, AG, BE, ...).
`

const ALIASES: Record<string, string> = {
  q: "query",
  c: "canton",
  n: "limit",
}

function boolFlag(raw: string | boolean | string[] | undefined, name: string): boolean | null | undefined {
  if (raw === undefined) return undefined
  if (raw === true || raw === "true") return true
  if (raw === "false") return false
  writeError(`--${name} must be true or false, got "${String(raw)}"`, "BAD_ARG")
  return null
}

async function main(): Promise<number> {
  const argv = process.argv.slice(2)
  const flags = parseFlags(argv, ALIASES)
  const cmd = (flags._ as string[])[0]

  if (!cmd || flags.help || flags.h) {
    process.stdout.write(HELP)
    return cmd ? 0 : 1
  }

  if (cmd === "search") {
    const jobage = intFlag(flags, "jobage")
    if (jobage === null) return 1
    const page = intFlag(flags, "page", 1)
    if (page === null) return 1
    const size = intFlag(flags, "size", 20)
    if (size === null) return 1
    const limit = intFlag(flags, "limit")
    if (limit === null) return 1
    const workloadMin = intFlag(flags, "workload-min")
    if (workloadMin === null) return 1
    const workloadMax = intFlag(flags, "workload-max")
    if (workloadMax === null) return 1

    const permanent = boolFlag(flags["permanent"], "permanent")
    if (permanent === null) return 1

    const sortRaw = strFlag(flags, "sort") ?? "date_desc"
    if (sortRaw !== "date_desc" && sortRaw !== "date_asc") {
      writeError(
        `--sort must be "date_desc" or "date_asc", got "${sortRaw}"`,
        "BAD_ARG",
      )
      return 1
    }

    const cantonRaw = strFlag(flags, "canton")
    const cantons = cantonRaw
      ? cantonRaw
          .split(",")
          .map((c) => c.trim().toUpperCase())
          .filter(Boolean)
      : undefined
    if (cantons?.some((c) => !/^[A-Z]{2}$/.test(c))) {
      writeError(
        `--canton takes two-letter codes, e.g. "ZH" or "ZH,ZG,AG" (got "${cantonRaw}")`,
        "BAD_ARG",
      )
      return 1
    }

    const opts: SearchOpts = {
      query: strFlag(flags, "query"),
      cantons,
      jobage,
      page: Math.max(1, page ?? 1),
      size: Math.max(1, size ?? 20),
      sort: sortRaw,
      permanent,
      workloadMin,
      workloadMax,
      lang: strFlag(flags, "lang"),
      limit,
      format: pickFormat(strFlag(flags, "format")),
    }
    return runSearch(opts)
  }

  if (cmd === "detail") {
    const id = (flags._ as string[])[1]
    if (!id) {
      writeError("detail requires a <uuid|url>", "NO_ID")
      return 1
    }
    const opts: DetailOpts = {
      id,
      lang: strFlag(flags, "lang"),
      format: strFlag(flags, "format") === "plain" ? "plain" : "json",
    }
    return runDetail(opts)
  }

  writeError(`Unknown command "${cmd}"`, "BAD_CMD")
  return 1
}

main()
  .then((code) => process.exit(code))
  .catch((e) => {
    writeError(e instanceof Error ? e.message : String(e), "INTERNAL_ERROR")
    process.exit(1)
  })
