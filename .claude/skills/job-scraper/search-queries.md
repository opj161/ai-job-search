# Search Queries for Job Scraper

<!-- Personalized by /setup for Jérôme Oppliger, Zürich (CH). Re-run `/setup --section search` to update. -->

## Installed portal CLIs (primary for `/scrape`)

`/scrape` discovers every portal skill under `.agents/skills/*/SKILL.md` and runs its CLI first. You do **not** need a matching `site:` line below for those CLIs to run.

**Enabled for this profile (Swiss market):**

| Skill | Portal | Strengths | Per-portal caveat |
|---|---|---|---|
| `jobs-ch-search` | jobs.ch | Largest CH board; server-side `--location`; clean on every field | `--jobage` is client-side ⇒ keep the default `--sort date`. Search gives a ~150-char teaser; use `detail` |
| `job-room-search` | job-room.ch (SECO / arbeit.swiss) | Official federal service; server-side `--canton ZH,ZG,AG` **and** `--jobage`; workload, deadline, named contact | Search description is a ~300-char teaser; `detail` has the full text |
| `zueri-jobs-search` | zueri.jobs | Zürich-only ⇒ everything is commutable; **full descriptions in search** | Small board (10–20 per query); `--jobage` client-side |
| `jobscout24-search` | jobscout24.ch | Breadth complement to jobs.ch | **No location filter** — filter on the `location` field. Dates approximate unless `--enrich` |
| `linkedin-search` | LinkedIn | Broad; good for company-side roles | Personal use only; keep volume low |
| `freehire-search` | freehire.me | Country-agnostic | — |

**Recommended canton scoping:** `job-room-search` takes `--canton "ZH,ZG,AG"`, which matches the commute radius exactly. `jobs-ch-search` takes `--location "Zürich"` (repeat per city for Zug / Winterthur / Baden / Aarau). The other portals have no location filter — filter their `location` field downstream.

**Disabled Danish demo CLIs:** `jobindex-search`, `jobbank-search`, `jobdanmark-search`, `jobnet-search` carry `enabled: false`. Keep them installed — they are the upstream worked examples that `/add-portal` references.

The `site:` query templates in this file are the **WebSearch fallback** — for portals without a CLI, company career pages, or when a CLI fails.

## Search Sites

Primary (Swiss market) — **all covered by a CLI, no `site:` fallback needed:**
- **jobs.ch** — Switzerland's largest general job board → `jobs-ch-search`
- **job-room.ch** — federal employment service; best source for public-sector and NGO roles → `job-room-search`
- **zueri.jobs** — Zürich-only board → `zueri-jobs-search`
- **jobscout24.ch** — second major Swiss general board → `jobscout24-search`
- **linkedin.com/jobs** — filter: Zürich / Switzerland → `linkedin-search`

Fallback-only (no CLI — use the `site:` queries below):
- **jobs.ethz.ch** — ETH Zürich (research, IT, sustainability; also an alumni-network fit)
- **stadt-zuerich.ch/jobs** — City of Zürich (previous employer, known environment)
- **zh.ch** — Canton of Zürich
- **myscience.ch** — Swiss research institutions (WSL, Empa, EAWAG, PSI)
- Company career pages via Google `site:` filters for the target companies in `CLAUDE.md`

> **indeed.ch has no CLI on purpose.** Its public RSS feed is dead (404/403 as of 2026-07-26), so it is reachable only via the WebSearch fallback.

## Query Categories

Queries are grouped by priority. **Run German and English variants** — the Swiss market posts in both, often for the same role.

The `site:` blocks below are the **WebSearch fallback**. When the CLI for a portal is enabled (jobs.ch, job-room.ch, zueri.jobs, jobscout24.ch, LinkedIn), run the CLI with that category's keywords instead — the `site:` line is only used if the CLI fails. Translate each category into the portal's own flags, e.g.:

```bash
# Priority 2 keywords across the enabled Swiss portals
bun run .agents/skills/jobs-ch-search/cli/src/cli.ts    search -q "Nachhaltigkeit Digitalisierung" -l "Zürich" --jobage 14 --limit 20 --format json
bun run .agents/skills/job-room-search/cli/src/cli.ts   search -q "Nachhaltigkeit" -c "ZH,ZG,AG" --jobage 14 --limit 20 --format json
bun run .agents/skills/zueri-jobs-search/cli/src/cli.ts search -q "Nachhaltigkeit" --jobage 14 --limit 20 --format json
bun run .agents/skills/jobscout24-search/cli/src/cli.ts search -q "Nachhaltigkeit" --jobage 14 --limit 20 --format json
```

### Priority 1: AI, Digital Transformation & IT Leadership

His strongest current direction, built on IKAMED and the freelance AI work.

```
site:jobs.ch "Digitale Transformation" Zürich
site:jobs.ch "Digital Transformation Manager" Zürich
site:jobs.ch "Leiter IT" OR "Head of IT" Zürich
site:jobs.ch "IT-Projektleiter" Zürich
site:jobs.ch "AI Engineer" OR "KI Engineer" Zürich
site:jobs.ch "Innovation Manager" Digitalisierung Zürich
site:linkedin.com/jobs "AI Solutions" Zürich Switzerland
site:linkedin.com/jobs "Digital Transformation" Zurich Switzerland
site:linkedin.com/jobs "Generative AI" Zurich
site:jobscout24.ch Digitalisierung Projektleiter Zürich
```

### Priority 2: Sustainability x Technology (highest differentiation)

The intersection he brands himself on, and the category with the least competition. Worth running even when the volume is low.

```
site:jobs.ch Nachhaltigkeit Digitalisierung Zürich
site:jobs.ch "ESG" Daten OR Software OR Reporting Zürich
site:jobs.ch "CO2-Bilanzierung" OR "Carbon Accounting" Schweiz
site:jobs.ch "Sustainability" "Data" Zürich
site:linkedin.com/jobs "ESG data" OR "carbon accounting" Zurich Switzerland
site:linkedin.com/jobs "climate tech" OR "greentech" Zurich
site:linkedin.com/jobs sustainability software Zurich Switzerland
```

### Priority 3: Consulting & Strategy

Advisory and delivery side, covering sustainability, digitalisation, or both. **Filter out roles with acquisition or revenue targets** — a stated drain.

```
site:jobs.ch Berater Digitalisierung Zürich
site:jobs.ch "Consultant" Nachhaltigkeit Zürich
site:jobs.ch "Strategieberatung" Zürich
site:linkedin.com/jobs "sustainability consultant" Zurich Switzerland
site:linkedin.com/jobs "technology consultant" Zurich Switzerland
```

### Priority 4: Sustainability & ESG (domain-only)

Acceptable but lower on career alignment, since these leave the technical half of his profile idle. Keep the net wide but expect to score them below Priorities 1-3.

```
site:jobs.ch "Sustainability Manager" Zürich
site:jobs.ch Nachhaltigkeitsmanagement Zürich
site:jobs.ch Klimaschutz OR Klimapolitik Projektleitung Schweiz
site:jobs.ch "Umweltnaturwissenschaften" Zürich
site:linkedin.com/jobs "ESG Manager" Zurich Switzerland
site:zh.ch Umwelt Klima Stelle
site:stadt-zuerich.ch/jobs Umwelt OR Klima OR Nachhaltigkeit
```

### Priority 5: Broader Technical & Data (wider net)

```
site:jobs.ch Python Datenanalyse Zürich
site:jobs.ch "Data Analyst" Zürich
site:jobs.ch "GIS" OR "Geoinformatik" Zürich
site:jobs.ch "Product Owner" Digitalisierung Zürich
site:linkedin.com/jobs "Python" "project lead" Zurich Switzerland
site:jobs.ethz.ch Digitalisierung OR Nachhaltigkeit
```

## Role Types Worth Considering

Directions his profile supports that may not be on his radar. Include a few of these in each `/scrape` run:

- **Solutions Engineer / Technical Consultant** at a sustainability-software or ESG-reporting vendor — the domain knowledge plus the technical delivery experience is exactly the rare combination those vendors struggle to hire.
- **Product Owner / Product Manager** for a data or sustainability product — matches the strategy-plus-implementation pattern without requiring single-stack engineering depth.
- **Digitalisierungsverantwortlicher** in public administration or an NGO — he has worked in both, and these roles reward the generalist breadth that private-sector specialist postings penalise.
- **AI enablement / AI adoption lead** in a mid-sized company — the IKAMED work is directly this, and demand is growing faster than the supply of people who have actually done it.
- **Research or programme manager** at ETH, WSL, Empa, or a federal office (BAFU, BFE) — the publication and the ETH network are genuine assets here.

## Location Filter

Verify every result against the commute constraint. No relocation.

- **Ideal:** Zürich city (incl. Oerlikon, Altstetten, Zürich West, Zürich Flughafen)
- **Acceptable:** Kanton Zürich (Winterthur, Uster, Dübendorf, Wallisellen, Opfikon/Glattbrugg, Dietikon), Zug and Baar, Baden and Wettingen, Aarau, Rapperswil-Jona
- **Borderline (flag, do not auto-reject):** Schaffhausen, Frauenfeld, Rotkreuz/Cham, Zürcher Oberland beyond Uster — roughly 45-60 min door to door
- **Too far:** Bern, Basel, Luzern, St. Gallen, Lausanne, Genf, Lugano, and anywhere requiring relocation. (Luzern and Basel are ~45-60 min station to station by IC; if he ever wants to reconsider, they are the first two to revisit — but as of this setup they are out.)

**Remote and hybrid postings pass the location filter regardless of office city**, provided the on-site requirement is genuinely occasional. Fully on-site with no flexibility is a deal-breaker even inside the ideal zone.

## Date Filter

Only include jobs posted within the last 14 days, or with an application deadline that has not yet passed. If a posting date cannot be determined, include it but flag as "date unknown".

## Language Filter

Search and accept postings in **German, English, and French**. He is fluent in all three, so a French-language posting in Zürich is not a barrier. Note the posting language in the results — it determines the cover letter language and, per his CV-language setting, the CV language too.

## Adapting Queries

If the user specifies a focus area, select queries from the matching category and also generate 2-3 custom queries for that focus. For example:
- `/scrape ai` -> Priority 1 queries plus custom AI-specific queries
- `/scrape sustainability` -> Priority 2 and 4 queries
- `/scrape consulting` -> Priority 3 queries
