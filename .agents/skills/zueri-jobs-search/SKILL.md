---
name: zueri-jobs-search
version: 1.0.0
description: >
  Make sure to use this skill whenever the user wants to find jobs specifically in
  Zürich — the city, the canton, or the wider Zürich commuter belt — even if they don't
  mention zueri.jobs or Züri.Jobs explicitly. Every posting on this board is in or around
  Zürich, so it is the highest-signal source for anyone who cannot or will not relocate.
  Invoke it for questions about open positions in Zürich, jobs near Zürich, or working in
  Zürich. Trigger phrases include: zueri.jobs, Züri Jobs, zürijobs, Jobs in Zürich,
  Stellen in Zürich, Stellenangebote Zürich, offene Stellen Zürich, Arbeit in Zürich,
  Job Zürich, Stelleninserat Zürich, Jobbörse Zürich, Zürich Stellenmarkt,
  Nachhaltigkeit Zürich Job, Informatik Job Zürich, jobs in zurich, zurich jobs,
  work in zurich, vacancies zurich, IT jobs zurich, data jobs zurich,
  sustainability jobs zurich, jobs near zurich.
context: fork
enabled: true  # set to false to keep this portal installed but have /scrape skip it
allowed-tools: Bash(bun run .agents/skills/zueri-jobs-search/cli/src/cli.ts *)
---

# Züri.Jobs Search Skill

Search **zueri.jobs**, a Zürich-focused job board. Its value here is precision rather
than volume: every posting is in or around Zürich, so results are commutable by
construction — no location filtering or false positives from other regions.

`robots.txt` allows `/jobs` (only `/rss/` is disallowed) but sets **`Crawl-delay: 1`**,
which this CLI honours on every request.

## When to use this skill

- Find openings specifically in Zürich city, canton, or the surrounding area
- Scan a Zürich-only shortlist without wading through nationwide results
- Pull full job descriptions cheaply (they ship with the search results — see below)

## Commands

### Search job listings

```bash
bun run .agents/skills/zueri-jobs-search/cli/src/cli.ts search [flags]
```

Key flags:
- `--query <text>` / `-q <text>` — keywords (title, skill, company).
- `--location <text>` / `-l <text>` — narrow within the region, e.g. `"Zürich"`, `"Winterthur"`.
- `--jobage <days>` — keep only postings at most N days old. **Client-side** — see Notes.
- `--page <n>` — 1-indexed page. Up to 50 results per page.
- `--limit <n>` / `-n <n>` — cap results emitted (client-side).
- `--format json|table|plain` — default `json`.

### Fetch full job detail

```bash
bun run .agents/skills/zueri-jobs-search/cli/src/cli.ts detail <url|id-slug> [--format json|plain]
```

⚠️ **Needs the full `<id>-<slug>` path or the posting URL** — a bare numeric id returns
404 on this portal. Use the `url` field from search results.

---

## How to use effectively

**`search` alone is usually enough.** Unlike every other Swiss portal, zueri.jobs ships
the **complete description** with each search result (measured: 3800–4500 characters).
`detail` is only needed for the application deadline and a canonical apply link.

**Skip `--location` for broad sweeps.** The whole board is Zürich-area already; adding a
location filter narrows an already-small pool.

**Search German and English.** Zürich employers post in both.

---

## Usage examples

### Sustainability roles

```bash
bun run .agents/skills/zueri-jobs-search/cli/src/cli.ts search \
  -q "Nachhaltigkeit" --format table
```

### Data roles in Zürich, last 30 days

```bash
bun run .agents/skills/zueri-jobs-search/cli/src/cli.ts search \
  -q "data" -l "Zürich" --jobage 30 --format table
```

### Project-lead roles, full JSON with descriptions

```bash
bun run .agents/skills/zueri-jobs-search/cli/src/cli.ts search \
  -q "Projektleiter" --limit 15 --format json
```

### Browse everything, page 2

```bash
bun run .agents/skills/zueri-jobs-search/cli/src/cli.ts search --page 2 --format table
```

### Full detail for one posting

```bash
bun run .agents/skills/zueri-jobs-search/cli/src/cli.ts detail \
  "https://www.zueri.jobs/jobs/517677890-data-generalist-senior-data-scientist-engineer-w-m-80-100" \
  --format plain
```

---

## Output formats

| Format | Best for |
|--------|----------|
| `json` | Default — programmatic use, and the full descriptions live here |
| `table` | Quick human-readable scanning |
| `plain` | Reading one posting's full detail |

Errors go to **stderr** as `{ "error": "...", "code": "..." }` with exit code `1`.

Search JSON adds beyond the standard contract fields: `description` (**full text**),
`deadline`, `employmentType`, `category`, `remote`, `salary`. `detail` adds `applyUrl`.

---

## Notes

- **Parsing uses the page's `window.jobsList` hydration blob**, not the rendered cards.
  The blob carries the real `location`, `posted_at`, and full description; the visible
  card markup carries none of those, and its location line is a category tag
  (`"💼 Jobs in Zürich"`) rather than a place. See `url-reference.md`.
- **`--jobage` is client-side.** The portal exposes no recency parameter, so the filter
  applies to the page already fetched. Postings with an unparseable date are dropped
  rather than guessed at. `meta.jobageFilteredOut` reports how many were removed.
- **`meta.fetched`** is how many postings the page held before filtering — useful for
  telling "no matches" apart from "filtered them all out".
- **`deadline` is usually `null`.** The portal's `apply_by` field is an application-mode
  enum (`"by_link"`), not a date; only a genuine date is emitted.
- **Taxonomy labels are emoji-prefixed at source** (`"💻 Informatik"`,
  `"🕗 Teilzeit/Vollzeit"`). The CLI strips the emoji from `category` and `employmentType`.
- Result volume is modest — a keyword search often returns 10–20 postings, and an
  unfiltered browse about 50 per page. That is the board's real size, not a parsing fault.
- Detail pages carry a schema.org `JobPosting`; their own `jobsList` blob holds only
  *related* postings, so JSON-LD is the primary source there.
