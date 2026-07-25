import { describe, expect, test } from "bun:test"
import { runCLI } from "./helpers"

describe("JobScout24 CLI error contract", () => {
  test("detail without an ID fails before making a request", async () => {
    const result = await runCLI(["detail"])
    expect(result.exitCode).toBe(1)
    expect(result.stdout).toBe("")
    expect(JSON.parse(result.stderr)).toEqual({
      error: "detail requires a <uuid|url>",
      code: "NO_ID",
    })
  })

  test("a non-numeric --jobage fails before making a request", async () => {
    const result = await runCLI(["search", "--jobage", "recent"])
    expect(result.exitCode).toBe(1)
    expect(result.stdout).toBe("")
    expect(JSON.parse(result.stderr).code).toBe("BAD_ARG")
  })

  test("a non-numeric --limit fails before making a request", async () => {
    const result = await runCLI(["search", "--limit", "lots"])
    expect(result.exitCode).toBe(1)
    expect(JSON.parse(result.stderr).code).toBe("BAD_ARG")
  })

  test("a malformed detail id is rejected without a request", async () => {
    const result = await runCLI(["detail", "12345"])
    expect(result.exitCode).toBe(1)
    expect(JSON.parse(result.stderr).code).toBe("BAD_ID")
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
