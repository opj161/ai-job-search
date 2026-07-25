// ─────────────────────────────────────────────────────────────────────────────
// SHARED PORTAL-SKILL CORE — keep byte-identical across every *-search skill.
//
// Portal skills are deliberately self-contained (zero runtime dependencies, one
// directory to copy), so this block is duplicated rather than packaged. Keeping
// it identical everywhere means a fix here lands in the other skills as a clean
// `cp`, not a merge. Portal-specific parsing belongs in `helpers.ts`, never here.
//
// Canonical copy: .agents/skills/jobs-ch-search/cli/src/core.ts
// ─────────────────────────────────────────────────────────────────────────────

/** A single search result. Contract: id/title/company/location/date/url are
 *  always present; missing values are `null`, never omitted. */
export interface JobCard {
  id: string
  title: string
  company: string | null
  location: string | null
  date: string | null
  url: string
  [k: string]: unknown
}

/** Errors always go to stderr as {error, code}; stdout stays machine-readable. */
export function writeError(error: string, code: string): void {
  process.stderr.write(JSON.stringify({ error, code }) + "\n")
}

export const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"

export interface FetchOpts {
  method?: string
  body?: string
  headers?: Record<string, string>
  /** Minimum delay before the request fires (portals with a robots Crawl-delay). */
  politeDelayMs?: number
}

export interface FetchResult {
  text: string
  headers: Headers
  status: number
}

/**
 * Fetch with exponential backoff + jitter on 429/5xx. A 404/410 resolves with
 * an empty body and its status, so a removed posting degrades to "not found"
 * instead of crashing the run.
 */
export async function fetchRaw(url: string, opts: FetchOpts = {}): Promise<FetchResult> {
  if (opts.politeDelayMs) await sleep(opts.politeDelayMs)
  const maxRetries = 6
  let delay = 500
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const response = await fetch(url, {
      method: opts.method ?? "GET",
      body: opts.body,
      headers: {
        "User-Agent": UA,
        Accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
        "Accept-Language": "de-CH,de;q=0.9,en;q=0.8,fr;q=0.7",
        ...(opts.headers ?? {}),
      },
      redirect: "follow",
      signal: AbortSignal.timeout(20000),
    })
    if (response.status === 429 || response.status >= 500) {
      if (attempt === maxRetries) {
        throw new Error(`Request failed: ${response.status} ${response.statusText}`)
      }
      await sleep(delay + Math.floor(Math.random() * 500))
      delay = Math.min(delay * 2, 8000)
      continue
    }
    if (response.status === 404 || response.status === 410) {
      return { text: "", headers: response.headers, status: response.status }
    }
    if (!response.ok) {
      throw new Error(`Request failed: ${response.status} ${response.statusText}`)
    }
    return { text: await response.text(), headers: response.headers, status: response.status }
  }
  throw new Error("Request failed after max retries")
}

/** Body-only convenience wrapper. Returns "" on 404/410. */
export async function fetchText(url: string, opts: FetchOpts = {}): Promise<string> {
  return (await fetchRaw(url, opts)).text
}

function asJson<T>(text: string): T | null {
  if (!text) return null
  try {
    return JSON.parse(text) as T
  } catch {
    throw new Error(`Expected JSON but got ${text.slice(0, 80).replace(/\s+/g, " ")}…`)
  }
}

/** JSON variant of `fetchText`. Returns null on 404. */
export async function fetchJson<T>(url: string, opts: FetchOpts = {}): Promise<T | null> {
  const { text } = await fetchRaw(url, {
    ...opts,
    headers: { Accept: "application/json", ...(opts.headers ?? {}) },
  })
  return asJson<T>(text)
}

/** JSON plus response headers — for APIs that page via `x-total-count`/`link`. */
export async function fetchJsonWithHeaders<T>(
  url: string,
  opts: FetchOpts = {},
): Promise<{ data: T | null; headers: Headers }> {
  const { text, headers } = await fetchRaw(url, {
    ...opts,
    headers: { Accept: "application/json", ...(opts.headers ?? {}) },
  })
  return { data: asJson<T>(text), headers }
}

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

// ── text helpers ─────────────────────────────────────────────────────────────

function numericEntity(cp: number): string {
  return cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : ""
}

/** Decode named + numeric HTML entities. `&#x1F600;` style included. */
export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, d) => numericEntity(parseInt(d, 10)))
    .replace(/&#[xX]([0-9a-fA-F]+);/g, (_, h) => numericEntity(parseInt(h, 16)))
    // `&amp;` last, so "&amp;lt;" does not become "<".
    .replace(/&amp;/g, "&")
}

export function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, "").trim()
}

/**
 * Convert an HTML fragment to readable plain text, preserving paragraph and
 * list breaks. Used for description bodies, which arrive as HTML on every
 * Swiss portal.
 */
export function htmlToText(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<\s*(script|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
      .replace(/<\s*br\s*\/?\s*>/gi, "\n")
      .replace(/<\s*\/\s*(p|div|li|tr|h[1-6])\s*>/gi, "\n")
      .replace(/<\s*li[^>]*>/gi, "• ")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/[ \t ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

// ── schema.org JSON-LD ───────────────────────────────────────────────────────

/** Parse every <script type="application/ld+json"> block, skipping malformed ones. */
export function extractJsonLd(html: string): unknown[] {
  const out: unknown[] = []
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(html)) !== null) {
    try {
      out.push(JSON.parse(m[1].trim()))
    } catch {
      // A single malformed block must not sink the page.
    }
  }
  return out
}

/**
 * Find the schema.org JobPosting in a detail page. Handles bare objects,
 * arrays, and @graph containers. jobs.ch and jobscout24.ch both publish one,
 * which makes this far more durable than CSS-class scraping.
 */
export function findJobPosting(html: string): Record<string, unknown> | null {
  const seen: unknown[] = extractJsonLd(html)
  const walk = (node: unknown): Record<string, unknown> | null => {
    if (Array.isArray(node)) {
      for (const item of node) {
        const hit = walk(item)
        if (hit) return hit
      }
      return null
    }
    if (node && typeof node === "object") {
      const obj = node as Record<string, unknown>
      if (obj["@type"] === "JobPosting") return obj
      for (const key of ["@graph", "mainEntity", "itemListElement"]) {
        if (key in obj) {
          const hit = walk(obj[key])
          if (hit) return hit
        }
      }
    }
    return null
  }
  for (const block of seen) {
    const hit = walk(block)
    if (hit) return hit
  }
  return null
}

// ── CLI plumbing ─────────────────────────────────────────────────────────────

export interface Flags {
  _: string[]
  [k: string]: string | boolean | string[]
}

/** Minimal `--flag value` / `-f value` parser. Bare flags become `true`. */
export function parseFlags(argv: string[], alias: Record<string, string> = {}): Flags {
  const flags: Flags = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith("-") && a.length > 1) {
      const raw = a.replace(/^-+/, "")
      const key = alias[raw] ?? raw
      const next = argv[i + 1]
      // A negative number is a value, not the next flag.
      if (next === undefined || (next.startsWith("-") && !/^-\d/.test(next))) {
        flags[key] = true
      } else {
        flags[key] = next
        i++
      }
    } else {
      ;(flags._ as string[]).push(a)
    }
  }
  return flags
}

/** Validate an integer flag, reporting to stderr and returning null on failure. */
export function intFlag(
  flags: Flags,
  name: string,
  fallback?: number,
): number | null | undefined {
  const raw = flags[name]
  if (raw === undefined) return fallback
  const val = parseInt(raw as string, 10)
  if (isNaN(val)) {
    writeError(`--${name} must be a number, got "${String(raw)}"`, "BAD_ARG")
    return null
  }
  return val
}

export function strFlag(flags: Flags, name: string): string | undefined {
  const v = flags[name]
  return typeof v === "string" ? v : undefined
}

export type Format = "json" | "table" | "plain"

export function pickFormat(raw: string | undefined): Format {
  return raw === "table" || raw === "plain" ? raw : "json"
}

// ── output ───────────────────────────────────────────────────────────────────

export function renderTable(cards: JobCard[]): string {
  if (cards.length === 0) return "No results."
  const header =
    "ID".padEnd(14) +
    " " +
    "TITLE".padEnd(44) +
    " " +
    "COMPANY".padEnd(26) +
    " " +
    "LOCATION".padEnd(22) +
    " DATE"
  const rows = cards.map(
    (c) =>
      `${trunc(c.id, 14)} ${trunc(c.title, 44)} ${trunc(c.company ?? "—", 26)} ` +
      `${trunc(c.location ?? "—", 22)} ${(c.date ?? "—").slice(0, 10)}`,
  )
  return [header, "-".repeat(header.length), ...rows].join("\n")
}

export function renderPlain(cards: JobCard[]): string {
  if (cards.length === 0) return "No results."
  return cards
    .map(
      (c) =>
        `${c.title}\n  ${c.company ?? "—"} · ${c.location ?? "—"} · ${c.date ?? "—"}\n` +
        `  id: ${c.id}\n  ${c.url}`,
    )
    .join("\n\n")
}

function trunc(s: string, n: number): string {
  return (s.length > n ? s.slice(0, n - 1) + "…" : s).padEnd(n)
}

/** Emit a search result set in the requested format. */
export function emitSearch(
  cards: JobCard[],
  meta: Record<string, unknown>,
  format: Format,
): void {
  if (format === "table") process.stdout.write(renderTable(cards) + "\n")
  else if (format === "plain") process.stdout.write(renderPlain(cards) + "\n")
  else
    process.stdout.write(
      JSON.stringify({ meta: { count: cards.length, ...meta }, results: cards }, null, 2) + "\n",
    )
}

/** Wrap a command so any throw becomes the {error, code} contract, exit 1. */
export async function guard(code: string, fn: () => Promise<number>): Promise<number> {
  try {
    return await fn()
  } catch (e) {
    writeError(e instanceof Error ? e.message : String(e), code)
    return 1
  }
}
