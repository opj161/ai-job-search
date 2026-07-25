# Implementation Plan: Swiss Job-Portal Search Skills

**Date:** 2026-07-26
**Goal:** Give `/scrape` real Swiss-market coverage by adding portal-search skills under `.agents/skills/`, using `~/projects/swiss-job-hunter` as the reverse-engineering source.
**Status:** ✅ **Implemented.** Phases 1–4 complete; four skills built, tested, and wired into `/scrape`.
See §0 for what shipped and which planning assumptions were corrected during the build.
**Evidence base:** endpoints probed directly (§5) *and* `swiss-job-hunter` executed end-to-end in its own
Docker container (§4A). All numbers below are measured, not estimated.

---

## 0. Implementation status

### What shipped

| Skill | Portal | Tests | Live result |
|---|---|---|---|
| `jobs-ch-search` | jobs.ch | 30 ✅ | 20/page, every field populated, `detail` = 4583 chars |
| `job-room-search` | job-room.ch | 36 ✅ | canton-filtered, workload + deadline + contact |
| `zueri-jobs-search` | zueri.jobs | 38 ✅ | **full descriptions in search**, real dates & locations |
| `jobscout24-search` | jobscout24.ch | 33 ✅ | relevance **26/26** vs upstream's **1/26** |

**137 tests, 0 failures; `tsc --noEmit` clean on all four; `dependencies: {}` on all four.**
`src/core.ts` is byte-identical across all four (verified by `md5sum`), as §7 intended.

Also done: `search-queries.md` rewritten with a per-portal capability/caveat table and CLI
invocations per query category; Danish demos left at `enabled: false`; `michaelpage` (Phase 5)
deliberately **not** built — §4A.2 showed it yields a constant company, no dates, no descriptions.

### Planning assumptions corrected during the build

Three claims in this plan were wrong and are corrected in place below. Recording them because
each was the kind of error that survives if you never run the thing.

1. **zueri.jobs was NOT under-extracting.** §4A.2 reported "12 of 82 (15%)". Wrong: the page holds
   **11 real job cards**; the other ~71 `/jobs/…` hrefs are category/filter links. The Python's yield
   was essentially complete. Its *real* defects were the ones that matter anyway — category tag in
   `location`, no dates, no descriptions — all fixed by the JS-blob route. (§5.4)
2. **job-room.ch does NOT return full descriptions inline.** §1 and §5.2 claimed "no N+1 problem".
   Measured on one ad: search **316 chars**, detail **3475 chars**. Search is a teaser like everywhere
   else. The portal is still the strongest of the four — server-side canton *and* recency filters,
   contact details — but `detail` is required for full text. (§5.2)
3. **jobs.ch `query` is genuinely full-text**, not broken. A title-only relevance check scored it
   1/20, which looked like the jobscout24 failure mode. It is not: `total_hits` varies per query
   (2263 / 531 / 958) and a nonsense query returns 0. The low score was a measurement artifact of
   150-char previews.

### New findings the plan did not anticipate

- **jobscout24's `?q=` is silently ignored** — the single most consequential discovery of the build.
  Keywords must go in the URL *path*. Upstream uses `?q=`, so its jobscout24 results are a generic
  unfiltered listing: **1 of 26** matched the query, versus **26 of 26** via the path form.
  Its pagination param is `p`, not `page`, which is what caused the page-overlap noted in §5.3.
- **The jobscout24 N+1 problem is avoidable entirely.** Cards carry a relative age (`New`, `2 d`,
  `1 w`), so `--jobage` filters with zero extra requests. Full descriptions moved behind an opt-in
  `--enrich`. Net: **3.4 s for 3 enriched results** vs upstream's **84 s for 5**.
- **jobs.ch detail pages ship a schema.org `JobPosting`** — used as the primary parser, with the
  `data-cy="vacancy-description"` selector kept only as fallback. More durable than the planned approach.
- **jobs.ch `regions[]` has no `name` key** (only numeric ids), so upstream's `regions[0].name`
  always yields `""`. `place` is the only location source.
- **job-room descriptions are Markdown with backslash-escaped punctuation** (`Pfenninger \& Partner`)
  and titles carry `<em>` highlight markup — both cleaned.
- **zueri.jobs `apply_by` is an enum** (`"by_link"`), not a date; emitting it as a deadline puts junk
  in the deadline column.

---

## 1. Bottom line up front

**Port the knowledge, not the code.**

`swiss-job-hunter` is a Python application (httpx + tenacity + BeautifulSoup + Playwright, async
generators feeding a SQLAlchemy pipeline). `ai-job-search` portal skills are self-contained Bun/TypeScript
CLIs with **zero runtime dependencies** and a fixed stdout/stderr contract. There is no shared runtime,
no shared data model, and no shared dependency set. Mechanically translating the Python buys nothing.

What is genuinely valuable in `swiss-job-hunter` is the **reverse-engineered endpoint knowledge**:
which Swiss boards have a usable public JSON API, what the parameters are, and where each field lives in
the response. That knowledge collapses the expensive discovery step (`/add-portal` Step 2) from hours of
probing to minutes of confirmation.

**However, a naive port would ship partly-broken skills.** I probed every endpoint live on 2026-07-26.
Findings that contradict the Python source:

| Finding | Consequence |
|---|---|
| `indeed.ch` RSS returns **HTTP 404** — the feed is gone | Do not port `indeed_ch.py` at all |
| `swissdevjobs.ch` API returns *"ENDPOINT Deprecated"* | Playwright-only ⇒ violates the zero-dep contract; drop |
| `zueri.jobs` JSON-LD contains only `@type: WebPage`, **no `JobPosting`** | `_parse_json_ld()` is dead code; the HTML path is the only one that works |
| `jobs.ch` rejects `rows=50` with **HTTP 422**; max page size is 20 | The Python's `num_pages=20` param is a misnomer that only works by accident |
| `jobs.ch` returns `_links.detail_de/fr/en` with canonical URLs | Replaces the fragile `_UUID_RE` slug-scraping hack |
| `job-search-api.jobup.ch/robots.txt` is `Disallow: /` | jobup.ch is off the table on top of being geographically wrong |

And the single biggest opportunity is **absent from `swiss-job-hunter` entirely**:

> **`job-room.ch`** — the federal employment service (SECO / arbeit.swiss) public job-ad API.
> Verified working, with **server-side canton filtering** and an `onlineSince` recency filter — neither
> of which any scraped board offers — plus workload, deadline, and named contact details. The single
> best channel for the public-sector and NGO target segment in `CLAUDE.md`. It is not scraped; it is a
> public service API. *(Corrected during implementation: search returns a ~300-char teaser, not the
> full description — `detail` is still needed. See §0.)*

---

## 2. How the target architecture works

### 2.1 Two skill layers

```
.claude/skills/job-scraper/SKILL.md   ← orchestrator (/scrape)
.agents/skills/<portal>-search/       ← portal CLIs (the plug-ins)
```

`/scrape` (`.claude/skills/job-scraper/SKILL.md`) does **not** hardcode any portal. Step 1b reads every
`.agents/skills/*/SKILL.md`, honours each one's `enabled:` frontmatter toggle, translates the queries in
`search-queries.md` into that portal's documented flags, and pools the results. Adding a portal directory
is therefore the *entire* integration — no orchestrator edits are needed.

Downstream, `/scrape` handles dedup (`job_scraper/seen_jobs.json`), mass-posting detection, quick fit
assessment, referral-link generation, and a portal health check (Step 4.75) that catches silently-rotted
parsers. All of that comes for free once a portal honours the contract.

### 2.2 The portal-skill contract

Defined normatively in `.claude/commands/add-portal.md`. Every skill MUST provide:

- **Commands:** `search` and `detail <id|url>`
- **Search flags:** `--query`/`-q`, `--jobage <days>`, `--page <n>` (1-indexed), `--limit <n>`,
  `--format json|table|plain` (default `json`), plus `--location`/`-l` where the portal supports it
- **stdout JSON:** `{ "meta": { … }, "results": [ … ] }`; each result carries at least
  `id`, `title`, `company`, `location`, `date`, `url` — missing values are `null`, **never omitted**
- **stderr errors:** `{ "error": "…", "code": "…" }`, exit code `1`. Never errors on stdout
- **Fetching:** browser UA, exponential backoff + jitter on 429/5xx (~6 retries), `null`/`""` on 404
- **Parsing:** per-result chunking, so one malformed card cannot kill the batch
- **Dependencies:** **zero runtime deps** — `bun install` pulls dev types only

### 2.3 Two reference implementations in-repo

| Reference | Style | Runtime deps | Use it when |
|---|---|---|---|
| `linkedin-search` | Hand-rolled arg parsing, 152-line `cli.ts` | **none** | ✅ Canonical. `add-portal.md` Step 3 names it explicitly |
| `jobindex-search` | `@bunli/core` + `zod` + `node-html-parser`, `commands/` subdir | 3 packages | Nicer ergonomics, but breaks the zero-dep rule |

**Decision: follow `linkedin-search`.** The zero-dep rule matters here because these skills must run on a
fresh clone with nothing but `bun` (verified present: `bun 1.3.14`).

**Accepted trade-off:** each skill carries its own copy of `writeError` / `fetch`-with-backoff /
`decodeHtmlEntities`. That duplication is *intentional* in this architecture — self-contained skills are
portable and independently disable-able. To keep it manageable, copy the shared block **verbatim** from
`linkedin-search/cli/src/helpers.ts` so a future fix propagates as a clean diff across skills. Do **not**
introduce a shared package; it would break the "copy one directory" portability the design depends on.

---

## 3. How swiss-job-hunter works (and what to take)

```
scrapers/base.py        BaseScraper ABC: httpx.AsyncClient, tenacity retry, polite random delay
scrapers/<site>.py      9 scrapers, each an async generator yielding ScrapedJob
db/ dedup/ analyzer/    SQLAlchemy models, exact + semantic dedup, LLM scoring
llm/ applicator/ ui/    CV tailoring, auto-apply, React UI
```

`ScrapedJob` (title, company, location, description, url, source, source_job_id, salary_raw,
employment_type, posted_at, …) maps almost 1:1 onto the contract's result shape — a useful sanity check
that the two projects agree on what a job record is.

§4A records what happened when this stack was actually executed — read it alongside this section, because
the run showed the scraper layer and the orchestration layer are in very different states of health.

**Take:** endpoint URLs, query parameters, field paths, JSON-LD extraction strategy, the
`fetch_full_description` selectors (verified working even where the CLI around them is not), and the
`_extract_company_from_slug` heuristic.
**Leave:** the class hierarchy, the DB pipeline, tenacity/httpx/BeautifulSoup/Playwright, everything
under `db/`, `dedup/`, `analyzer/`, `llm/`, `applicator/`, `ui/` — `ai-job-search` already has better
equivalents (`/rank`, `/apply`, `seen_jobs.json`, the LaTeX pipeline).

---

## 4. Portal assessment matrix

All statuses verified live on 2026-07-26.

| Portal | Source | Live status | robots.txt | Profile fit | Effort | Verdict |
|---|---|---|---|---|---|---|
| **jobs.ch** | SJH | ✅ JSON API, 200 | ⚠️ `Disallow: /api/` | Largest CH board — essential | **Low** | **Tier 1** |
| **job-room.ch** | **new** | ✅ POST JSON, 200, full descriptions | ✅ API path not disallowed | Public sector / NGO / BAFU / cantons | **Low-Med** | **Tier 1** |
| **jobscout24.ch** | SJH | ✅ HTML + JSON-LD detail | ✅ clean | 2nd-largest general board | **Med** | **Tier 2** |
| **zueri.jobs** | SJH | ✅ HTML (JSON-LD dead) | ✅ clean, `Crawl-delay: 1` | Zürich-only ⇒ perfect commute match | **Med** | **Tier 2** |
| michaelpage.ch | SJH | ✅ HTML, 36 job links | ✅ clean | Senior roles, but clients anonymised | Med | Tier 3 (optional) |
| jobup.ch | SJH | ✅ API 200 | ❌ **`Disallow: /`** on API host | Romandie — outside commute radius | Low | **Skip** |
| swissdevjobs.ch | SJH | ❌ API deprecated | — | Pure-dev roles; he is not a pure dev | High (Playwright) | **Skip** |
| efinancialcareers.ch | SJH | SPA / Playwright | — | Finance — values-conflict risk | High | **Skip** |
| indeed.ch | SJH | ❌ **RSS 404 — dead** | — | — | — | **Skip** |
| linkedin.com | — | ✅ already installed & enabled | — | — | — | Done |

### Why the skips are the right call

- **jobup.ch, efinancialcareers.ch** — wrong geography (Genève/Lausanne) and wrong sector against the
  `CLAUDE.md` deal-breakers. jobup's API host additionally forbids all robots.
- **swissdevjobs.ch, efinancialcareers.ch** — Playwright means a ~300 MB browser dependency in a skill
  family whose defining property is zero runtime dependencies. The cost is not proportional to the yield.
- **indeed.ch** — the endpoint is gone. Indeed retired public RSS.

If Indeed coverage is wanted later, the honest answer is the existing `/scrape` Step 1c WebSearch
fallback with `site:ch.indeed.com` queries, not a scraper.

---

## 4A. Runtime assessment: swiss-job-hunter executed end-to-end

The matrix above was validated by **actually running the upstream tool**, not just probing its endpoints.
Its Docker stack was already up (`swiss-job-hunter-backend-1`, healthy, uvicorn on `:8765`, frontend on
`:5173`, plus an Elasticsearch container). All dependencies — including Playwright browsers and
sentence-transformers — are baked into the image, so no local install was required.

### 4A.1 How its pipeline actually works

```
sjh search <kw> -l <loc> -s <source> -p <pages>
   └─ SCRAPER_REGISTRY[source]()            9 scrapers, async generators yielding ScrapedJob
       └─ per job:  exact dedup   →  hash(normalize(title+company+location))
                    semantic dedup →  sentence-transformers, cosine ≥ 0.92  (--no-semantic to skip)
                    get_or_create_job()  →  SQLite  (Job + RawJob rows)
sjh enrich -s <source> -n <N>              second pass: fetch_full_description() for stub descriptions
sjh analyze / top / digest / cover / status
```

The same operations are exposed over HTTP by `server.py` (`POST /run/search`, `/run/enrich`, `/run/analyze`, …),
which is what the React UI drives. Notably, **`/run/search`'s schema defaults `sources` to `["jobs.ch"]`** —
the upstream maintainers themselves default to the single portal that actually works well.

It is a **two-phase design**: `search` collects cheap list-view records, `enrich` backfills full
descriptions later. That split exists because most Swiss boards only return teaser text in list responses.

### 4A.2 Measured per-scraper yield

Run against the raw scraper classes (DB and dedup bypassed, so these are true parser yields),
query `"Nachhaltigkeit"` / `Zürich`, 1 page:

| Source | Yield | Company | Date | Description | Verdict |
|---|---|---|---|---|---|
| **jobs.ch** | **20** | ✅ 19 unique | ✅ | preview only, 136–150 ch | ✅ **Clean across the board** |
| **linkedin.com** | 10 | ✅ | ✅ | 0 ch (needs `enrich`) | ✅ Works |
| **jobscout24.ch** | ~26 | ✅ | ✅ | ✅ full, avg 2517 ch | ⚠️ Works but **84 s for 5 jobs** |
| jobup.ch | 20 | ✅ | ❌ all null | 2179 ch | Works — wrong geography |
| **züri.jobs** | 12 (page holds 11 real cards) | ⚠️ only **4 unique** | ❌ all null | 0 ch | ❌ **Fields broken** (see §0) |
| michael-page.ch | 30 | ❌ **all `"Michael Page"`** | ❌ all null | 0 ch | ⚠️ Structurally low value |
| swissdevjobs.ch | **0** | — | — | — | ❌ Broken (API deprecated) |
| efinancialcareers.ch | **hung > 300 s** | 32/60 null | ❌ | — | ❌ Broken |
| indeed.ch | **RuntimeError** | — | — | — | ❌ Dead (403/404) |

Only **3 of 9 scrapers** are in good health. That is the empirical core of the Tier 1/2 split in §4.

### 4A.3 Defects found by running it

These matter because they show *where* the upstream value is — and is not.

1. **`enrich` never works for jobs.ch — the one source that needs it most.**
   `JobsChScraper.fetch_full_description()` returns a **2-tuple** `(description, canonical_url)`, but
   `cli.py:148` guards with `if desc and len(desc) > 100`. `len(tuple) == 2`, so the guard is *always*
   false and every job reports `– no detail available`. Verified: the underlying method returns **4583
   chars of clean text** for the same job the CLI reported as having none.
   ⇒ *The scraper layer is sound; the orchestration around it is broken.*

2. **`enrich` crashes for every non-jobs.ch source.** `updated` is initialised inside the
   `if source == "jobs.ch":` branch but read outside it ⇒ `UnboundLocalError`. So `jobscout24`,
   `linkedin`, and `swissdevjobs` implement `fetch_full_description()` that `enrich` can never reach.

3. **One dead portal aborts the entire multi-source run.** `indeed_ch.py` deliberately `raise`s a
   `RuntimeError` on a non-200, and `_search()` does not catch per-source exceptions — the traceback
   propagates and the run dies with no summary. Running the default "all sources" today therefore fails
   outright on Indeed's 403.

4. **`züri.jobs` writes a category tag into `location`.** Every record carries
   `location = '💼 Jobs in Zürich'` — an emoji-prefixed tag name, not a place. Combined with 4 unique
   companies across 12 results, the parser is grabbing the wrong DOM subtree.

5. **Dedup key degrades on weak parsers.** Exact dedup is
   `hash(title + company + location)`. When `company` is a constant (`"Michael Page"`) or `location` is a
   constant tag (`züri.jobs`), the key collapses toward title-only and over-merges.

### 4A.4 What this changes in the plan

**Nothing in the direction — it sharpens the justification.**

- **Confirms "port the knowledge, not the code."** The parsers that work (jobs.ch field mapping,
  jobscout24 JSON-LD extraction, `fetch_full_description` selectors) are worth copying. The pipeline
  around them ships three reproducible bugs and no per-source fault isolation.
- **`/scrape`'s contract already fixes defect 3 by design** — *"If a CLI tool exits with a non-zero code,
  log the error message and continue — do not abort the whole search."* Independent CLI processes give
  fault isolation that a single Python process with a shared `async for` does not.
- **Validates the Tier 1 pick.** jobs.ch was the only source clean on every field, and it is upstream's
  own default.
- **Vindicates the zero-dep rule.** Both Playwright scrapers are broken; one hangs past 300 s. That is a
  ~300 MB dependency returning nothing.
- **Reprioritises `züri.jobs`.** §5.4 already flagged the dead JSON-LD path; the run shows the HTML
  fallback loses `location` (a category tag), all dates, and all descriptions. **Build it from the
  embedded JS blob, not by adapting the Python DOM parse** — treat `zuri_jobs.py` as a source of URLs.
  (Correction: the run's yield of 12 was *not* under-extraction — see §0.)
- **Quantifies the jobscout24 cost.** 84 s for 5 jobs is measured, not theoretical. Keep it Tier 2 with a
  low default `--limit`.
- **Adds a design requirement:** jobs.ch `search` must return the preview *and* the skill must expose a
  working `detail` command, because the two-phase enrich model is exactly where upstream breaks. The
  contract's `search` → `detail` split covers this, provided `detail` is genuinely tested (acceptance
  criteria, §10).

### 4A.5 Reproducing this assessment

```bash
cd ~/projects/swiss-job-hunter && docker compose up -d          # already running

# Per-source scrape (DB-backed, with dedup)
docker exec swiss-job-hunter-backend-1 \
  python cli.py search "Nachhaltigkeit" -l "Zürich" -s "jobs.ch" -p 2 --no-semantic

# Raw parser yield, bypassing DB + dedup — the honest measurement
docker exec swiss-job-hunter-backend-1 python - <<'PY'
import asyncio
from scrapers import SCRAPER_REGISTRY
async def main():
    async with SCRAPER_REGISTRY["jobs.ch"]() as sc:
        jobs = [j async for j in sc.scrape("Nachhaltigkeit", "Zürich", 1)]
    print(len(jobs), {j.company for j in jobs})
asyncio.run(main())
PY
```

⚠️ A `timeout` around `docker exec` kills the *client*, not the process inside the container — the scrape
keeps running and keeps writing rows. Check `Job.scraped_at` before trusting a "it failed" conclusion.

---

## 5. Verified endpoint specifications

This section is the payload — it is `/add-portal` Step 2 already done, so implementation can start at Step 3.

### 5.1 jobs.ch (Tier 1)

```bash
GET https://www.jobs.ch/api/v1/public/search
    ?query=<keywords>&location=<city>&page=<1-indexed>&rows=20&sort=date
```

- ⚠️ **No trailing slash.** `/search/` returns a 301 → follow redirects or drop the slash.
- **`rows` max is 20.** `rows=50` ⇒ **HTTP 422**. (The Python's `num_pages=20` is a misnamed param.)
- `sort=date` verified working — returned `age` values `[0,0,1,1,1,…]`.
- `location=Zürich` verified — narrowed 532 → 208 hits, all in the Zürich commute belt.
- **No server-side recency parameter.** `publication_date=1` is silently ignored (total unchanged).
  ⇒ implement `--jobage` as a **client-side filter on the `age` field** (integer, days) and say so in SKILL.md.

Response: `{ total_hits, num_pages, current_page, rows, documents[] }`

| Contract field | Source path | Note |
|---|---|---|
| `id` | `job_id` | |
| `title` | `title` | |
| `company` | `company_name` | flat string, **not** a nested dict |
| `location` | `place` + `regions[0].name` | normalise `Zurich` → `Zürich` |
| `date` | `publication_date` | ISO; `age` also gives days as an integer |
| `url` | **`_links.detail_de.href`** | ⭐ use this — retires the `_UUID_RE` slug hack |
| `description` | `preview` | teaser only; full text needs `detail` |
| `employmentType` | `employment_grades` | e.g. `[80,…,100]` → `"80–100%"` |

`detail`: `GET https://www.jobs.ch/en/vacancies/detail/<uuid>/` (verified 200), extract
`[data-cy="vacancy-description"]`, fall back to `link[rel=canonical]` for the canonical URL.
**Verified to return 4583 chars of clean text** on a live posting whose `search` preview was 148 chars —
so `detail` is not optional here, it is where the substance lives. (Upstream's equivalent `enrich` step is
broken by a tuple-guard bug — §4A.3 defect 1 — which is precisely the failure this skill must not repeat.)

> **robots.txt caveat — needs a decision (see §9).** `/api/` is `Disallow`ed for all user-agents.
> The **detail** path `/xx/vacancies/detail/<uuid>/` is *allowed* (only the 3-segment
> `detail/*/*/*` form is disallowed). Per `add-portal.md` Step 2.4 this means the generated SKILL.md
> must carry a prominent **⚠️ Personal use only** section in the style of `linkedin-search`.

### 5.2 job-room.ch (Tier 1 — new, not in swiss-job-hunter)

```bash
POST https://www.job-room.ch/jobadservice/api/jobAdvertisements/_search
     ?page=0&size=20&sort=date_desc
Content-Type: application/json

{"keywords":["Nachhaltigkeit"],"onlineSince":30,"displayRestricted":false,
 "workloadPercentageMin":0,"workloadPercentageMax":100,"permanent":null}
```

- **`page` is 0-indexed** — the contract's `--page` is 1-indexed, so subtract 1.
- `onlineSince` (days) is a real server-side recency filter ⇒ maps cleanly onto `--jobage`.
- `sort=date_desc` verified.
- Returns a **bare JSON array** (not an envelope) of `{ jobAdvertisement: {…} }`.

| Contract field | Source path |
|---|---|
| `id` | `jobAdvertisement.id` |
| `title` | `jobContent.jobDescriptions[0].title` |
| `company` | `jobContent.company.name` |
| `location` | `jobContent.location.city` (+ `.cantonCode`) |
| `date` | `jobAdvertisement.publicationStartDate` |
| `url` | `https://www.job-room.ch/job-search/<id>` |
| `description` | **`jobContent.jobDescriptions[0].description`** ⭐ full text, inline |

**Why this portal punches above its weight:**

1. **Cheap detail.** `detail` is a single JSON GET by id — no HTML parsing, no slug needed.
   *(Corrected: search returns a ~300-char teaser, not full text — measured 316 vs 3475 chars on the
   same ad. `detail` is required for the full description.)*
2. **`location.cantonCode`** (`ZH`, `ZG`, `AG`, …) enables *exact* commute-radius filtering — far more
   reliable than the free-text city matching every other portal forces.
3. **Extra fields no other board exposes:** `publicContact` (name, phone, email) and `applyChannel`
   (email / form URL) — directly useful to `/apply` and to the Step 4.5 referral flow.
4. It is the statutory publication channel for Swiss public-sector vacancies, which is precisely the
   `CLAUDE.md` "Public sector and NGO" target segment.

> robots.txt disallows `/job-search/` (the human UI) but **not** `/jobadservice/api/`. Before
> implementation, confirm the published terms on the official arbeit.swiss / job-room API docs and record
> the finding in `url-reference.md`.

### 5.3 jobscout24.ch (Tier 2)

```bash
GET https://www.jobscout24.ch/en/jobs/?q=<kw>&where=<city>&page=<n>   # search → UUID links
GET https://www.jobscout24.ch/en/job/<uuid>/                          # detail → JSON-LD
```

- Search page yields `href="/en/job/<uuid>/"`; **26 unique UUIDs on page 1**.
- Detail page carries a valid `application/ld+json` `@type: JobPosting` — verified: `title`,
  `description` (1888 chars), `datePosted`, `jobLocation`, `employmentType`, `hiringOrganization`.
- ⚠️ **Pagination overlap has a cause, not a workaround:** the param is **`p`**, not `page`.
  With `page` the portal ignores it and re-serves page 1 (hence 20 of 26 shared UUIDs); with `p`,
  consecutive pages share **zero**. Upstream uses `page`.
- 🔴 **`?q=` is silently ignored** — keywords must go in the URL path (`/en/jobs/<slug>/`).
  Upstream uses `?q=`, so its results are unfiltered: **1 of 26** relevant vs **26 of 26**. See §0.
- ✅ **The N+1 cost is avoidable.** Cards carry a *relative* age (`New`, `2 d`, `1 w`, `1+m`), so
  `--jobage` filters with zero extra requests. Only the exact `datePosted` and the full description
  need a detail fetch — moved behind an opt-in `--enrich`, rate-limited and applied after `--limit`.

### 5.4 zueri.jobs (Tier 2)

```bash
GET https://www.zueri.jobs/jobs?q=<kw>&l=Z%C3%BCrich&page=<n>
```

- **The Python's JSON-LD path is dead** — the only `ld+json` block is `@type: WebPage`. Delete that
  branch; the HTML path is the real one.
- Verified anchors: `div.job-listings-item` with **`data-jobId="<id>"`**, title link
  `a.job-details-link[href="/jobs/<id>-<slug>"]`, title in the nested `<h3>`, employer logo `alt` carries
  the company name. **82 job hrefs** on one page.
- ⭐ The page also embeds a **JavaScript array of job objects** (`id`, `job_type`, `category`, `alias`,
  employer data) in a `<script>` block. Extracting that blob is more robust than DOM scraping — reuse the
  brace-matching extractor pattern from `jobindex-search/cli/src/helpers.ts` (`extractStash`).
  **Build from the JS blob; do not port the Python DOM parse.** The blob carries the real `location`,
  `posted_at`, and the **full description** (~3800–4500 chars); the rendered cards carry none of those,
  and their location line is the category tag `'💼 Jobs in Zürich'` rather than a place. Treat
  `zuri_jobs.py` as a source of URL patterns, nothing more. `location` must come from the job object —
  **never** from the tag list.
  *(Correction to an earlier draft of this plan: the Python's yield of 12 was NOT under-extraction.
  A results page holds ~11 real job cards; the ~82 `/jobs/…` hrefs are mostly category/filter links.
  Its fields were broken, not its coverage. See §0.)*
- `robots.txt` sets **`Crawl-delay: 1`** — honour it with a ≥1 s delay between requests.

### 5.5 michaelpage.ch (Tier 3, optional)

```bash
GET https://www.michaelpage.ch/jobs?keywords=<kw>&location=<city>&page=<0-indexed>
```

Drupal, server-rendered. Verified 36 `/job-detail/…` links and 30 `.views-row` blocks; the Python's
`.view-content .views-row` selector still holds and yields 30 results per page.

But the runtime measurement (§4A.2) shows why this stays Tier 3: **`company` is the literal constant
`"Michael Page"` on all 30 results** (client names are hidden — standard headhunter practice), `posted_at`
is null on every row, and descriptions are empty. So it contributes titles and URLs and essentially
nothing else. Two consequences if it is ever built:

- **Note the anonymisation in SKILL.md.** `/scrape` Step 4.75 flags "company null/constant on every
  result" as a degraded-parser signal; without the note this portal raises a false health alarm every run.
- **Emit `company: null`, not `"Michael Page"`.** A constant agency name is worse than an honest null —
  it poisons any dedup key built on company (§4A.3 defect 5) while looking like real data.

---

## 6. Implementation phases

Sequenced so that value lands early and each phase is independently shippable.

### Phase 0 — Groundwork (~30 min)

1. Decide the jobs.ch robots.txt question (§9, R1). This gates Phase 1.
2. Confirm job-room.ch API terms against the official arbeit.swiss documentation.
3. Copy `.agents/skills/linkedin-search/` to a scratch dir as the working template; confirm
   `bun install && bun run typecheck` is green before adapting anything.

### Phase 1 — jobs.ch (highest value per hour)

Follow `/add-portal` Steps 3–6, skipping Step 2 (done in §5.1).
Pure JSON, no HTML parsing, canonical URLs supplied by the API. This is the easiest skill *and* the
largest board — do it first, and it alone closes most of the current Swiss coverage gap.

Deliverable: `.agents/skills/jobs-ch-search/`.

### Phase 2 — job-room.ch (highest strategic value)

Same flow. The only novelty is a **POST with a JSON body** — the shared `fetch` helper in
`linkedin-search` is GET-only, so extend it with an optional `{ method, body }` argument rather than
writing a second fetch path.

Deliverable: `.agents/skills/job-room-search/`.

### Phase 3 — jobscout24.ch + zueri.jobs (breadth)

Two HTML parsers. Do `zueri.jobs` first: the embedded-JS-blob approach is a known-good pattern already
proven in `jobindex-search`, and Zürich-only results are the highest signal-to-noise for this profile.

Deliverables: `.agents/skills/zueri-jobs-search/`, `.agents/skills/jobscout24-search/`.

### Phase 4 — Wiring & cleanup

1. Update `.claude/skills/job-scraper/search-queries.md`:
   - Replace the "scaffold a jobs.ch portal skill with `/add-portal`" recommendation (now done)
   - List the new CLIs under "Installed portal CLIs"
   - Demote `site:jobs.ch` / `site:jobscout24.ch` lines to explicit WebSearch-fallback status
   - Add `site:` fallbacks for boards that still have **no** CLI: `jobs.ethz.ch`, `stadt-zuerich.ch/jobs`,
     `zh.ch`, `myscience.ch`
2. Leave the four Danish skills at `enabled: false` (already set). **Do not delete them** — they are the
   upstream worked examples that `/add-portal` and `/scrape` reference, and deleting them would fork the
   repo away from upstream for no gain.
3. Run `/scrape health` to confirm every new portal reports healthy.
4. Full `/scrape` end-to-end run; verify `seen_jobs.json` records the correct `portal` tag per result.

### Phase 5 — michaelpage.ch (optional)

Only if Phases 1–4 leave a felt gap in senior/lead roles.

---

## 7. Per-skill work breakdown

Each skill is the same seven files. Rough sizes, based on `linkedin-search` (727 lines total):

```
.agents/skills/<name>-search/
├── SKILL.md              ~120 ln  frontmatter + DE/EN trigger phrases + flags + 4–6 examples + Notes
├── url-reference.md      ~80 ln   endpoints, params table, field paths  ← copy from §5
└── cli/
    ├── package.json      ~20 ln   zero runtime deps
    ├── tsconfig.json     ~18 ln   copy verbatim
    ├── README.md         ~40 ln
    ├── src/
    │   ├── cli.ts        ~150 ln  arg parsing + dispatch (adapt linkedin-search)
    │   ├── helpers.ts    ~200 ln  fetch+backoff (verbatim) + portal-specific parsers
    │   └── commands/     (only if the portal needs it; linkedin-search keeps it flat)
    └── tests/
        ├── helpers.ts    ~39 ln   runCLI + parseJSON, copy verbatim
        ├── cli-contract.test.ts   missing-arg + bad-flag → exit 1, JSON on stderr
        └── parsing.test.ts        fixture-based field extraction
```

**Trigger phrases must be bilingual DE/EN** — the Swiss market posts in both, often for the same role.
Model them on the Danish skills' local-language coverage: `Stellenangebote`, `offene Stellen`,
`Jobsuche Zürich`, `Stelleninserat`, `Nachhaltigkeit Job`, `Jobs in Zürich`, alongside the English forms.

**Test fixtures:** save one real response per portal into `tests/fixtures/` during implementation, so
parsing tests run offline and deterministically. Live smoke tests stay separate and minimal.

---

## 8. Risks and mitigations

| # | Risk | Mitigation |
|---|---|---|
| 1 | **jobs.ch `/api/` is robots-disallowed** | Decision required (§9 R1). If proceeding: mandatory ⚠️ Personal-use-only banner in SKILL.md, low volume, `--limit` defaults kept small |
| 2 | ~~jobscout24 N+1 detail fetches~~ **Solved** | Relative age labels on the cards make `--jobage` free; full descriptions moved behind opt-in `--enrich` (3.4 s / 3 results vs upstream 84 s / 5) |
| 3 | **HTML parsers rot silently** | This is exactly what `/scrape` Step 4.75 exists for. Every `url-reference.md` must record the precise anchors (`data-jobId`, `.job-details-link`, `.views-row`) so repair is a lookup, not a re-investigation |
| 4 | **michaelpage `company` is a constant agency name** | Emit `null` rather than `"Michael Page"`; document the anonymisation in SKILL.md Notes; only build this portal in Phase 5 |
| 4b | **Repeating upstream's broken-enrich failure** (§4A.3) — `search` returns previews and `detail` is never exercised | `detail` is a first-class acceptance criterion (§10), tested live per portal, not just typechecked |
| 5 | **Rate limiting during development** | `add-portal` Step 4.6: keep test volume to a handful of requests. Use saved fixtures for iteration |
| 6 | **Helper duplication across 4 skills** | Accepted by design. Copy the shared block verbatim so fixes are a mechanical diff. Do **not** build a shared package |
| 7 | **Result-volume explosion in `/scrape`** | 6 enabled portals × several query categories is a lot of rows. After Phase 4, expect to lean on `/rank` rather than eyeballing the table |
| 8 | **Endpoints drift after this plan is written** | Every §5 spec is dated 2026-07-26. Re-run the verification curls at the start of each phase — cheap, and catches drift before it becomes a debugging session |

---

## 9. Open decisions (need your call)

**R1 — jobs.ch robots.txt.** `/api/` is `Disallow`ed. The `add-portal` contract says: surface this,
don't silently bypass it, and let the user decide for personal use. Options:

- **(a)** Build it against the JSON API with a prominent personal-use-only warning, low volume
  *(same posture the repo already takes for `linkedin-search`, whose ToS position is comparable)*
- **(b)** Build it against the **HTML search page** instead (`/de/stellenangebote/?term=…`), which is not
  robots-disallowed — more parsing work, more rot risk, but no robots conflict
- **(c)** Skip jobs.ch and cover it via the WebSearch `site:` fallback only — clean, but gives up the
  largest board in the market

*My recommendation: (a).* It is consistent with how `linkedin-search` already ships in this repo, the use
is genuinely personal and low-volume, and options (b)/(c) trade a real coverage loss for a distinction
that robots.txt — a crawler-indexing directive, not an access-control mechanism — does not actually draw.
Flag it clearly in SKILL.md either way.

**R2 — Scope for this round.** Phases 1–2 (jobs.ch + job-room.ch) deliver most of the value for roughly
a third of the work. Phase 3 adds breadth. Confirm whether to run all of 1–4 or stop after 2 and reassess.

**R3 — Skill naming.** Proposed: `jobs-ch-search`, `job-room-search`, `jobscout24-search`,
`zueri-jobs-search` — kebab-case, `-search` suffix, matching the existing convention.

---

## 10. Acceptance criteria

The work is done when:

- [ ] Each new skill directory matches the `/add-portal` Step 3 structure
- [ ] `cd .agents/skills/<name>/cli && bun install && bun run typecheck` is clean; `dependencies` is `{}`
- [ ] `search -q "<test query>" --limit 5 --format table` returns real, fully-populated rows
      (no empty strings, no HTML fragments, no `&amp;`, URLs resolve to the portal)
- [ ] `detail <id> --format plain` returns readable prose — entities decoded, tags stripped, paragraphs kept
- [ ] Missing required arg and bad flag both exit `1` with `{error, code}` JSON on **stderr**, stdout empty
- [ ] `bun run test` passes for each skill
- [ ] `--format json` matches `{ meta: {…}, results: [{ id, title, company, location, date, url, … }] }`
      with `null` for missing values, never omitted keys
- [ ] `/scrape health` reports every new portal **healthy**
- [ ] A full `/scrape` run pools results from all enabled portals and tags each entry's `portal` field
      correctly in `seen_jobs.json`
- [ ] `search-queries.md` reflects the new CLIs and no longer recommends scaffolding jobs.ch

---

## 11. Non-goals

- Porting `swiss-job-hunter`'s DB, dedup, analyzer, LLM, applicator, or UI layers — `ai-job-search`
  already covers these via `seen_jobs.json`, `/rank`, `/apply`, and the LaTeX pipeline
- Any Playwright / headless-browser dependency
- A shared helper package across portal skills (breaks the self-contained-skill design)
- Deleting the Danish skills (they are the upstream worked examples; `enabled: false` is sufficient)
- Upstreaming these skills — per `add-portal.md`, market-specific portal skills stay in the fork
