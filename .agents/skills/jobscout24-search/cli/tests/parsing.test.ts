import { describe, expect, test } from "bun:test"
import {
  buildSearchUrl,
  isoFromAge,
  normalizeId,
  parseAgeLabel,
  parseCards,
  parseTotalPages,
  slugifyQuery,
  splitCards,
} from "../src/helpers.js"
import { filterByAge } from "../src/commands/search.js"

describe("buildSearchUrl", () => {
  test("puts keywords in the PATH — ?q= is ignored by the portal", () => {
    expect(buildSearchUrl({ query: "Nachhaltigkeit", page: 1 })).toBe(
      "https://www.jobscout24.ch/en/jobs/nachhaltigkeit/",
    )
  })
  test("hyphenates a multi-word query", () => {
    expect(buildSearchUrl({ query: "Digitale Transformation", page: 1 })).toContain(
      "/jobs/digitale-transformation/",
    )
  })
  test("paginates with `p`, not `page`", () => {
    const url = buildSearchUrl({ query: "esg", page: 3 })
    expect(url).toContain("?p=3")
    expect(url).not.toContain("page=")
  })
  test("omits the page param on page 1", () => {
    expect(buildSearchUrl({ query: "esg", page: 1 })).not.toContain("p=")
  })
})

describe("slugifyQuery", () => {
  test("lowercases and hyphenates", () => {
    expect(slugifyQuery("Digitale Transformation")).toBe("digitale-transformation")
  })
  test("preserves umlauts", () => {
    expect(slugifyQuery("Nachhaltigkeit Zürich")).toBe("nachhaltigkeit-zürich")
  })
  test("strips punctuation and edge hyphens", () => {
    expect(slugifyQuery("  C++ / Data (Senior)!  ")).toBe("c-data-senior")
  })
})

describe("parseAgeLabel", () => {
  test("maps 'New' to zero days", () => {
    expect(parseAgeLabel("New")).toBe(0)
    expect(parseAgeLabel("neu")).toBe(0)
  })
  test("parses days and weeks", () => {
    expect(parseAgeLabel("2 d")).toBe(2)
    expect(parseAgeLabel("1 w")).toBe(7)
    expect(parseAgeLabel("3 w")).toBe(21)
  })
  test("parses the '+' form used for older postings", () => {
    expect(parseAgeLabel("1+m")).toBe(30)
  })
  test("returns null for an unrecognised label rather than guessing", () => {
    expect(parseAgeLabel("soon")).toBeNull()
    expect(parseAgeLabel("")).toBeNull()
    expect(parseAgeLabel(null)).toBeNull()
  })
})

describe("isoFromAge", () => {
  const now = new Date("2026-07-26T12:00:00Z")
  test("derives a date from an age in days", () => {
    expect(isoFromAge(7, now)).toBe("2026-07-19")
    expect(isoFromAge(0, now)).toBe("2026-07-26")
  })
  test("returns null for an unknown age", () => {
    expect(isoFromAge(null, now)).toBeNull()
  })
})

// A card containing NESTED <li> elements — the exact shape that breaks a
// naive `<li ...>[\s\S]*?</li>` match and silently drops every date.
const CARD = `
<li class="job-list-item "
  data-job-id="10301884"
  data-job-detail-url="/en/job/2cf7df9e-a8cf-48eb-8a03-82a2f5b1f9cf/"
  data-view-source="toplisting" >
  <div class="upper-line">
  <a href="/en/job/2cf7df9e-a8cf-48eb-8a03-82a2f5b1f9cf/"
     class="job-link-detail job-title"
     title="Fachfrau / Fachmann Gesundheit (w/m/d)">Fachfrau / Fachmann Gesundheit (w/m/d)</a>
  </div>
  <p class="job-attributes">
    <span>Solothurner Spit&#228;ler AG</span>
    , <span>Olten</span>
  </p>
  <div class="lower-line ">
    <div class="job-tags"><ul><li><span class="tag">Top Listing</span></li></ul></div>
    <p class="job-date">
      2 w
    </p>
  </div>
</li>`

const ORGANIC = CARD.replace('data-view-source="toplisting"', 'data-view-source="search"')
  .replace("10301884", "10301885")
  .replace(/2cf7df9e-a8cf-48eb-8a03-82a2f5b1f9cf/g, "3cf7df9e-a8cf-48eb-8a03-82a2f5b1f9cf")

describe("splitCards", () => {
  test("delimits on the next card start, not on </li>", () => {
    expect(splitCards(CARD + ORGANIC)).toHaveLength(2)
  })
  test("returns nothing when no cards are present", () => {
    expect(splitCards("<html></html>")).toEqual([])
  })
})

describe("parseCards", () => {
  const now = new Date("2026-07-26T12:00:00Z")

  test("extracts every documented field", () => {
    const [c] = parseCards(CARD, now)
    expect(c.id).toBe("2cf7df9e-a8cf-48eb-8a03-82a2f5b1f9cf")
    expect(c.title).toBe("Fachfrau / Fachmann Gesundheit (w/m/d)")
    expect(c.company).toBe("Solothurner Spitäler AG") // entity decoded
    expect(c.location).toBe("Olten")
    expect(c.url).toBe("https://www.jobscout24.ch/en/job/2cf7df9e-a8cf-48eb-8a03-82a2f5b1f9cf/")
  })

  test("recovers the date despite the nested <li> in job-tags", () => {
    const [c] = parseCards(CARD, now)
    expect(c.ageLabel).toBe("2 w")
    expect(c.ageDays).toBe(14)
    expect(c.date).toBe("2026-07-12")
  })

  test("flags paid listings and leaves organic ones unflagged", () => {
    const cards = parseCards(CARD + ORGANIC, now)
    expect(cards.map((c) => c.sponsored)).toEqual([true, false])
  })

  test("skips a chunk with no detail URL instead of throwing", () => {
    expect(parseCards('<li class="job-list-item ">broken</li>', now)).toEqual([])
  })

  test("emits null (not an omitted key) for absent fields", () => {
    const minimal = `<li class="job-list-item " data-job-detail-url="/en/job/2cf7df9e-a8cf-48eb-8a03-82a2f5b1f9cf/">
      <a class="job-link-detail job-title" title="T">T</a></li>`
    const [c] = parseCards(minimal, now)
    expect(c.company).toBeNull()
    expect(c.location).toBeNull()
    expect(c.date).toBeNull()
    expect("company" in c).toBe(true)
  })
})

describe("parseTotalPages", () => {
  test("reads the pagination counter", () => {
    expect(parseTotalPages("<li>Page 1 / 32</li>")).toBe(32)
  })
  test("returns null when absent", () => {
    expect(parseTotalPages("<html></html>")).toBeNull()
  })
})

describe("filterByAge", () => {
  const cards = [{ ageDays: 0 }, { ageDays: 14 }, { ageDays: 60 }, { ageDays: null }] as Parameters<
    typeof filterByAge
  >[0]

  test("keeps only postings inside the window", () => {
    expect(filterByAge(cards, 14).map((c) => c.ageDays)).toEqual([0, 14])
  })
  test("drops unknown ages rather than guessing", () => {
    expect(filterByAge(cards, 365).map((c) => c.ageDays)).toEqual([0, 14, 60])
  })
  test("is a no-op when --jobage is absent", () => {
    expect(filterByAge(cards, undefined)).toHaveLength(4)
  })
})

describe("normalizeId", () => {
  test("accepts a bare UUID and a full URL", () => {
    const id = "2cf7df9e-a8cf-48eb-8a03-82a2f5b1f9cf"
    expect(normalizeId(id)).toBe(id)
    expect(normalizeId(`https://www.jobscout24.ch/en/job/${id}/`)).toBe(id)
  })
  test("rejects a non-UUID", () => {
    expect(normalizeId("12345")).toBeNull()
  })
})
