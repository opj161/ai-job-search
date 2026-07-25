import { emitSearch, guard, type Format } from "../core.js"
import { PAGE_SIZE, ageInDays, searchJobs, type ZueriCard } from "../helpers.js"

export interface SearchOpts {
  query?: string
  location?: string
  jobage?: number
  page: number
  limit?: number
  format: Format
}

/**
 * zueri.jobs exposes no recency parameter, so --jobage filters the fetched page
 * on each job's `posted_at`. Postings with an unparseable date are dropped
 * rather than guessed at.
 */
export function filterByAge(
  cards: ZueriCard[],
  jobage: number | undefined,
  now: Date = new Date(),
): ZueriCard[] {
  if (jobage === undefined) return cards
  return cards.filter((c) => {
    const age = ageInDays(c.date, now)
    return age !== null && age <= jobage
  })
}

export async function runSearch(opts: SearchOpts): Promise<number> {
  return guard("SEARCH_FAILED", async () => {
    const cards = await searchJobs(opts)
    let results = filterByAge(cards, opts.jobage)
    const filteredOut = cards.length - results.length
    if (opts.limit !== undefined && opts.limit >= 0) results = results.slice(0, opts.limit)

    emitSearch(
      results,
      {
        page: opts.page,
        perPage: PAGE_SIZE,
        fetched: cards.length,
        ...(opts.jobage !== undefined ? { jobageFilteredOut: filteredOut } : {}),
      },
      opts.format,
    )
    return 0
  })
}
