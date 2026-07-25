// Portal-specific parsing for job-room.ch — the Swiss federal employment
// service (SECO / arbeit.swiss) public job-advertisement API.
//
// Unlike the scraped boards, this is a JSON service end to end: search POSTs a
// filter document and returns full descriptions inline, and detail is a plain
// GET by id. No HTML parsing is involved anywhere.
//
// See ../../url-reference.md for the endpoint contract and field paths.

import {
  fetchJson,
  fetchJsonWithHeaders,
  htmlToText,
  stripTags,
  type JobCard,
} from "./core.js"

const API_BASE = "https://www.job-room.ch/jobadservice/api/jobAdvertisements"
export const SEARCH_URL = `${API_BASE}/_search`
export const DETAIL_API = API_BASE
export const UI_BASE = "https://www.job-room.ch/job-search"

export interface JobRoomCard extends JobCard {
  canton: string | null
  deadline: string | null
  workload: string | null
  permanent: boolean | null
  description: string | null
  /** Where the ad was originally published (often jobs.ch). */
  externalUrl: string | null
}

export interface JobRoomDetail extends JobRoomCard {
  contactName: string | null
  contactEmail: string | null
  contactPhone: string | null
  applyEmail: string | null
  applyUrl: string | null
  applyPhone: string | null
}

// ── API shapes (only the fields this skill reads) ────────────────────────────

interface RawDescription {
  languageIsoCode?: string
  title?: string
  description?: string
}

interface RawContent {
  jobDescriptions?: RawDescription[]
  company?: { name?: string; city?: string; countryIsoCode?: string }
  location?: { city?: string; cantonCode?: string; remarks?: string }
  employment?: {
    permanent?: boolean | null
    workloadPercentageMin?: string | number
    workloadPercentageMax?: string | number
  }
  publicContact?: {
    firstName?: string
    lastName?: string
    email?: string
    phone?: string
  }
  applyChannel?: {
    emailAddress?: string
    formUrl?: string
    phoneNumber?: string
    rawPostAddress?: string
  }
  externalUrl?: string
}

interface RawAd {
  id?: string
  createdTime?: string
  jobContent?: RawContent
  publication?: { startDate?: string; endDate?: string }
}

/** Search returns a bare array of `{ jobAdvertisement }` envelopes. */
interface SearchEnvelope {
  jobAdvertisement?: RawAd
}

// ── mapping ──────────────────────────────────────────────────────────────────

/**
 * Titles come back with the matched keyword wrapped in `<em>` highlight tags
 * (e.g. `"<em>Projektleiter</em> Marketing"`). Strip them or every result
 * carries markup into the CV/cover-letter pipeline.
 */
export function cleanTitle(raw: string | undefined): string {
  return stripTags(raw ?? "").replace(/\s+/g, " ").trim()
}

/**
 * Descriptions are Markdown, so punctuation arrives backslash-escaped
 * (`Pfenninger \& Partner`, `Heizung\- Lüftung`). Undo those escapes; leave a
 * literal `\\` as a single backslash. Without this, every description carries
 * stray backslashes into the CV/cover-letter pipeline.
 */
export function unescapeMarkdown(text: string): string {
  return text.replace(/\\([\\`*_{}\[\]()#+\-.!&<>|~"'])/g, "$1")
}

/** Prefer a description in `lang`, else the first one present. */
export function pickDescription(
  descriptions: RawDescription[] | undefined,
  lang?: string,
): RawDescription | null {
  if (!descriptions || descriptions.length === 0) return null
  if (lang) {
    const match = descriptions.find(
      (d) => (d.languageIsoCode ?? "").toLowerCase() === lang.toLowerCase(),
    )
    if (match) return match
  }
  return descriptions[0]
}

export function formatWorkload(employment: RawContent["employment"]): string | null {
  if (!employment) return null
  const min = Number(employment.workloadPercentageMin)
  const max = Number(employment.workloadPercentageMax)
  if (!isFinite(min) && !isFinite(max)) return null
  if (!isFinite(min)) return `${max}%`
  if (!isFinite(max)) return `${min}%`
  return min === max ? `${max}%` : `${min}–${max}%`
}

/**
 * `publicationStartDate` at the top level is always null in practice; the real
 * value lives in `publication.startDate`. `createdTime` is the last resort.
 */
export function pickDate(ad: RawAd): string | null {
  const start = ad.publication?.startDate
  if (start) return start
  const created = ad.createdTime
  return created ? created.slice(0, 10) : null
}

export function toCard(ad: RawAd | undefined, lang?: string): JobRoomCard | null {
  if (!ad?.id) return null
  const content = ad.jobContent ?? {}
  const desc = pickDescription(content.jobDescriptions, lang)
  const title = cleanTitle(desc?.title)
  if (!title) return null

  const city = content.location?.city?.trim() || null
  const canton = content.location?.cantonCode?.trim() || null

  return {
    id: ad.id,
    title,
    company: content.company?.name?.trim() || null,
    location: city && canton ? `${city} (${canton})` : (city ?? canton),
    date: pickDate(ad),
    url: `${UI_BASE}/${ad.id}`,
    canton,
    deadline: ad.publication?.endDate ?? null,
    workload: formatWorkload(content.employment),
    permanent: content.employment?.permanent ?? null,
    // Search returns a ~300-char teaser; `detail` returns the full text
    // (measured: 316 vs 3475 chars on the same ad).
    description: desc?.description ? unescapeMarkdown(htmlToText(desc.description)) : null,
    externalUrl: content.externalUrl?.trim() || null,
  }
}

export function toDetail(ad: RawAd | undefined, lang?: string): JobRoomDetail | null {
  const card = toCard(ad, lang)
  if (!card || !ad) return null
  const content = ad.jobContent ?? {}
  const contact = content.publicContact ?? {}
  const apply = content.applyChannel ?? {}
  const name = [contact.firstName, contact.lastName].filter(Boolean).join(" ").trim()
  return {
    ...card,
    contactName: name || null,
    contactEmail: contact.email?.trim() || null,
    contactPhone: contact.phone?.trim() || null,
    applyEmail: apply.emailAddress?.trim() || null,
    applyUrl: apply.formUrl?.trim() || content.externalUrl?.trim() || null,
    applyPhone: apply.phoneNumber?.trim() || null,
  }
}

// ── requests ─────────────────────────────────────────────────────────────────

export interface SearchParams {
  query?: string
  cantons?: string[]
  jobage?: number
  page: number
  size: number
  sort: "date_desc" | "date_asc"
  permanent?: boolean
  workloadMin?: number
  workloadMax?: number
  lang?: string
}

/** Build the POST filter document. Omitted keys mean "no constraint". */
export function buildBody(p: SearchParams): string {
  const body: Record<string, unknown> = { displayRestricted: false }
  if (p.query) {
    // Whitespace-separated terms are sent as separate keywords.
    body.keywords = p.query.split(/\s+/).filter(Boolean)
  }
  if (p.cantons && p.cantons.length > 0) body.cantonCodes = p.cantons
  if (p.jobage !== undefined) body.onlineSince = p.jobage
  if (p.permanent !== undefined) body.permanent = p.permanent
  if (p.workloadMin !== undefined) body.workloadPercentageMin = p.workloadMin
  if (p.workloadMax !== undefined) body.workloadPercentageMax = p.workloadMax
  return JSON.stringify(body)
}

export function buildSearchUrl(p: SearchParams): string {
  const params = new URLSearchParams({
    // The API is 0-indexed; the CLI contract is 1-indexed.
    page: String(Math.max(0, p.page - 1)),
    size: String(p.size),
    sort: p.sort,
  })
  return `${SEARCH_URL}?${params.toString()}`
}

export interface SearchResult {
  cards: JobRoomCard[]
  totalCount: number | null
}

export async function searchJobs(p: SearchParams): Promise<SearchResult> {
  const { data, headers } = await fetchJsonWithHeaders<SearchEnvelope[]>(
    buildSearchUrl(p),
    {
      method: "POST",
      body: buildBody(p),
      headers: { "Content-Type": "application/json" },
    },
  )
  const cards = (data ?? [])
    .map((e) => toCard(e.jobAdvertisement, p.lang))
    .filter((c): c is JobRoomCard => c !== null)
  const raw = headers.get("x-total-count")
  const totalCount = raw !== null && /^\d+$/.test(raw) ? parseInt(raw, 10) : null
  return { cards, totalCount }
}

/** Accept a bare UUID or a job-room.ch URL containing one. */
export function normalizeId(input: string): string | null {
  const uuid = input.match(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i,
  )
  return uuid ? uuid[0] : null
}

export async function fetchDetail(id: string, lang?: string): Promise<JobRoomDetail | null> {
  // Detail is a plain GET returning the same ad object the search embeds.
  const ad = await fetchJson<RawAd>(`${DETAIL_API}/${id}`)
  if (!ad) return null
  return toDetail(ad, lang)
}
