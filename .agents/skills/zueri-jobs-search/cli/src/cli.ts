#!/usr/bin/env bun
// Self-contained CLI for zueri.jobs — a Zürich-focused job board. No CLI
// framework and no runtime dependencies.
//
// robots.txt allows /jobs (only /rss/ is disallowed) but sets Crawl-delay: 1,
// which this CLI honours on every request.

import { intFlag, parseFlags, pickFormat, strFlag, writeError } from "./core.js"
import { runSearch, type SearchOpts } from "./commands/search.js"
import { runDetail, type DetailOpts } from "./commands/detail.js"

const HELP = `zueri-jobs-cli — search zueri.jobs (Zürich-focused job board)

USAGE
  bun run src/cli.ts search [flags]
  bun run src/cli.ts detail <url|id-slug> [--format json|plain]

SEARCH FLAGS
  --query, -q <text>      Keywords (job title, skill, company).
  --location, -l <text>   Place filter, e.g. "Zürich", "Winterthur".
  --jobage <days>         Keep only postings at most N days old (client-side).
  --page <n>              1-indexed page. Up to 50 results/page. Default 1.
  --limit, -n <n>         Cap results emitted (client-side).
  --format <fmt>          json (default) | table | plain.

EXAMPLES
  bun run src/cli.ts search -q "Nachhaltigkeit" --format table
  bun run src/cli.ts search -q "data" -l "Zürich" --jobage 30 --format table
  bun run src/cli.ts search -q "Projektleiter" --limit 15 --format json
  bun run src/cli.ts search --page 2 --format table
  bun run src/cli.ts detail 517677890-data-generalist-senior-data-scientist-engineer-w-m-80-100

NOTES
  Every posting is in or around Zürich, so almost all hits are commutable.
  Search already returns FULL descriptions — detail is rarely needed.
  detail needs the full "<id>-<slug>" path or the posting URL; a bare numeric id
  returns 404 on this portal. Use the "url" field from search results.
`

const ALIASES: Record<string, string> = { q: "query", l: "location", n: "limit" }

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
    const limit = intFlag(flags, "limit")
    if (limit === null) return 1

    const opts: SearchOpts = {
      query: strFlag(flags, "query"),
      location: strFlag(flags, "location"),
      jobage,
      page: Math.max(1, page ?? 1),
      limit,
      format: pickFormat(strFlag(flags, "format")),
    }
    return runSearch(opts)
  }

  if (cmd === "detail") {
    const id = (flags._ as string[])[1]
    if (!id) {
      writeError("detail requires a <url|id-slug>", "NO_ID")
      return 1
    }
    const opts: DetailOpts = {
      id,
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
