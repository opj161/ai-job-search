import { emitSearch, guard, type Format } from "../core.js"
import { PAGE_SIZE, enrichCards, searchJobs, type JobScout24Card } from "../helpers.js"

export interface SearchOpts {
  query?: string
  jobage?: number
  page: number
  limit?: number
  enrich: boolean
  format: Format
}

/**
 * Filters on the approximate age derived from each card's relative label
 * ("New", "2 d", "1 w") — no extra requests. Cards with an unrecognised label
 * are dropped rather than guessed at.
 */
export function filterByAge(
  cards: JobScout24Card[],
  jobage: number | undefined,
): JobScout24Card[] {
  if (jobage === undefined) return cards
  return cards.filter((c) => c.ageDays !== null && c.ageDays <= jobage)
}

export async function runSearch(opts: SearchOpts): Promise<number> {
  return guard("SEARCH_FAILED", async () => {
    const { cards, totalPages } = await searchJobs(opts)

    let results = filterByAge(cards, opts.jobage)
    const filteredOut = cards.length - results.length
    // Cap BEFORE enriching so --enrich costs at most --limit requests.
    if (opts.limit !== undefined && opts.limit >= 0) results = results.slice(0, opts.limit)
    if (opts.enrich && results.length > 0) results = await enrichCards(results)

    emitSearch(
      results,
      {
        page: opts.page,
        perPage: PAGE_SIZE,
        totalPages,
        fetched: cards.length,
        enriched: opts.enrich,
        ...(opts.jobage !== undefined ? { jobageFilteredOut: filteredOut } : {}),
      },
      opts.format,
    )
    return 0
  })
}
