---
name: jobscout24-search
version: 1.0.0
description: >
  Make sure to use this skill whenever the user wants to search for jobs in Switzerland
  or find Swiss job listings — even if they don't mention JobScout24 explicitly.
  JobScout24 is part of the JobCloud group and the second-largest Swiss general job
  board, so it is a good breadth complement to jobs.ch. Invoke it for questions about
  open positions, vacancies, or hiring anywhere in Switzerland, in any sector.
  Trigger phrases include: jobscout24, job scout, Stellenangebote, offene Stellen,
  Stellensuche Schweiz, Jobsuche Schweiz, Stelleninserat, Jobbörse Schweiz,
  Stellenmarkt Schweiz, Arbeit finden Schweiz, Vakanzen, Nachhaltigkeit Stelle,
  Digitalisierung Stelle, Projektleiter Stelle, swiss jobs, jobs in switzerland,
  job search switzerland, vacancies switzerland, work in switzerland,
  IT jobs switzerland, sustainability jobs switzerland, ESG jobs switzerland.
context: fork
enabled: true  # set to false to keep this portal installed but have /scrape skip it
allowed-tools: Bash(bun run .agents/skills/jobscout24-search/cli/src/cli.ts *)
---

# JobScout24 Search Skill

Search **JobScout24.ch**, part of the JobCloud group and the second-largest Swiss
general job board. Useful mainly as a **breadth complement to `jobs-ch-search`** —
it surfaces postings the other boards miss.

`robots.txt` allows `/en/jobs/` and `/en/job/` (only account, apply, and internal paths
are disallowed).

## When to use this skill

- Broaden a Swiss job search beyond jobs.ch and job-room.ch
- Search by keyword across all sectors and regions
- Pull the full description and exact posting date for a specific listing

## Commands

### Search job listings

```bash
bun run .agents/skills/jobscout24-search/cli/src/cli.ts search [flags]
```

Key flags:
- `--query <text>` / `-q <text>` — keywords. **Effectively required** — see Notes.
- `--jobage <days>` — keep only postings at most N days old. Approximate, and **free** (no extra requests).
- `--page <n>` — 1-indexed page. 20 organic results per page.
- `--limit <n>` / `-n <n>` — cap results emitted. Applied **before** `--enrich`.
- `--enrich` — fetch each result's detail page for the **exact** date and **full description**. One request per result.
- `--format json|table|plain` — default `json`.

### Fetch full job detail

```bash
bun run .agents/skills/jobscout24-search/cli/src/cli.ts detail <uuid|url> [--format json|plain]
```

Parses the posting page's schema.org `JobPosting`. Returns the full description,
exact `datePosted`, employment type, industry, and salary where published.

---

## How to use effectively

**Always pass `--query`.** Without it the portal returns a generic unfiltered listing.

**A plain search is one request.** Cards carry title, company, location and a relative
age, so `--jobage` costs nothing. Use it freely.

**Pair `--enrich` with `--limit`.** Enriching issues one request per result at ~0.7 s
apart. `--limit 10 --enrich` is about 7 seconds; enriching a whole page is not worth it.

**Filter location downstream.** There is no working location parameter (see Notes) —
use the `location` field in the results, or add a place name to `--query`.

---

## Usage examples

### Sustainability roles, last two weeks

```bash
bun run .agents/skills/jobscout24-search/cli/src/cli.ts search \
  -q "Nachhaltigkeit" --jobage 14 --format table
```

### Digital-transformation roles with full descriptions

```bash
bun run .agents/skills/jobscout24-search/cli/src/cli.ts search \
  -q "Digitale Transformation" --limit 10 --enrich --format json
```

### ESG reporting, page 2

```bash
bun run .agents/skills/jobscout24-search/cli/src/cli.ts search \
  -q "ESG Reporting" --page 2 --format table
```

### Keyword plus place in the query

```bash
bun run .agents/skills/jobscout24-search/cli/src/cli.ts search \
  -q "Projektleiter Zürich" --jobage 30 --format table
```

### Full detail for one posting

```bash
bun run .agents/skills/jobscout24-search/cli/src/cli.ts detail \
  2cf7df9e-a8cf-48eb-8a03-82a2f5b1f9cf --format plain
```

---

## Output formats

| Format | Best for |
|--------|----------|
| `json` | Default — programmatic use, passing IDs to `detail` |
| `table` | Quick human-readable scanning |
| `plain` | Reading one posting's full detail |

Errors go to **stderr** as `{ "error": "...", "code": "..." }` with exit code `1`.

Search JSON adds beyond the standard contract fields: `ageDays`, `ageLabel`, `sponsored`,
`description` (only populated with `--enrich`). `detail` adds `employmentType`,
`industry`, `salary`.

---

## Notes

- **⚠️ Keywords go in the URL *path*, not `?q=`.** The `?q=` parameter is **silently
  ignored**: "Nachhaltigkeit", "Python", "Koch" and an empty query all return the same
  generic listing. Measured against the `?q=` form, only **1 of 26** results actually
  matched the query; via the path form it is **26 of 26**. The CLI slugifies `--query`
  into the path for you. This trap is why a `?q=`-based scraper looks healthy while
  returning results unrelated to the search.
- **⚠️ Pagination uses `p`, not `page`.** `page` is ignored and re-serves page 1, which
  makes consecutive "pages" overlap heavily.
- **No location filter exists via URL.** JobScout24 applies location through a
  POST/session form (`SearchWhere`, `SearchWhereRegions`, and numeric `Region` codes);
  every URL-based variant tested — `where`, `l`, `region`, `ort`, `location`, and
  `Region=<n>` — is ignored. Filter on the `location` field downstream instead.
- **`sponsored: true` marks paid top/bottom listings.** The portal injects these
  regardless of the query, and they are the results most likely to be off-topic or
  outside the commute radius. Duplicate ads rendered as both top- and bottom-listing are
  deduplicated within a page.
- **Search dates are approximate.** Cards show a relative label (`New`, `2 d`, `1 w`,
  `1+m`) which is converted to days: `New`/hours → 0, `d` → days, `w` → ×7, `m` → ×30.
  Use `--enrich` or `detail` for the exact `datePosted`. Unrecognised labels yield
  `date: null` rather than a guess, and `--jobage` drops those rows.
- **`meta.fetched`** is the number of cards on the page before filtering;
  `meta.totalPages` comes from the portal's "Page 1 / N" counter.
