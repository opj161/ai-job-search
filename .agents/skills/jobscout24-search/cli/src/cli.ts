#!/usr/bin/env bun
// Self-contained CLI for JobScout24.ch — part of the JobCloud group and the
// second-largest Swiss general job board. No CLI framework, no runtime deps.
//
// robots.txt allows /en/jobs/ and /en/job/ (only account, apply, and internal
// paths are disallowed).

import { intFlag, parseFlags, pickFormat, strFlag, writeError } from "./core.js"
import { runSearch, type SearchOpts } from "./commands/search.js"
import { runDetail, type DetailOpts } from "./commands/detail.js"

const HELP = `jobscout24-cli — search JobScout24.ch (Switzerland)

USAGE
  bun run src/cli.ts search [flags]
  bun run src/cli.ts detail <uuid|url> [--format json|plain]

SEARCH FLAGS
  --query, -q <text>      Keywords (job title, skill). Goes in the URL path. Required
                          for relevant results — see NOTES.
  --jobage <days>         Keep only postings at most N days old (approximate; free).
  --page <n>              1-indexed page. Up to 26 results/page. Default 1.
  --limit, -n <n>         Cap results emitted (client-side). Applied before --enrich.
  --enrich                Fetch each result's detail page for the EXACT date and the
                          full description. Costs one request per result — see NOTES.
  --format <fmt>          json (default) | table | plain.

EXAMPLES
  bun run src/cli.ts search -q "Nachhaltigkeit" --jobage 14 --format table
  bun run src/cli.ts search -q "Digitale Transformation" --limit 10 --enrich
  bun run src/cli.ts search -q "ESG Reporting" --page 2 --format table
  bun run src/cli.ts detail 2cf7df9e-a8cf-48eb-8a03-82a2f5b1f9cf --format plain

NOTES
  A plain search is ONE request: cards carry title, company, location and a relative
  age ("New", "2 d", "1 w"), so --jobage filters for free. Dates from search are
  APPROXIMATE (derived from that label); --enrich or the detail command give the exact
  datePosted plus the full description. Always pair --enrich with --limit.

  There is NO location filter: JobScout24 applies location via a POST/session form,
  and every URL-based variant is ignored. Filter by the "location" field downstream,
  or add a place to --query. Results carry sponsored=true for paid top/bottom
  listings, which the portal injects regardless of the query.
`

const ALIASES: Record<string, string> = { q: "query", n: "limit" }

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
      jobage,
      page: Math.max(1, page ?? 1),
      limit,
      enrich: flags.enrich === true || flags.enrich === "true",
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
