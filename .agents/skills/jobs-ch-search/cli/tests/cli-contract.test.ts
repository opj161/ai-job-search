import { describe, expect, test } from "bun:test"
import { runCLI } from "./helpers"

describe("jobs.ch CLI error contract", () => {
  test("detail without an ID fails before making a request", async () => {
    const result = await runCLI(["detail"])
    expect(result.exitCode).toBe(1)
    expect(result.stdout).toBe("")
    expect(JSON.parse(result.stderr)).toEqual({
      error: "detail requires a <uuid|url>",
      code: "NO_ID",
    })
  })

  test("a non-numeric --page fails before making a request", async () => {
    const result = await runCLI(["search", "-q", "test", "--page", "abc"])
    expect(result.exitCode).toBe(1)
    expect(result.stdout).toBe("")
    const err = JSON.parse(result.stderr)
    expect(err.code).toBe("BAD_ARG")
    expect(err.error).toContain("--page")
  })

  test("an unsupported --sort value is rejected", async () => {
    const result = await runCLI(["search", "-q", "test", "--sort", "sideways"])
    expect(result.exitCode).toBe(1)
    expect(result.stdout).toBe("")
    expect(JSON.parse(result.stderr).code).toBe("BAD_ARG")
  })

  test("an unknown command is rejected", async () => {
    const result = await runCLI(["frobnicate"])
    expect(result.exitCode).toBe(1)
    expect(JSON.parse(result.stderr).code).toBe("BAD_CMD")
  })

  test("a malformed detail id is rejected without a request", async () => {
    const result = await runCLI(["detail", "not-a-uuid"])
    expect(result.exitCode).toBe(1)
    expect(JSON.parse(result.stderr).code).toBe("BAD_ID")
  })

  test("no command prints help and exits 1", async () => {
    const result = await runCLI([])
    expect(result.exitCode).toBe(1)
    expect(result.stdout).toContain("USAGE")
  })
})
