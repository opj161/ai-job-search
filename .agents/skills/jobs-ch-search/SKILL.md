---
name: jobs-ch-search
version: 1.0.0
description: >
  Make sure to use this skill whenever the user wants to search for jobs in Switzerland,
  find Swiss job listings, look up a specific Swiss job posting, or asks anything about
  the Swiss job market — even if they don't mention jobs.ch explicitly. jobs.ch is
  Switzerland's largest general job board. Invoke this skill for questions about open
  positions, vacancies, or hiring in Zürich, Zug, Winterthur, Baden, Aarau, Basel, Bern
  or anywhere in Switzerland. Also trigger for phrases like "find me a job in Zürich",
  "are there any sustainability jobs in Switzerland", or "what's open in Zug".
  Trigger phrases include: jobs.ch, Stellenangebote, offene Stellen, Stelleninserat,
  Stellensuche, Jobsuche, Jobs in Zürich, Stelle finden, Arbeit finden, Vakanz,
  Stellenmarkt Schweiz, Jobbörse Schweiz, Nachhaltigkeit Job, Digitalisierung Stelle,
  Projektleiter Stelle, offene Stelle Zürich, swiss jobs, jobs in switzerland,
  jobs zurich, job search switzerland, work in switzerland, vacancies switzerland,
  sustainability jobs zurich, IT jobs switzerland, data jobs zurich, ESG jobs switzerland.
context: fork
enabled: true  # set to false to keep this portal installed but have /scrape skip it
allowed-tools: Bash(bun run .agents/skills/jobs-ch-search/cli/src/cli.ts *)
---

# jobs.ch Search Skill

Search live Swiss job listings from **jobs.ch**, Switzerland's largest general job
board. No authentication required. Covers every sector and all Swiss regions, in
German, French, and English.

## ⚠️ Personal use only

Search reads the public JSON API that backs the jobs.ch results page. **jobs.ch's
`robots.txt` disallows `/api/` for crawlers**, so treat this as a personal-use tool:
keep volume low, don't use it commercially or for bulk data collection, and run it on
your own responsibility. (Detail pages at `/xx/vacancies/detail/<uuid>/` are *not*
disallowed.)

## When to use this skill

- Search Swiss job openings by keyword, job title, skill, or company
- Filter to a commutable place (`--location "Zürich"`, `"Zug"`, `"Winterthur"`, `"Baden"`, `"Aarau"`)
- Restrict to recent postings (`--jobage 7`, `--jobage 14`)
- Pull the full description, workload, employment type, and apply link for one posting

## Commands

### Search job listings

```bash
bun run .agents/skills/jobs-ch-search/cli/src/cli.ts search [flags]
```

Key flags:
- `--query <text>` / `-q <text>` — keyword search (title, skill, company). Strongly recommended.
- `--location <text>` / `-l <text>` — place name, e.g. `"Zürich"`, `"Zug"`, `"Winterthur"`. Server-side filter.
- `--jobage <days>` — keep only postings at most N days old. **Client-side** — see Notes.
- `--page <n>` — 1-indexed page. 20 results per page (API maximum).
- `--limit <n>` / `-n <n>` — cap results emitted (client-side).
- `--sort <order>` — `date` (newest first, **default**) or `relevance`.
- `--format json|table|plain` — default `json`.

### Fetch full job detail

```bash
bun run .agents/skills/jobs-ch-search/cli/src/cli.ts detail <uuid|url> [--format json|plain]
```

`uuid` is the `id` from `search` results (e.g. `e6fc12a9-77b8-41e8-a5a3-ad7c5972f6e6`).
A full jobs.ch detail URL works too. Returns the **full description**, employment type,
workload, industry, and apply link.

---

## How to use effectively

**Always `search` first, then `detail` on the promising hits.** Search returns only a
~150-character teaser; the substance is on the detail page.

**Keep the default `--sort date`.** Because `--jobage` filters the page you already
fetched, date-sorting puts the fresh postings on page 1 where the filter can see them.

**Search in German first, then English.** The Swiss market posts in both, frequently
for the same role — `"Nachhaltigkeit"` and `"sustainability"` return different sets.

**Use `--location` rather than putting the city in `--query`.** It is a real
server-side filter and narrows results sharply (e.g. 532 → 208 hits for `python`).

---

## Usage examples

### Sustainability roles in Zürich, last two weeks

```bash
bun run .agents/skills/jobs-ch-search/cli/src/cli.ts search \
  -q "Nachhaltigkeit" -l "Zürich" --jobage 14 --format table
```

### Digital-transformation roles, newest first

```bash
bun run .agents/skills/jobs-ch-search/cli/src/cli.ts search \
  -q "Digitale Transformation" -l "Zürich" --sort date --format table
```

### ESG reporting in Zug, capped at 10

```bash
bun run .agents/skills/jobs-ch-search/cli/src/cli.ts search \
  -q "ESG Reporting" -l "Zug" --jobage 30 --limit 10 --format json
```

### AI engineering roles by relevance

```bash
bun run .agents/skills/jobs-ch-search/cli/src/cli.ts search \
  -q "AI Engineer" -l "Winterthur" --sort relevance --format table
```

### Page 2 of a broad search

```bash
bun run .agents/skills/jobs-ch-search/cli/src/cli.ts search \
  -q "Projektleiter" -l "Zürich" --page 2 --format table
```

### Full detail for one posting

```bash
bun run .agents/skills/jobs-ch-search/cli/src/cli.ts detail \
  e6fc12a9-77b8-41e8-a5a3-ad7c5972f6e6 --format plain
```

---

## Output formats

| Format | Best for |
|--------|----------|
| `json` | Default — programmatic use, passing IDs to `detail` |
| `table` | Quick human-readable scanning |
| `plain` | Reading one posting's full detail |

Errors go to **stderr** as `{ "error": "...", "code": "..." }` with exit code `1`.

Search JSON adds these beyond the standard contract fields: `age` (days since
publication), `workload` (e.g. `"80–100%"`), `description` (teaser). `detail` JSON adds
`employmentType`, `workHours`, `industry`, and `applyUrl`.

---

## Notes

- **`--jobage` is client-side.** jobs.ch has no server-side recency parameter — a
  `publication_date` param is accepted and silently ignored (verified: identical
  `total_hits` with and without). Each result carries `age` in days, which is what the
  filter uses. Postings with an unknown age are dropped rather than guessed at.
- **Page size is fixed at 20.** `rows=50` is rejected with HTTP 422.
- **`meta.jobageFilteredOut`** reports how many rows the age filter removed from the
  fetched page — if it is close to 20, request the next page.
- Result URLs are the German detail pages (`/de/stellenangebote/detail/…`) because that
  is the canonical link the API supplies; the `/en/` and `/fr/` variants serve the same posting.
- Company names arrive as full legal names, sometimes trilingual
  (e.g. `"Zürich Versicherungs-Gesellschaft AG / Zurich Insurance Company Ltd / …"`).
  That is the source data, not a parsing fault.
- `place` values are normalised: a leading postal code and any street suffix are stripped
  (`"1401 Yverdon-les-Bains"` → `"Yverdon-les-Bains"`, `"Bern, Engehaldenstrasse"` → `"Bern"`).
- Detail parsing uses the page's schema.org **JSON-LD `JobPosting`**, with the
  `data-cy="vacancy-description"` element as fallback — markedly more durable than
  scraping CSS classes.
