# job-room.ch API Reference

Endpoint contract and field paths. **This is the file to update when job-room.ch changes.**
All facts verified live on 2026-07-26.

Operator: SECO / Swiss federal employment administration (arbeit.swiss). This is a public
service API rather than a scraped site — there is no HTML parsing anywhere in this skill.

## robots.txt

```
User-agent: *
Disallow: /job-search/        ← the browser UI
Disallow: /aav/confirmation
```

`/jobadservice/api/…` is **not** disallowed. Result `url` values point at the `/job-search/<id>`
UI page (for humans to open), while all requests go to the API.

---

## Search endpoint

```
POST https://www.job-room.ch/jobadservice/api/jobAdvertisements/_search?page=0&size=20&sort=date_desc
Content-Type: application/json
```

### Query parameters

| Param | Notes |
|---|---|
| `page` | **0-indexed.** The CLI's `--page` is 1-indexed and subtracts 1. |
| `size` | Results per page. |
| `sort` | **Only `date_desc` and `date_asc`.** `relevance_desc` / `score_desc` → **HTTP 400**. |

### Request body (filter document)

```jsonc
{
  "displayRestricted": false,        // always sent
  "keywords": ["Projektleiter", "Umwelt"],   // whitespace-split query terms
  "cantonCodes": ["ZH", "ZG", "AG"], // server-side canton filter — verified exact
  "onlineSince": 30,                 // server-side recency filter, in days
  "permanent": true,                 // optional: permanent vs temporary
  "workloadPercentageMin": 80,
  "workloadPercentageMax": 100
}
```

Only keys that were set are sent; an omitted key means "no constraint".

### Response

A **bare JSON array** (no envelope) of `{ "jobAdvertisement": { … } }` objects.

Useful response headers:

| Header | Example | Use |
|---|---|---|
| `x-total-count` | `1475` | Full match count → `meta.totalCount` |
| `link` | `</api/_search/jobs?page=1&size=10>; rel="next", …` | Pagination hints |

---

## Field mapping

Root is `jobAdvertisement`; most content is under `jobAdvertisement.jobContent`.

| Contract field | Source path | Notes |
|---|---|---|
| `id` | `id` | UUID |
| `title` | `jobContent.jobDescriptions[n].title` | ⚠️ Wrapped in `<em>` highlight tags — **must be stripped** |
| `company` | `jobContent.company.name` | |
| `location` | `jobContent.location.city` + `.cantonCode` | Rendered `"Zürich (ZH)"` |
| `canton` | `jobContent.location.cantonCode` | Two-letter code |
| `date` | **`publication.startDate`** | ⚠️ See dead field below |
| `deadline` | `publication.endDate` | |
| `url` | `https://www.job-room.ch/job-search/<id>` | Constructed |
| `description` | `jobContent.jobDescriptions[n].description` | ⚠️ **Markdown with backslash-escaped punctuation**, and **truncated in search** |
| `workload` | `jobContent.employment.workloadPercentageMin`/`Max` | Strings, not numbers |
| `permanent` | `jobContent.employment.permanent` | |
| `externalUrl` | `jobContent.externalUrl` | Original posting, often jobs.ch |
| `contact*` | `jobContent.publicContact.{firstName,lastName,email,phone}` | detail only |
| `apply*` | `jobContent.applyChannel.{emailAddress,formUrl,phoneNumber}` | detail only |

`jobDescriptions` is an array with a `languageIsoCode` per entry (`de`, `fr`, `it`, `en`);
`--lang` selects one, else the first is used.

### ⚠️ Dead field — do not use

`jobAdvertisement.publicationStartDate` is **always `null`** in observed responses.
The real value is `publication.startDate`; `createdTime` (sliced to 10 chars) is the fallback.

### ⚠️ Description is truncated in search

Measured on ad `21bde610-6137-4076-a227-2d467cfee0d6`:

| Source | Length |
|---|---|
| `_search` response | **316 chars** (teaser) |
| `GET /jobAdvertisements/<id>` | **3475 chars** (full) |

So `detail` is required for the full text. It remains cheap — one JSON GET, no HTML.

---

## Detail endpoint

```
GET https://www.job-room.ch/jobadservice/api/jobAdvertisements/<uuid>
```

Returns the same `jobAdvertisement` object the search embeds, with the full description.
`404`/`410` for a removed ad → `{"error":"Job not found (removed or expired)","code":"NOT_FOUND"}`.

---

## Repair checklist

If this skill starts returning empty or malformed rows:

1. Does search still answer 200?
   ```bash
   curl -s -X POST -H 'Content-Type: application/json' \
     'https://www.job-room.ch/jobadservice/api/jobAdvertisements/_search?page=0&size=3&sort=date_desc' \
     -d '{"keywords":["Projektleiter"],"displayRestricted":false}' | head -c 300
   ```
2. Is the response still a bare array (not an envelope with `content[]`)?
3. Is `x-total-count` still sent? (`curl -D-` and grep)
4. Do titles still contain `<em>`? If the API stops highlighting, `cleanTitle` is harmless.
5. Are descriptions still backslash-escaped Markdown? If they switch to HTML,
   `htmlToText` already handles it and `unescapeMarkdown` becomes a no-op.
6. Are `cantonCodes` / `onlineSince` still honoured? Compare filtered vs unfiltered
   canton distributions — an unfiltered control run should show mixed cantons.
