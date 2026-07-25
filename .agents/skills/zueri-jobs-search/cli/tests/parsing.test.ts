import { describe, expect, test } from "bun:test"
import {
  ageInDays,
  asIsoDate,
  buildSearchUrl,
  extractJobsList,
  formatSalary,
  jsonLdLocality,
  normalizeDetailPath,
  normalizeLocation,
  stripEmojiPrefix,
  toCard,
} from "../src/helpers.js"
import { filterByAge } from "../src/commands/search.js"

const blob = (json: string) => `<script>window.jobsList = window.jobsList.concat(${json});</script>`

describe("extractJobsList", () => {
  test("reads the hydration blob", () => {
    const jobs = extractJobsList(blob('[{"id":1,"title":"A"},{"id":2,"title":"B"}]'))
    expect(jobs.map((j) => j.id)).toEqual([1, 2])
  })

  test("merges multiple concat blocks", () => {
    const html = blob('[{"id":1}]') + blob('[{"id":2}]')
    expect(extractJobsList(html)).toHaveLength(2)
  })

  test("is not confused by braces or brackets inside strings", () => {
    const jobs = extractJobsList(blob('[{"id":1,"title":"Dev {not a brace} [nor bracket]"}]'))
    expect(jobs).toHaveLength(1)
    expect(jobs[0].title).toBe("Dev {not a brace} [nor bracket]")
  })

  test("is not confused by an escaped quote inside a string", () => {
    const jobs = extractJobsList(blob('[{"id":1,"title":"a \\" b"}]'))
    expect(jobs[0].title).toBe('a " b')
  })

  test("skips a malformed block and keeps the good one", () => {
    const html = blob("[{oops}]") + blob('[{"id":7}]')
    expect(extractJobsList(html).map((j) => j.id)).toEqual([7])
  })

  test("returns empty when the marker is absent", () => {
    expect(extractJobsList("<html>nothing here</html>")).toEqual([])
  })
})

describe("normalizeLocation", () => {
  test("keeps the city from a full location string", () => {
    expect(normalizeLocation("Zürich, Kanton Zürich, Schweiz")).toBe("Zürich")
  })
  test("returns null for missing input", () => {
    expect(normalizeLocation(undefined)).toBeNull()
  })
})

describe("stripEmojiPrefix", () => {
  test("removes the decorative emoji prefix from taxonomy labels", () => {
    expect(stripEmojiPrefix("💻 Informatik")).toBe("Informatik")
    expect(stripEmojiPrefix("🕗 Teilzeit/Vollzeit")).toBe("Teilzeit/Vollzeit")
  })
  test("leaves a plain label alone", () => {
    expect(stripEmojiPrefix("Informatik")).toBe("Informatik")
  })
  test("returns null when nothing survives", () => {
    expect(stripEmojiPrefix("💻")).toBeNull()
    expect(stripEmojiPrefix(null)).toBeNull()
  })
})

describe("asIsoDate", () => {
  test("rejects the apply_by mode enum rather than treating it as a date", () => {
    expect(asIsoDate("by_link")).toBeNull()
  })
  test("accepts a real date and trims any time part", () => {
    expect(asIsoDate("2026-08-24T00:00:00Z")).toBe("2026-08-24")
  })
})

describe("formatSalary", () => {
  test("renders a range", () => {
    expect(
      formatSalary({
        min_compensation: 90000,
        max_compensation: 120000,
        compensation_currency: "CHF",
        compensation_time_frame: "year",
      }),
    ).toBe("CHF 90000–120000 / year")
  })
  test("returns null when unset", () => {
    expect(formatSalary({ min_compensation: 0, max_compensation: 0 })).toBeNull()
    expect(formatSalary({})).toBeNull()
  })
})

describe("toCard", () => {
  const job = {
    id: 517677890,
    title: "Data Generalist",
    description: "<p>Hallo</p><ul><li>A</li></ul>",
    location: "Zürich, Kanton Zürich, Schweiz",
    posted_at: "2026-07-10T08:00:00.000000Z",
    apply_by: "by_link",
    job_details_path: "/jobs/517677890-data-generalist",
    employer: { name: "NZZ" },
    job_type: { title: "🕗 Teilzeit/Vollzeit" },
    category: { name: "💻 Informatik" },
    remote: false,
  }

  test("maps the documented field paths", () => {
    const c = toCard(job)!
    expect(c.id).toBe("517677890")
    expect(c.company).toBe("NZZ")
    expect(c.location).toBe("Zürich")
    expect(c.date).toBe("2026-07-10")
    expect(c.url).toBe("https://www.zueri.jobs/jobs/517677890-data-generalist")
    expect(c.employmentType).toBe("Teilzeit/Vollzeit")
    expect(c.category).toBe("Informatik")
    expect(c.remote).toBe(false)
  })

  test("carries the full description from the list page", () => {
    expect(toCard(job)!.description).toBe("Hallo\n• A")
  })

  test("does not emit the apply_by enum as a deadline", () => {
    expect(toCard(job)!.deadline).toBeNull()
  })

  test("emits null (not an omitted key) for missing values", () => {
    const c = toCard({ id: 5, title: "T" })!
    expect(c.company).toBeNull()
    expect(c.location).toBeNull()
    expect(c.date).toBeNull()
    expect("company" in c).toBe(true)
  })

  test("rejects a job with no id or no title", () => {
    expect(toCard({ title: "T" })).toBeNull()
    expect(toCard({ id: 1, title: "  " })).toBeNull()
  })
})

describe("ageInDays / filterByAge", () => {
  const now = new Date("2026-07-26T00:00:00Z")
  test("computes whole days", () => {
    expect(ageInDays("2026-07-20", now)).toBe(6)
  })
  test("returns null for an unparseable date", () => {
    expect(ageInDays("by_link", now)).toBeNull()
    expect(ageInDays(null, now)).toBeNull()
  })
  test("keeps only postings inside the window and drops unknown dates", () => {
    const cards = [{ date: "2026-07-25" }, { date: "2026-06-01" }, { date: null }] as Parameters<
      typeof filterByAge
    >[0]
    expect(filterByAge(cards, 14, now).map((c) => c.date)).toEqual(["2026-07-25"])
  })
  test("is a no-op when --jobage is absent", () => {
    const cards = [{ date: null }] as Parameters<typeof filterByAge>[0]
    expect(filterByAge(cards, undefined, now)).toHaveLength(1)
  })
})

describe("buildSearchUrl", () => {
  test("omits the page param on page 1", () => {
    expect(buildSearchUrl({ query: "data", page: 1 })).toBe("https://www.zueri.jobs/jobs?q=data")
  })
  test("includes location and page when set", () => {
    const url = buildSearchUrl({ query: "data", location: "Zürich", page: 2 })
    expect(url).toContain("l=Z%C3%BCrich")
    expect(url).toContain("page=2")
  })
})

describe("normalizeDetailPath", () => {
  test("extracts the path from a full URL", () => {
    expect(normalizeDetailPath("https://www.zueri.jobs/jobs/123-some-slug")).toBe("123-some-slug")
  })
  test("accepts a bare id-slug", () => {
    expect(normalizeDetailPath("123-some-slug")).toBe("123-some-slug")
  })
  test("rejects a bare numeric id, which 404s on this portal", () => {
    expect(normalizeDetailPath("517677890")).toBeNull()
  })
})

describe("jsonLdLocality", () => {
  test("reads addressLocality", () => {
    expect(jsonLdLocality({ address: { addressLocality: "Zürich" } })).toBe("Zürich")
  })
  test("handles an array of places", () => {
    expect(jsonLdLocality([{ address: { addressLocality: "Bern" } }])).toBe("Bern")
  })
  test("returns null when absent", () => {
    expect(jsonLdLocality(null)).toBeNull()
  })
})
