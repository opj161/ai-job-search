import { emitSearch, guard, type Format } from "../core.js"
import { PAGE_SIZE, searchJobs, type JobsChCard } from "../helpers.js"

export interface SearchOpts {
  query?: string
  location?: string
  jobage?: number
  page: number
  sort: string
  limit?: number
  format: Format
}

/**
 * jobs.ch has no server-side recency parameter — `publication_date` is accepted
 * and silently ignored (verified: identical total_hits with and without it).
 * Each document does carry `age` in days, so --jobage filters client-side.
 * Pair it with --sort date, or a relevance-sorted page may hold few fresh rows.
 */
export function filterByAge(cards: JobsChCard[], jobage: number | undefined): JobsChCard[] {
  if (jobage === undefined) return cards
  return cards.filter((c) => c.age !== null && c.age <= jobage)
}

export async function runSearch(opts: SearchOpts): Promise<number> {
  return guard("SEARCH_FAILED", async () => {
    const { cards, totalHits, numPages } = await searchJobs({
      query: opts.query,
      location: opts.location,
      page: opts.page,
      sort: opts.sort,
    })

    let results = filterByAge(cards, opts.jobage)
    const filteredOut = cards.length - results.length
    if (opts.limit !== undefined && opts.limit >= 0) results = results.slice(0, opts.limit)

    emitSearch(results, {
      page: opts.page,
      perPage: PAGE_SIZE,
      totalHits,
      numPages,
      ...(opts.jobage !== undefined ? { jobageFilteredOut: filteredOut } : {}),
    }, opts.format)
    return 0
  })
}
