import { guard, writeError } from "../core.js"
import { fetchDetail, normalizeId } from "../helpers.js"

export interface DetailOpts {
  id: string
  lang?: string
  format: "json" | "plain"
}

export async function runDetail(opts: DetailOpts): Promise<number> {
  const id = normalizeId(opts.id)
  if (!id) {
    writeError(`Could not parse a job-room job UUID from "${opts.id}"`, "BAD_ID")
    return 1
  }

  return guard("DETAIL_FAILED", async () => {
    const job = await fetchDetail(id, opts.lang)
    if (!job) {
      writeError("Job not found (removed or expired)", "NOT_FOUND")
      return 1
    }

    if (opts.format === "plain") {
      const contact = [job.contactName, job.contactEmail, job.contactPhone]
        .filter(Boolean)
        .join(" · ")
      const applyVia = [
        job.applyEmail ? `email ${job.applyEmail}` : "",
        job.applyUrl ? `form ${job.applyUrl}` : "",
        job.applyPhone ? `phone ${job.applyPhone}` : "",
      ]
        .filter(Boolean)
        .join(" · ")
      const lines = [
        job.title,
        `${job.company ?? "—"} · ${job.location ?? "—"}`,
        "",
        job.date ? `Posted: ${job.date}` : "",
        job.deadline ? `Deadline: ${job.deadline}` : "",
        job.workload ? `Workload: ${job.workload}` : "",
        job.permanent === null ? "" : `Permanent: ${job.permanent ? "yes" : "no"}`,
        contact ? `Contact: ${contact}` : "",
        applyVia ? `Apply via: ${applyVia}` : "",
        job.externalUrl ? `Original posting: ${job.externalUrl}` : "",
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
