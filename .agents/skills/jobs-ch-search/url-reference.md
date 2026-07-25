# jobs.ch URL & API Reference

Parsing anchors and endpoint contract. **This is the file to update when jobs.ch changes.**
All facts below verified live on 2026-07-26.

## robots.txt

```
Disallow: /api/                              ← the search endpoint below
Disallow: /de/stellenangebote/detail/*/*/*   ← only the 3-segment form
Disallow: /en/vacancies/detail/*/*/*
```

The 2-segment detail URL (`/en/vacancies/detail/<uuid>/`) used by this skill is **allowed**.
The search API is disallowed for crawlers ⇒ SKILL.md carries a personal-use-only banner.

---

## Search endpoint

```
GET https://www.jobs.ch/api/v1/public/search?query=<kw>&location=<place>&page=<n>&rows=20&sort=date
```

⚠️ **No trailing slash.** `/search/` answers `301` to the slash-less form.

| Param | Notes |
|---|---|
| `query` | Keywords. Optional but strongly recommended. |
| `location` | Place name. Real server-side filter (`python`: 532 → 208 hits with `location=Zürich`). |
| `page` | **1-indexed.** |
| `rows` | Page size. **Max 20** — `rows=50` returns **HTTP 422**. |
| `sort` | `date` (newest first) or `relevance`. Both verified. |
| ~~`publication_date`~~ | **Accepted and silently ignored.** No server-side recency filter exists — `--jobage` is client-side on the `age` field. |

### Response envelope

```jsonc
{
  "start": 0, "rows": 20, "num_pages": 22, "current_page": 1,
  "total_hits": 433,
  "documents": [ /* see below */ ],
  "facets": {}, "aggregations": {}, "metadata": {}
}
```

### Document → contract field mapping

| Contract field | Source path | Notes |
|---|---|---|
| `id` | `job_id` (fallback `datapool_id`) | UUID |
| `title` | `title` | |
| `company` | `company_name` | **Flat string**, not a nested object. Often a full trilingual legal name. |
| `location` | `place` | Normalised: strip leading `\d{4} ` and any `, <street>` suffix. |
| `date` | `publication_date` | ISO 8601 with offset |
| `url` | **`_links.detail_de.href`** | ⭐ Prefer this. Also `detail_en`, `detail_fr`. Falls back to `{DETAIL_BASE}/{id}/`. |
| `description` | `preview` | **Teaser only, ~150 chars.** Full text requires `detail`. |
| `age` | `age` | Integer days since publication. Drives `--jobage`. |
| `workload` | `employment_grades` | `[80,85,90,95,100]` → `"80–100%"` |
| — | `is_active` | Rows with `is_active === false` are dropped. |

### ⚠️ Dead field — do not use

`regions[]` entries contain **only numeric ids** (`lvl_0`, `lvl_1`, `lvl_2`, `path`) — there is
**no `name` key**. Any code doing `regions[0].name` silently yields `""`. `place` is the only
location source. (This is a live bug in `swiss-job-hunter/scrapers/jobs_ch.py`.)

---

## Detail endpoint

```
GET https://www.jobs.ch/en/vacancies/detail/<uuid>/
```

Returns `200` with the full posting page; `404`/`410` for a removed posting (the CLI
maps both to `{"error":"Job not found (removed or expired)","code":"NOT_FOUND"}`).

### Primary anchor: schema.org JSON-LD

The page carries **two** `<script type="application/ld+json">` blocks: a `BreadcrumbList`
and a **`JobPosting`**. Parse the `JobPosting`:

| Contract field | JSON-LD path |
|---|---|
| `title` | `title` |
| `company` | `hiringOrganization.name` |
| `location` | `jobLocation.address.addressLocality` → fallback `addressRegion` (strip a `CH - ` prefix) |
| `date` | `datePosted` |
| `url` | `url` (also `mainEntityOfPage`) |
| `description` | `description` — **HTML**, run through `htmlToText()` |
| `employmentType` | `employmentType` (e.g. `"Permanent position"`) |
| `workHours` | `workHours` (e.g. `"33.6 - 42 hours/week"`) |
| `industry` | `industry` |
| `applyUrl` | `potentialAction.target.urlTemplate` |

Also present but unused: `identifier`, `image`, `jobStartDate`, `totalJobOpenings`,
`employerOverview`, `occupationalCategory`, `baseSalary`, `sameAs`, `subjectOf`.

### Fallback anchor

If the JSON-LD block is missing, the description is still reachable via:

```
<... data-cy="vacancy-description" ...>  … </div|section|article>
```

Verified yield: **4583 characters** of clean text on a posting whose search preview was 148 characters.

---

## Repair checklist

If this skill starts returning empty or garbled rows:

1. `curl -sL 'https://www.jobs.ch/api/v1/public/search?query=python&rows=20&page=1&sort=date' | head -c 400`
   — still JSON? still `documents[]`?
2. Did `rows` max change? Try `rows=21`, `rows=50` and watch for `422`.
3. Are `_links.detail_de.href` still present? If not, rebuild from `job_id`.
4. For `detail`: does the page still ship a JSON-LD `JobPosting`?
   `curl -s '<detail-url>' | grep -c 'application/ld+json'` (expect `2`).
5. If JSON-LD is gone, confirm the `data-cy="vacancy-description"` fallback anchor still exists.
