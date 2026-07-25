import { guard, writeError } from "../core.js"
import { fetchDetail, normalizeDetailPath } from "../helpers.js"

export interface DetailOpts {
  id: string
  format: "json" | "plain"
}

export async function runDetail(opts: DetailOpts): Promise<number> {
  const path = normalizeDetailPath(opts.id)
  if (!path) {
    writeError(
      `zueri.jobs needs the full "<id>-<slug>" path or posting URL, not a bare id ` +
        `(got "${opts.id}"). Use the "url" field from search results.`,
      "BAD_ID",
    )
    return 1
  }

  return guard("DETAIL_FAILED", async () => {
    const job = await fetchDetail(path)
    if (!job) {
      writeError("Job not found (removed or expired)", "NOT_FOUND")
      return 1
    }

    if (opts.format === "plain") {
      const lines = [
        job.title,
        `${job.company ?? "—"} · ${job.location ?? "—"}`,
        "",
        job.date ? `Posted: ${job.date}` : "",
        job.deadline ? `Apply by: ${job.deadline}` : "",
        job.employmentType ? `Employment: ${job.employmentType}` : "",
        job.category ? `Category: ${job.category}` : "",
        job.salary ? `Salary: ${job.salary}` : "",
        job.remote === null ? "" : `Remote: ${job.remote ? "yes" : "no"}`,
        job.applyUrl ? `Apply: ${job.applyUrl}` : "",
        "",
        job.description ?? "(no description)",
      ].filter((l) => l !== "")
      process.stdout.write(lines.join("\n") + "\n")
    } else {
      process.stdout.write(JSON.stringify(job, null, 2) + "\n")
    }
    return 0
  })
}
