import { guard, writeError } from "../core.js"
import { fetchDetail, normalizeId } from "../helpers.js"

export interface DetailOpts {
  id: string
  format: "json" | "plain"
}

export async function runDetail(opts: DetailOpts): Promise<number> {
  const id = normalizeId(opts.id)
  if (!id) {
    writeError(`Could not parse a JobScout24 job UUID from "${opts.id}"`, "BAD_ID")
    return 1
  }

  return guard("DETAIL_FAILED", async () => {
    const job = await fetchDetail(id)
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
        job.employmentType ? `Employment: ${job.employmentType}` : "",
        job.industry ? `Industry: ${job.industry}` : "",
        job.salary ? `Salary: ${job.salary}` : "",
        `Apply: ${job.url}`,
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
