# JobScout24.ch URL & Parsing Reference

Parsing anchors and endpoint contract. **This is the file to update when JobScout24 changes.**
All facts verified live on 2026-07-26.

## robots.txt

```
Disallow: /app/  /careers/  /companies/  /exportfeed/  /statistics/
Disallow: /{de,en,fr}/{account,apply,cookies,customer}/
```

`/en/jobs/` (search) and `/en/job/` (detail) are **allowed**.

---

## ⚠️ Two traps that make a scraper look healthy while returning junk

Both are live defects in `swiss-job-hunter/scrapers/jobscout24.py`.

### 1. `?q=<keywords>` is silently ignored

```bash
# All four return the SAME generic listing:
curl -s 'https://www.jobscout24.ch/en/jobs/?q=Nachhaltigkeit'
curl -s 'https://www.jobscout24.ch/en/jobs/?q=Python'
curl -s 'https://www.jobscout24.ch/en/jobs/?q=Koch'
curl -s 'https://www.jobscout24.ch/en/jobs/'
```

Measured relevance for query `"Nachhaltigkeit"` (keyword present in title or description):

| URL form | Relevant |
|---|---|
| `?q=Nachhaltigkeit` (upstream's approach) | **1 / 26** |
| `/en/jobs/nachhaltigkeit/` (this skill) | **26 / 26** |

**Keywords belong in the path**, lowercased and hyphenated:

```
https://www.jobscout24.ch/en/jobs/<slug>/
  "Nachhaltigkeit"          → /en/jobs/nachhaltigkeit/          (32 pages)
  "Digitale Transformation" → /en/jobs/digitale-transformation/ (8 pages)
```

Umlauts are preserved in the slug and route fine.

### 2. Pagination uses `p`, not `page`

```
https://www.jobscout24.ch/en/jobs/<slug>/?p=2
```

Verified: page 1 vs page 2 share **0** postings with `p`. With `page` the parameter is
ignored and page 1 is re-served — which is why a `page`-based scraper sees ~20/26 overlap
between consecutive "pages".

---

## No location filter via URL

Every URL-based variant tested is ignored — `where`, `l`, `region`, `ort`, `location`,
and the numeric `Region=<n>` codes. `Region=1` and `Region=2` return *identical* organic
results, differing only in which paid ads are injected.

Location is applied by the site's POST form:

```html
<form id="SearchForm" method="post" action="/en/jobs/search/">
  <input type="hidden" name="SearchWhere" />
  <input type="hidden" name="SearchWhereRegions" />
  <input type="hidden" name="__RequestVerificationToken" value="…" />
  <input type="checkbox" name="Region" value="2" data-trk-name="zurich region (ag/sh/zg/zh)" />
```

Reproducing that needs a CSRF token and session cookies — deliberately out of scope for a
zero-dependency skill. Filter on the `location` field downstream instead.

Region codes, recorded in case a future version accepts them:

| Code | Region |
|---|---|
| 1 | north west switzerland (ag/bl/bs/so) |
| 2 | **zurich region (ag/sh/zg/zh)** |
| 3 | berne region (be/fr/so) |
| 4 | eastern switzerland (ai/ar/gl/sg/sh/tg) |
| 5 | central switzerland (lu/nw/ow/sz/ur/zg) |
| 13 | swiss mittelland (ag/be/so) |
| 14 | home office / remote work |

---

## Search-page parsing

Per page: **20 organic** postings plus up to ~6 paid top/bottom listings.

### ⚠️ Chunk on the card START, not on `</li>`

Each card contains **nested `<li>` elements** (the job-tags list). A
`<li class="job-list-item[\s\S]*?</li>` match therefore stops at the inner `</li>`,
truncating the chunk before `<p class="job-date">` and **silently losing every date**.
Split on the next card's start offset instead (`splitCards`).

### Card anchors

| Contract field | Anchor |
|---|---|
| `id` | UUID inside `data-job-detail-url="/en/job/<uuid>/"` |
| `title` | `a.job-link-detail.job-title` → `title` attribute (fallback: text) |
| `company` | 1st `<span>` in `<p class="job-attributes">` |
| `location` | 2nd `<span>` in `<p class="job-attributes">` |
| `ageLabel` | `<p class="job-date">` — **relative**, e.g. `New`, `2 d`, `1 w`, `1+m` |
| `url` | `BASE_URL` + `data-job-detail-url` |
| `sponsored` | `data-view-source="toplisting"` or `"bottomlisting"` |
| `meta.totalPages` | `Page 1 / <N>` in `.pagination` |

Entities are HTML-escaped in the markup (`Spit&#228;ler` → `Spitäler`) — decode them.

The same paid ad often appears as both a top- and a bottom-listing; deduplicate by UUID
within the page.

### Relative age → days

| Label | Days |
|---|---|
| `New` / `neu` / `nouveau`, `h`, `std`, `min` | 0 |
| `N d` / `N j` | N |
| `N w` | N × 7 |
| `N m` (also `N+m`) | N × 30 |
| `N y` | N × 365 |

Anything unrecognised yields `null` — never a guess.

---

## Detail endpoint

```
GET https://www.jobscout24.ch/en/job/<uuid>/
```

Carries a schema.org **`JobPosting`** in `application/ld+json`. Fields used: `title`,
`description` (HTML), `datePosted` (exact), `jobLocation.address.addressLocality`,
`employmentType`, `industry`, `hiringOrganization.name`, `baseSalary`.

This is the only source of the **exact** date and the **full description**, which is why
`--enrich` exists — and why it is opt-in: one request per result.

---

## Repair checklist

1. Does the path form still filter?
   `curl -s 'https://www.jobscout24.ch/en/jobs/nachhaltigkeit/' | grep -c 'job-list-item'`
   Compare organic titles against `/en/jobs/koch/` — they must differ.
2. Is `?p=2` still real pagination? Compare the UUID sets of `p=1` and `p=2` (expect 0 overlap).
3. Are the card anchors intact — `data-job-detail-url`, `job-attributes`, `job-date`?
4. Did new relative-age labels appear? Extend `parseAgeLabel`.
5. For `detail`: `curl -s '<posting-url>' | grep -c 'application/ld+json'`.
