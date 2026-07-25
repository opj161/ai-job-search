import { emitSearch, guard, type Format } from "../core.js"
import { searchJobs, type SearchParams } from "../helpers.js"

export interface SearchOpts extends SearchParams {
  limit?: number
  format: Format
}

export async function runSearch(opts: SearchOpts): Promise<number> {
  return guard("SEARCH_FAILED", async () => {
    const { cards, totalCount } = await searchJobs(opts)
    const results =
      opts.limit !== undefined && opts.limit >= 0 ? cards.slice(0, opts.limit) : cards

    emitSearch(
      results,
      {
        page: opts.page,
        perPage: opts.size,
        totalCount,
        ...(opts.cantons && opts.cantons.length > 0 ? { cantons: opts.cantons } : {}),
        ...(opts.jobage !== undefined ? { onlineSinceDays: opts.jobage } : {}),
      },
      opts.format,
    )
    return 0
  })
}
