import { describe, expect, test } from "bun:test"
import { runCLI } from "./helpers"

describe("zueri.jobs CLI error contract", () => {
  test("detail without an ID fails before making a request", async () => {
    const result = await runCLI(["detail"])
    expect(result.exitCode).toBe(1)
    expect(result.stdout).toBe("")
    expect(JSON.parse(result.stderr)).toEqual({
      error: "detail requires a <url|id-slug>",
      code: "NO_ID",
    })
  })

  test("a bare numeric id is rejected with a note about the slug", async () => {
    const result = await runCLI(["detail", "517677890"])
    expect(result.exitCode).toBe(1)
    const err = JSON.parse(result.stderr)
    expect(err.code).toBe("BAD_ID")
    expect(err.error).toContain("slug")
  })

  test("a non-numeric --jobage fails before making a request", async () => {
    const result = await runCLI(["search", "--jobage", "recent"])
    expect(result.exitCode).toBe(1)
    expect(result.stdout).toBe("")
    expect(JSON.parse(result.stderr).code).toBe("BAD_ARG")
  })

  test("a non-numeric --page fails before making a request", async () => {
    const result = await runCLI(["search", "--page", "two"])
    expect(result.exitCode).toBe(1)
    expect(JSON.parse(result.stderr).code).toBe("BAD_ARG")
  })

  test("an unknown command is rejected", async () => {
    const result = await runCLI(["frobnicate"])
    expect(result.exitCode).toBe(1)
    expect(JSON.parse(result.stderr).code).toBe("BAD_CMD")
  })

  test("no command prints help and exits 1", async () => {
    const result = await runCLI([])
    expect(result.exitCode).toBe(1)
    expect(result.stdout).toContain("USAGE")
  })
})
