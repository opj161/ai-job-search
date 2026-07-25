---
name: job-room-search
version: 1.0.0
description: >
  Make sure to use this skill whenever the user wants to search Swiss job listings from
  the official federal employment service (job-room.ch / arbeit.swiss / RAV / SECO),
  especially for public-sector, cantonal, municipal, or NGO roles — even if they don't
  mention job-room explicitly. This is the statutory publication channel for Swiss
  vacancies and the best source for canton-filtered searches (Zürich, Zug, Aargau).
  Invoke it for questions about open positions anywhere in Switzerland, jobs in a
  specific canton, public-service vacancies, or roles subject to the Stellenmeldepflicht.
  Trigger phrases include: job-room, jobroom, arbeit.swiss, RAV Stellen, offene Stellen,
  Stellenangebote Schweiz, Stellenmeldepflicht, öffentliche Verwaltung Stelle,
  Kanton Zürich Stelle, Stadt Zürich Job, Bundesstelle, Verwaltungsstelle, Stellenmarkt,
  Jobsuche Kanton, Stelleninserat Schweiz, swiss public sector jobs, government jobs
  switzerland, canton jobs, jobs by canton, official swiss job portal, public
  administration jobs switzerland, NGO jobs switzerland.
context: fork
enabled: true  # set to false to keep this portal installed but have /scrape skip it
allowed-tools: Bash(bun run .agents/skills/job-room-search/cli/src/cli.ts *)
---

# job-room.ch Search Skill

Search **job-room.ch** — the public job-advertisement service of the Swiss federal
employment administration (SECO / arbeit.swiss). This is the statutory publication
channel for Swiss vacancies, including all roles subject to the *Stellenmeldepflicht*,
which makes it the strongest single source for **public-sector, cantonal, municipal,
and NGO** openings.

This is a **public service JSON API, not a scrape**: `robots.txt` disallows the
`/job-search/` browser UI but not the `/jobadservice/api/` endpoints used here.
Keep request volume modest all the same.

## Why this portal earns its place

Compared with every scraped Swiss board, it uniquely provides:

- **Server-side canton filtering** (`--canton ZH,ZG,AG`) — exact commute-radius scoping
  instead of unreliable free-text city matching
- **Server-side recency filtering** (`--jobage`) — a real parameter, not a client-side pass
- **Workload, contract type, and application deadline** on every result
- **Named contact person and application channel** (email / form / phone) via `detail` —
  no other portal exposes these, and they feed the outreach step directly

## When to use this skill

- Search Swiss job openings by keyword with precise canton scoping
- Find public-sector, cantonal, municipal, or NGO vacancies
- Filter by workload percentage (e.g. 80–100%) or permanent vs temporary
- Get the full description plus contact and application details for one posting

## Commands

### Search job listings

```bash
bun run .agents/skills/job-room-search/cli/src/cli.ts search [flags]
```

Key flags:
- `--query <text>` / `-q <text>` — keywords. Space-separated terms are sent as separate keywords.
- `--canton <codes>` / `-c <codes>` — comma-separated two-letter canton codes, e.g. `ZH` or `ZH,ZG,AG`. **Server-side.**
- `--jobage <days>` — only ads online within the last N days. **Server-side.**
- `--page <n>` — 1-indexed page (the API is 0-indexed; converted for you). Default 1.
- `--size <n>` — results per page. Default 20.
- `--limit <n>` / `-n <n>` — cap results emitted (client-side).
- `--sort <order>` — `date_desc` (newest first, **default**) or `date_asc`. No relevance sort exists.
- `--permanent <bool>` — `true` for permanent roles only, `false` for temporary only.
- `--workload-min <pct>` / `--workload-max <pct>` — workload percentage bounds.
- `--lang <iso>` — preferred description language: `de` | `fr` | `it` | `en`.
- `--format json|table|plain` — default `json`.

### Fetch full job detail

```bash
bun run .agents/skills/job-room-search/cli/src/cli.ts detail <uuid|url> [--format json|plain] [--lang de]
```

A plain JSON GET by id — no HTML parsing. Returns the **full description**, contact
person, application channel, deadline, workload, and the original posting URL.

---

## How to use effectively

**Always pass `--canton`.** It is the single most valuable filter here: `ZH,ZG,AG`
covers the commutable belt precisely, which no keyword trick can do reliably.

**Search in German first.** Most ads on this portal are German-language; French and
Italian ads exist for the respective regions.

**`search` → `detail` on the promising hits.** Search returns a ~300-character teaser;
`detail` returns the full text (measured: 316 vs 3475 characters on the same ad).

**Use `detail` before applying** — it carries the named contact and the application
channel, which is exactly what a targeted approach needs.

---

## Usage examples

### Sustainability roles in canton Zürich, last 30 days

```bash
bun run .agents/skills/job-room-search/cli/src/cli.ts search \
  -q "Nachhaltigkeit" -c ZH --jobage 30 --format table
```

### Project-lead roles across the commutable cantons

```bash
bun run .agents/skills/job-room-search/cli/src/cli.ts search \
  -q "Projektleiter Digitalisierung" -c "ZH,ZG,AG" --jobage 14 --format table
```

### Environmental roles at 80%+ workload

```bash
bun run .agents/skills/job-room-search/cli/src/cli.ts search \
  -q "Umwelt" -c ZH --workload-min 80 --jobage 14 --limit 10 --format table
```

### Permanent data roles only

```bash
bun run .agents/skills/job-room-search/cli/src/cli.ts search \
  -q "Data Analyst" -c ZH --permanent true --format json
```

### Full detail incl. contact and application channel

```bash
bun run .agents/skills/job-room-search/cli/src/cli.ts detail \
  55f8e5ad-07b3-4085-83a4-f9cf68dc3bbf --format plain
```

---

## Output formats

| Format | Best for |
|--------|----------|
| `json` | Default — programmatic use, passing IDs to `detail` |
| `table` | Quick human-readable scanning |
| `plain` | Reading one posting's full detail |

Errors go to **stderr** as `{ "error": "...", "code": "..." }` with exit code `1`.

Search JSON adds beyond the standard contract fields: `canton`, `deadline`, `workload`,
`permanent`, `description` (teaser), `externalUrl`. `detail` JSON adds `contactName`,
`contactEmail`, `contactPhone`, `applyEmail`, `applyUrl`, `applyPhone`.

---

## Notes

- **`location` is rendered `"City (CANTON)"`** (e.g. `"Zürich (ZH)"`); the bare code is
  also available as `canton`.
- **Titles are cleaned of `<em>` markup.** The API wraps matched keywords in highlight
  tags (`"<em>Projektleiter</em> Marketing"`); these are stripped.
- **Descriptions are Markdown with backslash-escaped punctuation** (`Pfenninger \& Partner`).
  The CLI unescapes them, so the text is clean prose.
- **`--sort` has no relevance option.** `date_desc` and `date_asc` are the only values the
  API accepts; anything else returns HTTP 400.
- **`meta.totalCount`** comes from the API's `x-total-count` header and reflects the full
  match count, not just the current page.
- **Many ads are syndicated** and carry an `externalUrl` pointing at the original posting
  (frequently jobs.ch). Expect overlap with `jobs-ch-search`; `/scrape`'s dedup handles it.
- The top-level `publicationStartDate` field is always `null` in practice — the real date
  is `publication.startDate`, with `createdTime` as a fallback.
