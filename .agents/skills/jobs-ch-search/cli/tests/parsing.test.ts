import { describe, expect, test } from "bun:test"
import {
  decodeHtmlEntities,
  findJobPosting,
  htmlToText,
  parseFlags,
} from "../src/core.js"
import { formatWorkload, normalizePlace, pickUrl, toCard } from "../src/helpers.js"
import { filterByAge } from "../src/commands/search.js"

describe("normalizePlace", () => {
  test("strips a leading postal code", () => {
    expect(normalizePlace("1401 Yverdon-les-Bains")).toBe("Yverdon-les-Bains")
  })
  test("drops a street suffix after the comma", () => {
    expect(normalizePlace("Bern, Engehaldenstrasse")).toBe("Bern")
  })
  test("passes a plain place through", () => {
    expect(normalizePlace("Zürich")).toBe("Zürich")
  })
  test("returns null for missing input", () => {
    expect(normalizePlace(undefined)).toBeNull()
    expect(normalizePlace("  ")).toBeNull()
  })
})

describe("formatWorkload", () => {
  test("renders a range", () => {
    expect(formatWorkload([80, 85, 90, 95, 100])).toBe("80–100%")
  })
  test("renders a single grade", () => {
    expect(formatWorkload([100])).toBe("100%")
  })
  test("returns null when absent", () => {
    expect(formatWorkload(undefined)).toBeNull()
    expect(formatWorkload([])).toBeNull()
  })
})

describe("pickUrl", () => {
  test("prefers the API-supplied canonical link over a rebuilt one", () => {
    const url = pickUrl({
      job_id: "abc",
      _links: { detail_de: { href: "https://www.jobs.ch/de/stellenangebote/detail/abc/" } },
    })
    expect(url).toBe("https://www.jobs.ch/de/stellenangebote/detail/abc/")
  })
  test("falls back to a constructed URL when _links is absent", () => {
    expect(pickUrl({ job_id: "abc" })).toContain("/abc/")
  })
})

describe("toCard", () => {
  test("maps the documented field paths", () => {
    const card = toCard({
      job_id: "u-1",
      title: " Nachhaltigkeitsmanager ",
      company_name: " Beispiel AG ",
      place: "8000 Zürich, Bahnhofstrasse",
      publication_date: "2026-07-25T20:02:35+02:00",
      preview: "Teaser",
      age: 3,
      employment_grades: [80, 100],
    })
    expect(card).not.toBeNull()
    expect(card!.title).toBe("Nachhaltigkeitsmanager")
    expect(card!.company).toBe("Beispiel AG")
    expect(card!.location).toBe("Zürich")
    expect(card!.age).toBe(3)
    expect(card!.workload).toBe("80–100%")
  })

  test("emits null (not an omitted key) for missing values", () => {
    const card = toCard({ job_id: "u-2", title: "T" })!
    expect(card.company).toBeNull()
    expect(card.location).toBeNull()
    expect(card.date).toBeNull()
    expect("company" in card).toBe(true)
  })

  test("rejects a document with no id or no title", () => {
    expect(toCard({ title: "T" })).toBeNull()
    expect(toCard({ job_id: "x", title: "  " })).toBeNull()
  })
})

describe("filterByAge", () => {
  const cards = [
    { age: 0 },
    { age: 10 },
    { age: 40 },
    { age: null },
  ] as unknown as Parameters<typeof filterByAge>[0]

  test("keeps only postings within the window", () => {
    expect(filterByAge(cards, 14).map((c) => c.age)).toEqual([0, 10])
  })
  test("drops rows with an unknown age rather than guessing", () => {
    expect(filterByAge(cards, 100).map((c) => c.age)).toEqual([0, 10, 40])
  })
  test("is a no-op when --jobage is absent", () => {
    expect(filterByAge(cards, undefined).length).toBe(4)
  })
})

describe("core text helpers", () => {
  test("decodes named and numeric entities", () => {
    expect(decodeHtmlEntities("Z&#xFC;rich &amp; Co &#8211; A&nbsp;B")).toBe("Zürich & Co – A B")
  })
  test("does not double-decode &amp;lt;", () => {
    expect(decodeHtmlEntities("&amp;lt;")).toBe("&lt;")
  })
  test("keeps paragraph and list structure as line breaks", () => {
    const text = htmlToText("<p>Eins</p><ul><li>A</li><li>B</li></ul><p>Zwei</p>")
    expect(text).toBe("Eins\n• A\n• B\nZwei")
  })
  test("drops script and style content", () => {
    expect(htmlToText("<p>Hi</p><script>var x=1</script>")).toBe("Hi")
  })
})

describe("findJobPosting", () => {
  test("finds a JobPosting inside an @graph container", () => {
    const html = `<script type="application/ld+json">
      {"@graph":[{"@type":"BreadcrumbList"},{"@type":"JobPosting","title":"X"}]}
    </script>`
    expect(findJobPosting(html)?.title).toBe("X")
  })
  test("skips a malformed block and keeps scanning", () => {
    const html =
      `<script type="application/ld+json">{ not json </script>` +
      `<script type="application/ld+json">{"@type":"JobPosting","title":"Y"}</script>`
    expect(findJobPosting(html)?.title).toBe("Y")
  })
  test("returns null when no JobPosting is present", () => {
    expect(findJobPosting(`<script type="application/ld+json">{"@type":"WebPage"}</script>`)).toBeNull()
  })
})

describe("parseFlags", () => {
  test("resolves aliases and positional args", () => {
    const f = parseFlags(["search", "-q", "data", "-l", "Zürich"], { q: "query", l: "location" })
    expect(f._).toEqual(["search"])
    expect(f.query).toBe("data")
    expect(f.location).toBe("Zürich")
  })
  test("treats a bare trailing flag as true", () => {
    expect(parseFlags(["search", "--verbose"]).verbose).toBe(true)
  })
})
