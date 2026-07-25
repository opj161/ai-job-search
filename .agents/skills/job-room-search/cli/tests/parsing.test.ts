import { describe, expect, test } from "bun:test"
import {
  buildBody,
  buildSearchUrl,
  cleanTitle,
  formatWorkload,
  normalizeId,
  pickDate,
  pickDescription,
  toCard,
  toDetail,
  unescapeMarkdown,
} from "../src/helpers.js"

describe("cleanTitle", () => {
  test("strips the API's <em> keyword-highlight markup", () => {
    expect(cleanTitle("<em>Projektleiter</em> Marketing")).toBe("Projektleiter Marketing")
  })
  test("collapses whitespace left behind by stripped tags", () => {
    expect(cleanTitle("<em>A</em>  <em>B</em>")).toBe("A B")
  })
  test("returns an empty string for missing input", () => {
    expect(cleanTitle(undefined)).toBe("")
  })
})

describe("unescapeMarkdown", () => {
  test("unescapes punctuation the API backslash-escapes", () => {
    expect(unescapeMarkdown("Pfenninger \\& Partner")).toBe("Pfenninger & Partner")
    expect(unescapeMarkdown("Heizung\\- Lüftung")).toBe("Heizung- Lüftung")
  })
  test("collapses an escaped backslash to one", () => {
    expect(unescapeMarkdown("A \\\\& B")).toBe("A \\& B")
  })
  test("leaves ordinary text untouched", () => {
    expect(unescapeMarkdown("100% Pensum")).toBe("100% Pensum")
  })
})

describe("pickDate", () => {
  test("prefers publication.startDate (top-level field is always null)", () => {
    expect(
      pickDate({ createdTime: "2026-07-01T10:00:00", publication: { startDate: "2026-07-25" } }),
    ).toBe("2026-07-25")
  })
  test("falls back to the created date", () => {
    expect(pickDate({ createdTime: "2026-07-01T10:00:00" })).toBe("2026-07-01")
  })
  test("returns null when neither is present", () => {
    expect(pickDate({})).toBeNull()
  })
})

describe("formatWorkload", () => {
  test("renders a range", () => {
    expect(formatWorkload({ workloadPercentageMin: "80", workloadPercentageMax: "100" })).toBe("80–100%")
  })
  test("renders a single value", () => {
    expect(formatWorkload({ workloadPercentageMin: "100", workloadPercentageMax: "100" })).toBe("100%")
  })
  test("returns null when absent", () => {
    expect(formatWorkload(undefined)).toBeNull()
    expect(formatWorkload({})).toBeNull()
  })
})

describe("pickDescription", () => {
  const descs = [
    { languageIsoCode: "de", title: "DE", description: "d" },
    { languageIsoCode: "fr", title: "FR", description: "f" },
  ]
  test("honours the requested language", () => {
    expect(pickDescription(descs, "fr")?.title).toBe("FR")
  })
  test("falls back to the first entry when the language is absent", () => {
    expect(pickDescription(descs, "it")?.title).toBe("DE")
  })
  test("returns null for an empty list", () => {
    expect(pickDescription([], "de")).toBeNull()
    expect(pickDescription(undefined)).toBeNull()
  })
})

const AD = {
  id: "55f8e5ad-07b3-4085-83a4-f9cf68dc3bbf",
  createdTime: "2026-07-25T21:01:48",
  publication: { startDate: "2026-07-25", endDate: "2026-08-24" },
  jobContent: {
    jobDescriptions: [
      { languageIsoCode: "de", title: "<em>Projektleiter</em> Lüftung", description: "A \\& B" },
    ],
    company: { name: "Pfenninger & Partner AG" },
    location: { city: "Zürich", cantonCode: "ZH" },
    employment: { permanent: false, workloadPercentageMin: "100", workloadPercentageMax: "100" },
    publicContact: { firstName: "Anna", lastName: "Muster", email: "a@b.ch", phone: "+41 44 000" },
    applyChannel: { emailAddress: "jobs@b.ch", formUrl: "https://example.ch/apply" },
    externalUrl: "https://www.jobs.ch/de/stellenangebote/detail/abc/",
  },
}

describe("toCard", () => {
  test("maps the documented field paths", () => {
    const c = toCard(AD)!
    expect(c.id).toBe(AD.id)
    expect(c.title).toBe("Projektleiter Lüftung")
    expect(c.company).toBe("Pfenninger & Partner AG")
    expect(c.location).toBe("Zürich (ZH)")
    expect(c.canton).toBe("ZH")
    expect(c.date).toBe("2026-07-25")
    expect(c.deadline).toBe("2026-08-24")
    expect(c.workload).toBe("100%")
    expect(c.permanent).toBe(false)
    expect(c.url).toBe(`https://www.job-room.ch/job-search/${AD.id}`)
  })

  test("unescapes markdown in the description", () => {
    expect(toCard(AD)!.description).toBe("A & B")
  })

  test("emits null (not an omitted key) for missing values", () => {
    const c = toCard({ id: "x", jobContent: { jobDescriptions: [{ title: "T" }] } })!
    expect(c.company).toBeNull()
    expect(c.location).toBeNull()
    expect(c.date).toBeNull()
    expect("company" in c).toBe(true)
  })

  test("rejects an ad with no id or no usable title", () => {
    expect(toCard(undefined)).toBeNull()
    expect(toCard({ jobContent: { jobDescriptions: [{ title: "T" }] } })).toBeNull()
    expect(toCard({ id: "x", jobContent: { jobDescriptions: [{ title: "  " }] } })).toBeNull()
  })
})

describe("toDetail", () => {
  test("adds contact and application channels", () => {
    const d = toDetail(AD)!
    expect(d.contactName).toBe("Anna Muster")
    expect(d.contactEmail).toBe("a@b.ch")
    expect(d.applyEmail).toBe("jobs@b.ch")
    expect(d.applyUrl).toBe("https://example.ch/apply")
  })
  test("falls back to the external URL when no apply form exists", () => {
    const ad = { ...AD, jobContent: { ...AD.jobContent, applyChannel: {} } }
    expect(toDetail(ad)!.applyUrl).toBe("https://www.jobs.ch/de/stellenangebote/detail/abc/")
  })
})

describe("buildBody", () => {
  test("splits the query into separate keywords", () => {
    expect(JSON.parse(buildBody({ query: "Projektleiter Umwelt", page: 1, size: 20, sort: "date_desc" })))
      .toEqual({ displayRestricted: false, keywords: ["Projektleiter", "Umwelt"] })
  })
  test("includes only the filters that were set", () => {
    const body = JSON.parse(
      buildBody({ cantons: ["ZH", "ZG"], jobage: 14, page: 1, size: 20, sort: "date_desc" }),
    )
    expect(body.cantonCodes).toEqual(["ZH", "ZG"])
    expect(body.onlineSince).toBe(14)
    expect("permanent" in body).toBe(false)
    expect("keywords" in body).toBe(false)
  })
  test("passes a false `permanent` through rather than dropping it", () => {
    const body = JSON.parse(buildBody({ permanent: false, page: 1, size: 20, sort: "date_desc" }))
    expect(body.permanent).toBe(false)
  })
})

describe("buildSearchUrl", () => {
  test("converts the 1-indexed CLI page to the API's 0-indexed page", () => {
    expect(buildSearchUrl({ page: 1, size: 20, sort: "date_desc" })).toContain("page=0")
    expect(buildSearchUrl({ page: 3, size: 20, sort: "date_desc" })).toContain("page=2")
  })
})

describe("normalizeId", () => {
  test("accepts a bare UUID", () => {
    expect(normalizeId(AD.id)).toBe(AD.id)
  })
  test("extracts a UUID from a job-room URL", () => {
    expect(normalizeId(`https://www.job-room.ch/job-search/${AD.id}`)).toBe(AD.id)
  })
  test("rejects a non-UUID", () => {
    expect(normalizeId("12345")).toBeNull()
  })
})
