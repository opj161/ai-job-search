# zueri.jobs URL & Parsing Reference

Parsing anchors and endpoint contract. **This is the file to update when zueri.jobs changes.**
All facts verified live on 2026-07-26.

zueri.jobs is a **JBoard** tenant, so these anchors likely apply to sibling JBoard sites too.

## robots.txt

```
User-agent: *
Disallow: /rss/
Crawl-delay: 1
Sitemap: https://www.zueri.jobs/sitemap.xml
```

`/jobs` is allowed. The crawl delay is honoured via `CRAWL_DELAY_MS = 1100` on every request.

---

## Search endpoint

```
GET https://www.zueri.jobs/jobs?q=<keywords>&l=<location>&page=<n>
```

| Param | Notes |
|---|---|
| `q` | Keywords. Optional. |
| `l` | Location. Optional — the whole board is Zürich-area anyway. |
| `page` | **1-indexed.** Omitted for page 1. Verified: `/jobs?page=2` returns a different set. |

**Page size: up to 50** postings for an unfiltered browse. A keyword search commonly
returns 10–20 — that is the board's real size, not truncation.

No recency parameter exists ⇒ `--jobage` filters client-side on each job's `posted_at`.

---

## ⭐ Primary parsing anchor: the hydration blob

The results page hydrates its list from a JavaScript blob:

```js
window.jobsList = window.jobsList || [];
window.jobsList = window.jobsList.concat([{ …job… }, { …job… }]);
```

There may be **several** `concat(...)` blocks — merge them all. Parse with a
string-aware bracket matcher (`matchBracket` in `helpers.ts`), **not** a regex:
description text contains `{`, `}`, `[`, `]`, and escaped quotes that terminate a
naive match early.

### Job object → contract field mapping

| Contract field | Source path | Notes |
|---|---|---|
| `id` | `id` | Numeric — stringified |
| `title` | `title` | Plain text |
| `company` | `employer.name` | |
| `location` | `location` | `"Zürich, Kanton Zürich, Schweiz"` → keep the first segment |
| `date` | `posted_at` | ISO timestamp → sliced to `YYYY-MM-DD` |
| `url` | `job_details_path` | Relative, e.g. `/jobs/517677890-data-generalist…` |
| `description` | `description` | ⭐ **Full HTML description**, ~3800–4500 chars |
| `employmentType` | `job_type.title` | ⚠️ Emoji-prefixed (`"🕗 Teilzeit/Vollzeit"`) — strip |
| `category` | `category.name` | ⚠️ Emoji-prefixed (`"💻 Informatik"`) — strip |
| `remote` | `remote` | boolean |
| `salary` | `min_compensation`, `max_compensation`, `compensation_currency`, `compensation_time_frame` | Usually unset |
| `deadline` | `apply_by` | ⚠️ **Not a date** — see below |

### ⚠️ `apply_by` is an enum, not a date

Every observed value is `"by_link"` — an application-*mode* code. Emitting it as a
deadline puts junk in the deadline column, so only an ISO-date-shaped value is accepted
(`asIsoDate`). Expect `deadline: null` on most rows.

---

## ❌ Why not to parse the rendered cards

The visible markup is the route `swiss-job-hunter/scrapers/zuri_jobs.py` takes, and it
loses most of the record:

| Rendered card | Problem |
|---|---|
| `div.job-listings-item` with `data-jobId="<id>"` | id and title only |
| `a.job-details-link` → `<h3>` | title |
| `img[alt]` in `.job-employer-logo` | company, indirectly |
| location text | ⚠️ **It is a category tag** — `"💼 Jobs in Zürich"`, not a place |
| posting date | **absent** |
| description | **absent** |

Its `_parse_json_ld()` path is also dead on the *search* page: the only `ld+json` block
there is `{"@type":"WebPage"}`. (JSON-LD *is* valid on detail pages — see below.)

Counting note: a search page shows ~11 job cards but ~82 `/jobs/…` hrefs. The extra ~71
are category/filter links (`/jobs/-informatik`, `/jobs/zurich`), **not** missed postings.

---

## Detail endpoint

```
GET https://www.zueri.jobs/jobs/<id>-<slug>
```

⚠️ A bare id (`/jobs/517677890`) returns **404** — the slug is required.

Detail pages carry two `ld+json` blocks: `WebPage` and a proper **`JobPosting`**, which
is the primary source here. Fields used: `title`, `description`, `datePosted`,
`validThrough`, `hiringOrganization.name`, `jobLocation.address.addressLocality`,
`employmentType`.

The detail page also has `jobsList` blocks, but they contain **related** postings, not
the current one — the blob lookup is a defensive guard only.

---

## Repair checklist

1. Is the hydration marker still present?
   `curl -s 'https://www.zueri.jobs/jobs?q=data' | grep -c 'window.jobsList'`
2. If the marker was renamed, update `BLOB_MARKER` in `helpers.ts` — the bracket matcher
   itself is generic.
3. Are `employer.name`, `location`, `posted_at`, `description` still on the job objects?
4. Did the emoji prefixes disappear? `stripEmojiPrefix` is then a harmless no-op.
5. Does `apply_by` now hold real dates? `asIsoDate` will start passing them through.
6. For `detail`: `curl -s '<posting-url>' | grep -c 'application/ld+json'` (expect `2`).
