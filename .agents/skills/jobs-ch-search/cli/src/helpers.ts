// Portal-specific parsing for jobs.ch — Switzerland's largest job board.
//
// Search uses the public JSON API backing the site's own result page.
// Detail uses the schema.org JobPosting JSON-LD embedded in the posting page,
// which is markedly more durable than scraping CSS classes.
//
// See ../../url-reference.md for the endpoint contract and field paths.

import {
  fetchJson,
  fetchText,
  findJobPosting,
  htmlToText,
  type JobCard,
} from "./core.js"

export const API_URL = "https://www.jobs.ch/api/v1/public/search"
export const DETAIL_BASE = "https://www.jobs.ch/en/vacancies/detail"

/** Hard API limit: rows=50 is rejected with HTTP 422. */
export const PAGE_SIZE = 20

export interface JobsChCard extends JobCard {
  /** Days since publication, straight from the API. Drives --jobage. */
  age: number | null
  workload: string | null
  description: string | null
}

export interface JobsChDetail extends JobsChCard {
  employmentType: string | null
  workHours: string | null
  industry: string | null
  applyUrl: string | null
}

interface ApiDoc {
  job_id?: string
  datapool_id?: string
  title?: string
  company_name?: string
  place?: string
  publication_date?: string
  preview?: string
  age?: number
  is_active?: boolean
  employment_grades?: number[]
  slug?: string
  _links?: Record<string, { href?: string }>
}

interface ApiResponse {
  documents?: ApiDoc[]
  total_hits?: number
  num_pages?: number
  current_page?: number
}

/**
 * `place` arrives in several shapes: "Zürich", "1401 Yverdon-les-Bains",
 * "Bern, Engehaldenstrasse". Drop a leading postal code and any street
 * suffix so the value is a place name a human (and a dedup key) can use.
 *
 * Note: the API's `regions[]` entries carry only numeric ids — there is no
 * region name to fall back to, so `place` is the only location source.
 */
export function normalizePlace(place: string | undefined): string | null {
  if (!place) return null
  let out = place.trim().replace(/^\d{4}\s+/, "")
  const comma = out.indexOf(",")
  if (comma > 0) out = out.slice(0, comma)
  return out.trim() || null
}

/** `[80, 85, 90, 95, 100]` → `"80–100%"`; `[100]` → `"100%"`. */
export function formatWorkload(grades: number[] | undefined): string | null {
  if (!grades || grades.length === 0) return null
  const min = Math.min(...grades)
  const max = Math.max(...grades)
  return min === max ? `${max}%` : `${min}–${max}%`
}

/**
 * Prefer the canonical URL the API hands us over rebuilding one from the slug
 * (the slug appends the job title after the UUID, which is easy to get wrong).
 */
export function pickUrl(doc: ApiDoc): string {
  const links = doc._links ?? {}
  for (const key of ["detail_de", "detail_en", "detail_fr"]) {
    const href = links[key]?.href
    if (href) return href
  }
  const id = doc.job_id ?? doc.datapool_id ?? ""
  return id ? `${DETAIL_BASE}/${id}/` : ""
}

export function toCard(doc: ApiDoc): JobsChCard | null {
  const id = doc.job_id ?? doc.datapool_id
  const title = (doc.title ?? "").trim()
  if (!id || !title) return null
  return {
    id,
    title,
    company: (doc.company_name ?? "").trim() || null,
    location: normalizePlace(doc.place),
    date: doc.publication_date ?? null,
    url: pickUrl(doc),
    age: typeof doc.age === "number" ? doc.age : null,
    workload: formatWorkload(doc.employment_grades),
    // The list endpoint returns a teaser only (~150 chars). Full text needs `detail`.
    description: (doc.preview ?? "").trim() || null,
  }
}

export interface SearchParams {
  query?: string
  location?: string
  page: number
  sort: string
}

export function buildSearchUrl(p: SearchParams): string {
  const params = new URLSearchParams()
  if (p.query) params.set("query", p.query)
  if (p.location) params.set("location", p.location)
  params.set("page", String(p.page))
  params.set("rows", String(PAGE_SIZE))
  params.set("sort", p.sort)
  // No trailing slash: `/search/` answers 301 and drops the query string.
  return `${API_URL}?${params.toString()}`
}

export interface SearchResult {
  cards: JobsChCard[]
  totalHits: number | null
  numPages: number | null
}

export async function searchJobs(p: SearchParams): Promise<SearchResult> {
  const data = await fetchJson<ApiResponse>(buildSearchUrl(p), {
    headers: { Referer: "https://www.jobs.ch/en/vacancies/" },
  })
  if (!data) return { cards: [], totalHits: 0, numPages: 0 }
  const cards = (data.documents ?? [])
    .filter((d) => d.is_active !== false)
    .map(toCard)
    .filter((c): c is JobsChCard => c !== null)
  return {
    cards,
    totalHits: data.total_hits ?? null,
    numPages: data.num_pages ?? null,
  }
}

/** Accept a bare UUID or any jobs.ch detail URL. */
export function normalizeId(input: string): string | null {
  const uuid = input.match(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i,
  )
  return uuid ? uuid[0] : null
}

function orgName(node: unknown): string | null {
  if (node && typeof node === "object") {
    const name = (node as Record<string, unknown>).name
    if (typeof name === "string" && name.trim()) return name.trim()
  }
  return null
}

function addressLocality(node: unknown): string | null {
  if (!node || typeof node !== "object") return null
  const place = Array.isArray(node) ? node[0] : node
  if (!place || typeof place !== "object") return null
  const address = (place as Record<string, unknown>).address
  if (!address || typeof address !== "object") return null
  const a = address as Record<string, unknown>
  for (const key of ["addressLocality", "addressRegion"]) {
    const v = a[key]
    // "CH - Zürich" → "Zürich"
    if (typeof v === "string" && v.trim()) return v.replace(/^CH\s*-\s*/, "").trim()
  }
  return null
}

function applyUrl(node: unknown): string | null {
  if (!node || typeof node !== "object") return null
  const target = (node as Record<string, unknown>).target
  if (!target || typeof target !== "object") return null
  const url = (target as Record<string, unknown>).urlTemplate
  return typeof url === "string" && url ? url : null
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null
}

export async function fetchDetail(id: string): Promise<JobsChDetail | null> {
  const url = `${DETAIL_BASE}/${id}/`
  const html = await fetchText(url)
  if (!html) return null

  const ld = findJobPosting(html)
  if (!ld) {
    // Fallback: the posting page still carries the description in a
    // data-cy anchor even when the JSON-LD block is missing.
    const m = html.match(
      /<[^>]+data-cy=["']vacancy-description["'][^>]*>([\s\S]*?)<\/(?:div|section|article)>/i,
    )
    if (!m) return null
    return {
      id,
      title: "",
      company: null,
      location: null,
      date: null,
      url,
      age: null,
      workload: null,
      description: htmlToText(m[1]) || null,
      employmentType: null,
      workHours: null,
      industry: null,
      applyUrl: null,
    }
  }

  const rawDesc = str(ld.description)
  return {
    id,
    title: str(ld.title) ?? "",
    company: orgName(ld.hiringOrganization),
    location: addressLocality(ld.jobLocation),
    date: str(ld.datePosted),
    url: str(ld.url) ?? url,
    age: null,
    workload: str(ld.workHours),
    description: rawDesc ? htmlToText(rawDesc) : null,
    employmentType: str(ld.employmentType),
    workHours: str(ld.workHours),
    industry: str(ld.industry),
    applyUrl: applyUrl(ld.potentialAction) ?? url,
  }
}
