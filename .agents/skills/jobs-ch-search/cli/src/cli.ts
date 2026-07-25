#!/usr/bin/env bun
// Self-contained CLI for searching jobs.ch — Switzerland's largest job board.
// No CLI framework and no runtime dependencies, so it runs anywhere `bun` is
// available with nothing beyond the repo clone.
//
// Personal use only. Search reads the public JSON API that backs jobs.ch's own
// results page; jobs.ch robots.txt disallows /api/ for crawlers. Keep volume
// low, do not use it commercially or for bulk data collection, and run it on
// your own responsibility. See ../../SKILL.md.

import { intFlag, parseFlags, pickFormat, strFlag, writeError } from "./core.js"
import { runSearch, type SearchOpts } from "./commands/search.js"
import { runDetail, type DetailOpts } from "./commands/detail.js"

const HELP = `jobs-ch-cli — search jobs on jobs.ch (Switzerland)

USAGE
  bun run src/cli.ts search [flags]
  bun run src/cli.ts detail <uuid|url> [--format json|plain]

SEARCH FLAGS
  --query, -q <text>      Keywords (job title, skill, company). Strongly recommended.
  --location, -l <text>   Place to search, e.g. "Zürich", "Zug", "Winterthur", "Baden".
  --jobage <days>         Keep only postings at most N days old (client-side; see NOTES).
  --page <n>              1-indexed page. 20 results/page (API maximum). Default 1.
  --limit, -n <n>         Cap results emitted (client-side).
  --sort <order>          date (newest first, default) | relevance.
  --format <fmt>          json (default) | table | plain.

EXAMPLES
  bun run src/cli.ts search -q "Nachhaltigkeit" -l "Zürich" --jobage 14 --format table
  bun run src/cli.ts search -q "Digitale Transformation" -l "Zürich" --format table
  bun run src/cli.ts search -q "ESG Reporting" -l "Zug" --jobage 30 --limit 10
  bun run src/cli.ts search -q "AI Engineer" -l "Winterthur" --sort relevance
  bun run src/cli.ts detail e6fc12a9-77b8-41e8-a5a3-ad7c5972f6e6 --format plain

NOTES
  jobs.ch has no server-side date filter, so --jobage is applied to the page you
  fetched. Combine it with the default --sort date; with --sort relevance a page
  may contain few recent postings. Search returns a ~150-char teaser only — use
  the detail command for the full description.

Personal use only — jobs.ch robots.txt disallows /api/. Keep volume low.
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

    const sortRaw = strFlag(flags, "sort") ?? "date"
    if (sortRaw !== "date" && sortRaw !== "relevance") {
      writeError(`--sort must be "date" or "relevance", got "${sortRaw}"`, "BAD_ARG")
      return 1
    }

    const opts: SearchOpts = {
      query: strFlag(flags, "query"),
      location: strFlag(flags, "location"),
      jobage,
      page: Math.max(1, page ?? 1),
      // The API's relevance ordering is its default; "date" is the explicit opt-in.
      sort: sortRaw === "relevance" ? "relevance" : "date",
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
