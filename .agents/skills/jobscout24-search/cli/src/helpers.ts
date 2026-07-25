// Portal-specific parsing for JobScout24.ch — part of the JobCloud group and
// the second-largest Swiss general job board.
//
// COST NOTE: the search page carries title, company, location and a *relative*
// posting age ("New", "2 d", "1 w") on every card, so an ordinary search is a
// single request. Only the exact date and the full description require a
// per-result detail fetch, which is therefore opt-in via --enrich rather than
// mandatory. (Fetching detail for every hit is what makes the equivalent
// scraper in swiss-job-hunter take ~84s for 5 jobs.)
//
// See ../../url-reference.md for the parsing anchors.

import {
  decodeHtmlEntities,
  fetchText,
  findJobPosting,
  htmlToText,
  stripTags,
  type JobCard,
} from "./core.js"

export const BASE_URL = "https://www.jobscout24.ch"
export const SEARCH_URL = `${BASE_URL}/en/jobs/`

/** 20 organic postings per page, plus up to ~6 sponsored top/bottom listings. */
export const PAGE_SIZE = 20

/** Kept modest deliberately: --enrich issues one request per result. */
export const ENRICH_DELAY_MS = 700

export interface JobScout24Card extends JobCard {
  /** Approximate days since posting, derived from the card's relative label. */
  ageDays: number | null
  /** The raw relative label as shown on the card, e.g. "New", "2 d", "1 w". */
  ageLabel: string | null
  /** Paid top/bottom listing — injected regardless of query and location. */
  sponsored: boolean
  description: string | null
}

export interface JobScout24Detail extends JobScout24Card {
  employmentType: string | null
  industry: string | null
  salary: string | null
}

// ── relative dates ───────────────────────────────────────────────────────────

/**
 * Cards show a relative age rather than a date: "New", "1 d", "2 w", "3 m".
 * Convert to approximate days so `--jobage` can filter without any extra
 * requests. Returns null for an unrecognised label rather than guessing.
 */
export function parseAgeLabel(label: string | null | undefined): number | null {
  if (!label) return null
  const s = label.trim().toLowerCase()
  if (!s) return null
  if (s === "new" || s === "neu" || s === "nouveau") return 0
  // Labels may carry a "+" suffix meaning "at least", e.g. "1+m".
  const m = s.match(/^(\d+)\s*\+?\s*([dwmyhj]|std|min)/)
  if (!m) return null
  const n = parseInt(m[1], 10)
  if (!isFinite(n)) return null
  switch (m[2]) {
    case "h":
    case "std":
    case "min":
      return 0
    case "d":
    case "j": // French "jour", German "Tag" renders as d/j depending on locale
      return n
    case "w":
      return n * 7
    case "m":
      return n * 30
    case "y":
      return n * 365
    default:
      return null
  }
}

/** Approximate ISO date implied by an age in days. */
export function isoFromAge(days: number | null, now: Date = new Date()): string | null {
  if (days === null) return null
  const d = new Date(now.getTime() - days * 86_400_000)
  return d.toISOString().slice(0, 10)
}

// ── search-page parsing ──────────────────────────────────────────────────────

function clean(raw: string): string {
  return decodeHtmlEntities(stripTags(raw)).replace(/\s+/g, " ").trim()
}

/**
 * Split the results page into per-card chunks and parse each independently, so
 * one malformed card cannot break the batch.
 *
 * ⚠️ Chunks are delimited by the *start* of the next card, not by `</li>`: each
 * card contains nested `<li>` elements (the job-tags list), so matching up to
 * the first `</li>` truncates the chunk before `<p class="job-date">` and
 * silently loses every date.
 */
export function splitCards(html: string): string[] {
  const marker = /<li class="job-list-item/g
  const starts: number[] = []
  let m: RegExpExecArray | null
  while ((m = marker.exec(html)) !== null) starts.push(m.index)
  return starts.map((start, i) => html.slice(start, starts[i + 1] ?? html.length))
}

export function parseCards(html: string, now: Date = new Date()): JobScout24Card[] {
  const out: JobScout24Card[] = []
  // The same paid ad is often rendered as both a top- and a bottom-listing on
  // one page; keep the first occurrence only.
  const seen = new Set<string>()

  for (const chunk of splitCards(html)) {
    const urlMatch = chunk.match(/data-job-detail-url="([^"]+)"/)
    if (!urlMatch) continue
    const path = decodeHtmlEntities(urlMatch[1])
    const uuid = path.match(
      /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i,
    )?.[0]
    if (!uuid || seen.has(uuid)) continue
    seen.add(uuid)

    // Prefer the anchor's title attribute; fall back to its text content.
    const titleAttr = chunk.match(/class="job-link-detail job-title"[^>]*title="([^"]*)"/)
    const titleText = chunk.match(
      /<a[^>]*class="job-link-detail job-title"[^>]*>([\s\S]*?)<\/a>/,
    )
    const title = clean(titleAttr?.[1] ?? titleText?.[1] ?? "")
    if (!title) continue

    // <p class="job-attributes"><span>Company</span>, <span>City</span></p>
    const attrs = chunk.match(/<p class="job-attributes">([\s\S]*?)<\/p>/)
    const spans = attrs ? [...attrs[1].matchAll(/<span[^>]*>([\s\S]*?)<\/span>/g)] : []
    const parts = spans.map((s) => clean(s[1])).filter(Boolean)

    const ageLabel = clean(chunk.match(/class="job-date">([\s\S]*?)<\/p>/)?.[1] ?? "") || null
    const ageDays = parseAgeLabel(ageLabel)

    // Paid top/bottom listings are injected regardless of the query and ignore
    // the location filter — flag them rather than silently mixing them in.
    const source = chunk.match(/data-view-source="([^"]*)"/)?.[1] ?? null
    const sponsored = source === "toplisting" || source === "bottomlisting"

    out.push({
      id: uuid,
      title,
      company: parts[0] ?? null,
      location: parts[1] ?? null,
      // Approximate — derived from the relative label. `detail` has the exact date.
      date: isoFromAge(ageDays, now),
      url: `${BASE_URL}${path.startsWith("/") ? "" : "/"}${path}`,
      ageDays,
      ageLabel,
      sponsored,
      description: null,
    })
  }
  return out
}

/** "Page 1 / 100" in the pagination block. */
export function parseTotalPages(html: string): number | null {
  const m = html.match(/Page\s+\d+\s*\/\s*(\d+)/i)
  return m ? parseInt(m[1], 10) : null
}

export interface SearchParams {
  query?: string
  page: number
}

/**
 * Keywords go in the URL *path*, lowercased and hyphenated:
 *   "Digitale Transformation" → /en/jobs/digitale-transformation/
 * Umlauts are preserved (the site routes them fine) but everything that would
 * break a path segment is stripped.
 */
export function slugifyQuery(query: string): string {
  return query
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
}

/**
 * ⚠️ Two traps, both of which the equivalent scraper in swiss-job-hunter falls into:
 *
 *  1. `?q=<keywords>` is **silently ignored**. "Nachhaltigkeit", "Python", "Koch"
 *     and an empty query all return the same generic unfiltered listing — so a
 *     scraper using it looks healthy while returning results unrelated to the
 *     search. Keywords must go in the path instead.
 *  2. The pagination param is `p`, not `page`. `page` is ignored and re-returns
 *     page 1, which is why consecutive "pages" overlap heavily.
 */
export function buildSearchUrl(p: SearchParams): string {
  const slug = p.query ? slugifyQuery(p.query) : ""
  const base = slug ? `${SEARCH_URL}${slug}/` : SEARCH_URL
  return p.page > 1 ? `${base}?p=${p.page}` : base
}

export interface SearchResult {
  cards: JobScout24Card[]
  totalPages: number | null
}

export async function searchJobs(p: SearchParams): Promise<SearchResult> {
  const html = await fetchText(buildSearchUrl(p))
  if (!html) return { cards: [], totalPages: null }
  return { cards: parseCards(html), totalPages: parseTotalPages(html) }
}

// ── detail ───────────────────────────────────────────────────────────────────

export function normalizeId(input: string): string | null {
  const uuid = input.match(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i,
  )
  return uuid ? uuid[0] : null
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null
}

function orgName(node: unknown): string | null {
  if (node && typeof node === "object") return str((node as Record<string, unknown>).name)
  return null
}

function locality(node: unknown): string | null {
  if (!node || typeof node !== "object") return null
  const place = Array.isArray(node) ? node[0] : node
  if (!place || typeof place !== "object") return null
  const address = (place as Record<string, unknown>).address
  if (!address || typeof address !== "object") return null
  const a = address as Record<string, unknown>
  return str(a.addressLocality) ?? str(a.addressRegion)
}

function salary(node: unknown): string | null {
  if (!node || typeof node !== "object") return null
  const s = node as Record<string, unknown>
  const value = s.value
  if (!value || typeof value !== "object") return null
  const v = value as Record<string, unknown>
  const min = v.minValue
  const max = v.maxValue
  const currency = str(s.currency) ?? "CHF"
  if (min === undefined && max === undefined) return null
  return `${currency} ${min ?? "?"}–${max ?? "?"}`
}

function employmentType(node: unknown): string | null {
  if (Array.isArray(node)) return node.filter((x) => typeof x === "string").join(", ") || null
  return str(node)
}

export async function fetchDetail(id: string): Promise<JobScout24Detail | null> {
  const url = `${BASE_URL}/en/job/${id}/`
  const html = await fetchText(url)
  if (!html) return null

  const ld = findJobPosting(html)
  if (!ld) return null

  const date = str(ld.datePosted)
  const rawDesc = str(ld.description)
  return {
    id,
    title: stripTags(str(ld.title) ?? ""),
    company: orgName(ld.hiringOrganization),
    location: locality(ld.jobLocation),
    date: date ? date.slice(0, 10) : null,
    url: str(ld.url) ?? url,
    ageDays: null,
    ageLabel: null,
    sponsored: false,
    description: rawDesc ? htmlToText(rawDesc) : null,
    employmentType: employmentType(ld.employmentType),
    industry: str(ld.industry),
    salary: salary(ld.baseSalary),
  }
}

/**
 * Fill in exact dates and full descriptions for cards already found by search.
 * One request per card, so this is opt-in (`--enrich`) and rate-limited.
 */
export async function enrichCards(
  cards: JobScout24Card[],
  delayMs = ENRICH_DELAY_MS,
): Promise<JobScout24Card[]> {
  const out: JobScout24Card[] = []
  for (const card of cards) {
    try {
      const detail = await fetchDetail(card.id)
      out.push(
        detail
          ? {
              ...card,
              // Exact values win; keep the card's value when detail omits one.
              date: detail.date ?? card.date,
              company: detail.company ?? card.company,
              location: detail.location ?? card.location,
              description: detail.description,
            }
          : card,
      )
    } catch {
      // A single failed enrich must not sink the batch.
      out.push(card)
    }
    if (delayMs > 0) await new Promise((r) => setTimeout(r, delayMs))
  }
  return out
}
