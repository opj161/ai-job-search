import { describe, expect, test } from "bun:test"
import { runCLI } from "./helpers"

describe("job-room CLI error contract", () => {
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
    const result = await runCLI(["search", "--jobage", "soon"])
    expect(result.exitCode).toBe(1)
    expect(result.stdout).toBe("")
    const err = JSON.parse(result.stderr)
    expect(err.code).toBe("BAD_ARG")
    expect(err.error).toContain("--jobage")
  })

  test("a malformed canton code is rejected", async () => {
    const result = await runCLI(["search", "-c", "Zurich"])
    expect(result.exitCode).toBe(1)
    expect(result.stdout).toBe("")
    expect(JSON.parse(result.stderr).code).toBe("BAD_ARG")
  })

  test("an unsupported --sort value is rejected", async () => {
    const result = await runCLI(["search", "--sort", "relevance"])
    expect(result.exitCode).toBe(1)
    expect(JSON.parse(result.stderr).code).toBe("BAD_ARG")
  })

  test("a non-boolean --permanent is rejected", async () => {
    const result = await runCLI(["search", "--permanent", "maybe"])
    expect(result.exitCode).toBe(1)
    expect(JSON.parse(result.stderr).code).toBe("BAD_ARG")
  })

  test("a malformed detail id is rejected without a request", async () => {
    const result = await runCLI(["detail", "not-a-uuid"])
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
