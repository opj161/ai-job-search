// Portal-specific parsing for zueri.jobs — a Zürich-focused job board
// (a JBoard tenant), which makes almost every hit commutable by construction.
//
// PARSING STRATEGY: the results page hydrates its list from a JavaScript blob
//   window.jobsList = window.jobsList.concat([{...}, ...])
// carrying complete job objects — id, title, employer, location, posted_at and
// the full description HTML. Reading that blob is both simpler and far richer
// than scraping the rendered cards: the DOM route loses the posting date and
// the description entirely, and its visible "location" is a category tag
// ("💼 Jobs in Zürich"), not a place.
//
// Detail pages carry a standard schema.org JobPosting, handled via core.
//
// See ../../url-reference.md for the parsing anchors.

import {
  fetchText,
  findJobPosting,
  htmlToText,
  stripTags,
  type JobCard,
} from "./core.js"

export const BASE_URL = "https://www.zueri.jobs"
export const SEARCH_URL = `${BASE_URL}/jobs`

/** robots.txt sets `Crawl-delay: 1` — honoured on every request. */
export const CRAWL_DELAY_MS = 1100

/** Cards rendered per results page. */
export const PAGE_SIZE = 50

export interface ZueriCard extends JobCard {
  deadline: string | null
  employmentType: string | null
  category: string | null
  remote: boolean | null
  salary: string | null
  description: string | null
}

export interface ZueriDetail extends ZueriCard {
  applyUrl: string | null
}

// ── the embedded JS blob ─────────────────────────────────────────────────────

const BLOB_MARKER = "window.jobsList = window.jobsList.concat("

/**
 * Extract every `window.jobsList.concat([...])` array from the page and merge
 * them. Scans with a string-aware brace/bracket matcher rather than a regex so
 * that braces inside description text cannot terminate the match early.
 */
export function extractJobsList(html: string): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = []
  let from = 0
  for (;;) {
    const marker = html.indexOf(BLOB_MARKER, from)
    if (marker === -1) break
    const start = html.indexOf("[", marker + BLOB_MARKER.length - 1)
    if (start === -1) break
    const end = matchBracket(html, start)
    from = marker + BLOB_MARKER.length
    if (end === -1) continue
    try {
      const arr = JSON.parse(html.slice(start, end))
      if (Array.isArray(arr)) {
        for (const item of arr) {
          if (item && typeof item === "object") out.push(item as Record<string, unknown>)
        }
      }
    } catch {
      // One unparseable block must not sink the page.
    }
  }
  return out
}

/** Index just past the bracket/brace that closes the one at `start`. */
function matchBracket(s: string, start: number): number {
  let depth = 0
  let inStr = false
  let esc = false
  for (let i = start; i < s.length; i++) {
    const c = s[i]
    if (inStr) {
      if (esc) esc = false
      else if (c === "\\") esc = true
      else if (c === '"') inStr = false
      continue
    }
    if (c === '"') inStr = true
    else if (c === "[" || c === "{") depth++
    else if (c === "]" || c === "}") {
      depth--
      if (depth === 0) return i + 1
    }
  }
  return -1
}

// ── mapping ──────────────────────────────────────────────────────────────────

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null
}

function nested(obj: Record<string, unknown>, key: string, sub: string): string | null {
  const child = obj[key]
  if (child && typeof child === "object") {
    return str((child as Record<string, unknown>)[sub])
  }
  return null
}

/**
 * `location` arrives as "Zürich, Kanton Zürich, Schweiz". Keep the city, which
 * is what the rest of the pipeline compares against a commute radius.
 */
export function normalizeLocation(raw: unknown): string | null {
  const s = str(raw)
  if (!s) return null
  return s.split(",")[0].trim() || null
}

/**
 * Taxonomy labels are stored with a decorative emoji prefix
 * ("💻 Informatik", "🕗 Teilzeit/Vollzeit"). Strip leading non-letter symbols
 * so downstream matching sees plain words. This is the same emoji noise that
 * ends up in the rendered cards' location tag.
 */
export function stripEmojiPrefix(raw: string | null): string | null {
  if (!raw) return null
  const cleaned = raw.replace(/^[^\p{L}\p{N}]+/u, "").trim()
  return cleaned || null
}

/**
 * `apply_by` is an application-mode enum ("by_link"), not a date — emitting it
 * as a deadline would put junk in the deadline column. Accept only a real date.
 */
export function asIsoDate(raw: string | null): string | null {
  if (!raw) return null
  const m = raw.match(/^(\d{4}-\d{2}-\d{2})/)
  return m ? m[1] : null
}

export function formatSalary(job: Record<string, unknown>): string | null {
  const min = Number(job.min_compensation)
  const max = Number(job.max_compensation)
  const currency = str(job.compensation_currency) ?? "CHF"
  const unit = str(job.compensation_time_frame)
  const valid = (n: number) => isFinite(n) && n > 0
  if (!valid(min) && !valid(max)) return null
  const range = valid(min) && valid(max) && min !== max ? `${min}–${max}` : `${valid(max) ? max : min}`
  return `${currency} ${range}${unit ? ` / ${unit}` : ""}`
}

export function toCard(job: Record<string, unknown>): ZueriCard | null {
  const rawId = job.id
  const id = typeof rawId === "number" ? String(rawId) : str(rawId)
  const title = stripTags(str(job.title) ?? "").trim()
  if (!id || !title) return null

  const path = str(job.job_details_path)
  const posted = str(job.posted_at)
  const rawDesc = str(job.description)

  return {
    id,
    title,
    company: nested(job, "employer", "name"),
    // The real place — NOT the "💼 Jobs in Zürich" tag shown on the card.
    location: normalizeLocation(job.location),
    date: posted ? posted.slice(0, 10) : null,
    url: path ? `${BASE_URL}${path.startsWith("/") ? "" : "/"}${path}` : `${SEARCH_URL}`,
    deadline: asIsoDate(str(job.apply_by)),
    employmentType: stripEmojiPrefix(nested(job, "job_type", "title")),
    category: stripEmojiPrefix(nested(job, "category", "name")),
    remote: typeof job.remote === "boolean" ? job.remote : null,
    salary: formatSalary(job),
    // ⭐ Full description ships with the results page — no detail fetch needed.
    description: rawDesc ? htmlToText(rawDesc) : null,
  }
}

// ── search ───────────────────────────────────────────────────────────────────

export interface SearchParams {
  query?: string
  location?: string
  page: number
}

export function buildSearchUrl(p: SearchParams): string {
  const params = new URLSearchParams()
  if (p.query) params.set("q", p.query)
  if (p.location) params.set("l", p.location)
  if (p.page > 1) params.set("page", String(p.page))
  const qs = params.toString()
  return qs ? `${SEARCH_URL}?${qs}` : SEARCH_URL
}

export async function searchJobs(p: SearchParams): Promise<ZueriCard[]> {
  const html = await fetchText(buildSearchUrl(p), { politeDelayMs: CRAWL_DELAY_MS })
  if (!html) return []
  return extractJobsList(html)
    .map(toCard)
    .filter((c): c is ZueriCard => c !== null)
}

/** Days between `date` (YYYY-MM-DD) and now, or null if unparseable. */
export function ageInDays(date: string | null, now: Date = new Date()): number | null {
  if (!date) return null
  const t = Date.parse(date)
  if (isNaN(t)) return null
  return Math.floor((now.getTime() - t) / 86_400_000)
}

// ── detail ───────────────────────────────────────────────────────────────────

/**
 * zueri.jobs detail URLs need the full `<id>-<slug>` path — a bare numeric id
 * returns 404 — so accept a full URL or that path, and say so when given only
 * an id.
 */
export function normalizeDetailPath(input: string): string | null {
  const trimmed = input.trim()
  const fromUrl = trimmed.match(/zueri\.jobs\/jobs\/(\d+-[^/?#]+)/i)
  if (fromUrl) return fromUrl[1]
  const bare = trimmed.replace(/^\/?jobs\//, "")
  if (/^\d+-[^/?#]+$/.test(bare)) return bare
  return null
}

export async function fetchDetail(path: string): Promise<ZueriDetail | null> {
  const url = `${SEARCH_URL}/${path}`
  const html = await fetchText(url, { politeDelayMs: CRAWL_DELAY_MS })
  if (!html) return null

  const id = path.split("-")[0]

  // The detail page's jobsList blob holds *related* postings, not this one, so
  // schema.org JSON-LD is the primary source here. The blob lookup stays as a
  // cheap guard in case the portal starts embedding the current job too.
  const fromBlob = extractJobsList(html).find((j) => String(j.id) === id)
  if (fromBlob) {
    const card = toCard(fromBlob)
    if (card) return { ...card, url, applyUrl: url }
  }

  const ld = findJobPosting(html)
  if (!ld) return null
  const desc = typeof ld.description === "string" ? ld.description : null
  const org = ld.hiringOrganization
  return {
    id,
    title: typeof ld.title === "string" ? stripTags(ld.title) : "",
    company:
      org && typeof org === "object" ? str((org as Record<string, unknown>).name) : null,
    location: jsonLdLocality(ld.jobLocation),
    date: typeof ld.datePosted === "string" ? ld.datePosted.slice(0, 10) : null,
    url,
    deadline: typeof ld.validThrough === "string" ? asIsoDate(ld.validThrough) : null,
    employmentType: typeof ld.employmentType === "string" ? ld.employmentType : null,
    category: null,
    remote: null,
    salary: null,
    description: desc ? htmlToText(desc) : null,
    applyUrl: url,
  }
}

/** `jobLocation.address.addressLocality` from a schema.org JobPosting. */
export function jsonLdLocality(node: unknown): string | null {
  if (!node || typeof node !== "object") return null
  const place = Array.isArray(node) ? node[0] : node
  if (!place || typeof place !== "object") return null
  const address = (place as Record<string, unknown>).address
  if (!address || typeof address !== "object") return null
  const a = address as Record<string, unknown>
  return str(a.addressLocality) ?? str(a.addressRegion)
}
