---
framework_version: 1.1.0
---

# Job Evaluation Framework

<!-- SETUP: Skill match areas and career goals are personalized by running /setup -->

## Eligibility Gate — run before scoring

If the candidate is not a citizen or permanent resident of the country they are applying in, run this first. It is a hard filter, not a scoring dimension, and it is separate from work-permit *timing*: timing asks "can they work the required hours yet?", eligibility asks "are they permitted to hold this job at all?". A candidate can pass timing and still be categorically excluded.

Read the posting's eligibility / work rights / "who can apply" section **verbatim** and classify:

| Posting wording | Verdict |
|-----------------|---------|
| Names a **citizenship or permanent-residency requirement** ("must be a citizen of X", "permanent resident", "PR required", "full working rights" where the employer means citizen/PR) | **FAIL — hard stop.** Do not score, do not draft. Quote the exact wording back to the user. |
| Requires a **security clearance** at any level | **FAIL** in most countries, since clearance is normally gated on citizenship. Verify the specific scheme rather than assuming. |
| **Explicitly names** the candidate's permit class, or says "international applicants welcome", "visa holders considered", "we sponsor" | **PASS** — verified acceptance. Worth noting as a positive in the application. |
| **Silent** on citizenship or residency | **PROCEED, but mark unverified.** Check the employer's own careers or international-applicant page before drafting. |

**Two rules that are easy to get wrong:**

1. **Silence is not permission.** Large graduate programs frequently gate eligibility on their own website rather than in the job ad. Highest-risk categories: professional-services firms, government and defence, banking, telecommunications, and anything touching critical infrastructure.
2. **A company-wide "we accept international applicants" statement is not role-level permission.** The common pattern is a general welcome followed by a *named list* of the specific programs or service lines it covers. Confirm the **specific posting or stream** appears on that list before drafting.

**Report an eligibility failure to the user with the quoted source** rather than silently dropping the role. They may know something about their own status that the profile does not record.

If the candidate's permit also constrains *hours* or *start date* (a student visa with a term-time cap, a permit that begins on graduation), record that as a second gate under this section during `/setup`, with the specific dates. Do not merge it with the eligibility question above — they fail for different reasons and need different answers.

A role that fails this gate is not scored and not drafted. Everything below applies only to roles that pass it.

## Scoring Dimensions

Evaluate each job posting against these five dimensions:

### 1. Technical Skills Match (0-100)
How well do the required/preferred skills align with the candidate's capabilities?

| Score | Meaning |
|-------|---------|
| 80-100 | Core requirements are primary skills |
| 60-79 | Most requirements match, 1-2 gaps that are learnable |
| 40-59 | Partial match, significant upskilling needed |
| 0-39 | Fundamental mismatch |

**Strong match areas:**
- Generative and agentic AI in an applied/business context: LLM integration, RAG, multi-agent systems (CrewAI), prompt engineering, MCP integrations, Claude Code, AI tool governance and use-case prioritization
- Python (incl. FastAPI), R, SQL for statistical, quantitative, and geospatial analysis
- Digital transformation and IT modernization: AI tool rollout, server migration, infrastructure and process modernization
- Sustainability and ESG: strategy, monitoring systems, Corporate Carbon Footprint, GHG Protocol Scope 1-3, climate and energy policy analysis
- GIS and geospatial analysis (ArcGIS, QGIS)
- Project leadership, cross-departmental coordination, stakeholder management, translating business requirements into technical solutions

**Moderate match areas:**
- Full-stack web development: Next.js, React, TypeScript, PostgreSQL, API design
- E-commerce: WooCommerce architecture, UI/UX, SEO
- DevOps: Docker, Linux, GitHub Actions, CI/CD
- Java, Odoo, SPSS
- Data engineering and pipeline work (adjacent to his analysis work, not his stated core)

**Weak match areas (do not claim, flag as gaps):**
- Classical ML engineering at depth: training and tuning models, MLOps platforms, feature stores, model serving at scale
- Cloud platform certification-level depth (AWS/Azure/GCP architecture)
- Enterprise software engineering at senior-specialist depth in a single stack, and large-codebase software architecture
- Line management of direct reports (project leadership yes, people leadership no)
- Regulated financial reporting, audit, or accounting (CSRD/ESRS assurance work goes beyond his documented carbon-accounting experience)
- Sales, business development, and revenue ownership

### 2. Experience Match (0-100)
Does work history align with what they're looking for?

| Score | Meaning |
|-------|---------|
| 80-100 | Direct experience in the same domain and role type |
| 60-79 | Related experience, transferable skills clear |
| 40-59 | Adjacent experience, would need to make the case |
| 0-39 | Unrelated experience |

**Strong (direct, documented experience):**
- IT systems leadership and digital transformation in an SME/institute context (IKAMED, Feb 2024-present)
- Sustainability strategy and corporate carbon accounting (Gadget Entertainment Group AG, WWF Schweiz, Stadt Zürich)
- Climate and energy policy analysis and advocacy (WWF Schweiz, Stadt Zürich)
- Project leadership across departments and organisations (Stadt Zürich environmental report, 12 departments)
- E-commerce and AI-integration project delivery (Marco Di Renzo Retail AG, Apr 2025-present)
- Applied statistical research and first-author scientific publication (WSL, ETH)

**Moderate (adjacent, needs the case made):**
- Software/AI product development roles: he has shipped AI-integrated applications, but as a project lead and builder, not inside an engineering organisation
- Consulting and advisory roles: strong advisory content in his work, but no agency or consultancy employment on the CV
- Nonprofit and public-sector programme management: real but mostly at internship or volunteer-board level
- Marketing and communications: genuine exposure via Biovision, SRF, and cross-media campaigns, but not a core professional track

**Entry-level / limited (do not oversell):**
- ML engineering and data science roles at industry seniority
- Enterprise architecture and senior software engineering
- People management and team leadership with direct reports
- Any role requiring a track record of P&L or revenue ownership

**Seniority calibration:** Roughly 5-6 years of substantive post-Master professional experience (2018-present, with travel gaps), plus student and civil-service work before that. He fits **mid-level to senior individual contributor and project-lead** postings. Head-of-department and 10-plus-years postings are a stretch that should be flagged, not quietly reframed.

### 3. Behavioral/Culture Fit (0-100)
Does the role and company culture match the behavioral profile?

| Score | Meaning |
|-------|---------|
| 80-100 | Culture strongly matches behavioral preferences |
| 60-79 | Mixed signals but mostly compatible |
| 40-59 | Some friction areas |
| 0-39 | Significant culture mismatch |

**Red flags to research:** Department disorganization, work dominated by maintenance over development, poor chemistry with leadership, culture mismatches. Check reviews, media coverage, LinkedIn connections, and network contacts for insider perspective.

### 4. Location & Logistics (Pass/Fail + Notes)
- Within commute range: PASS
- Remote with occasional office: PASS
- Requires relocation: FAIL (deal-breaker)
- Frequent international travel: FLAG (discuss with user)

### 5. Career Alignment & Motivation (0-100)
Does this role advance career goals and contain tasks that energize?

| Score | Meaning |
|-------|---------|
| 80-100 | Strongly aligned with career direction, clear growth path |
| 60-79 | Good role but only partially aligned with long-term goals |
| 40-59 | Decent job but doesn't build toward career goals |
| 0-39 | Dead end or backwards step |

**Career goals** (three target directions, roughly equal priority):

1. **AI, digital transformation, and IT leadership.** Building on IKAMED and the freelance AI work. Titles: Digital Transformation Manager, AI Solutions Lead, Leiter IT/Digitalisierung, IT-Projektleiter, Innovation Manager.
2. **Sustainability x technology hybrid.** The intersection he already brands himself on: ESG data and reporting tooling, GreenTech, sustainability software, carbon-accounting platforms, climate data products. This is his most differentiated positioning and the one with the least competition.
3. **Consulting and strategy.** Strategieberatung at consultancies or agencies covering sustainability, digitalisation, or both. Advisory and delivery side, not acquisition.

Pure sustainability/ESG roles with no technology component are acceptable but score lower on career alignment than any of the three above, since they leave half his profile idle. Pure software-engineering roles with no strategy or domain component score lower for the same reason in reverse.

**Motivation filter:** Evaluate not just whether he *can* do the tasks, but whether the tasks will *energize* him.

- **Tasks that energize:** building and implementing (shipping something that goes live), analysis and data work (statistics, GIS, evidence into defensible conclusions), strategy and concept work (designing strategies, monitoring systems, roadmaps). A role hitting all three scores highest; one hitting only one will feel narrow.
- **Tasks that drain:** routine maintenance and support (ticket queues, keep-the-lights-on), documentation and reporting produced for its own sake, rigid hierarchy with slow decisions and little autonomy, sales and cold acquisition.
- **Non-task factors:** degree of autonomy (high need), decision-making distance from the work (must be short), team size (prefers small with broad ownership), company values on sustainability (must be genuine, not decorative).

**Life situation alignment:**

- **Security:** Currently employed at IKAMED plus freelance income from Marco Di Renzo Retail AG. He is searching from a position of stability, not necessity, so he can afford to be selective and should be. Do not recommend a weak-fit role on the argument that it beats unemployment.
- **Flexibility:** Zürich-based with no relocation. Commute radius approx. 45 minutes by public transit. Hybrid or remote flexibility is a hard requirement.
- **Professional development:** Wants to deepen the AI and digital-transformation side without discarding the sustainability domain expertise. Value roles that let both grow together; discount roles that force him to abandon one permanently.

### Deal-breakers (hard filters, applied before scoring)

A posting that hits any of these is **not scored and not drafted**. Report it to the user with the quoted posting wording, since he may know something the profile does not.

1. **Relocation, or a commute beyond the ~45-minute radius from Zürich.** Zürich city and canton, Zug, Baden, Winterthur, and Aarau are acceptable; Bern, Basel, Luzern, and St. Gallen are too far for a daily commute.
2. **No hybrid or remote flexibility.** Five mandatory on-site days per week with no flexibility.
3. **Values conflict.** Employers whose business contradicts his sustainability commitment (fossil fuels, and roles whose actual content is greenwashing rather than substantive sustainability work).
4. **Pure maintenance role.** No development, no new projects, nothing to build.

### Eligibility note

Jérôme is a **Swiss citizen**, so the eligibility gate above passes automatically for Swiss postings and no work permit is required. It still applies to postings outside Switzerland: EU and UK roles need standard third-country permit handling, and any posting requiring citizenship of another country or a national security clearance fails the gate.

### 6. Salary Benchmark (Optional)

**Market reference range (Zürich, mid-to-senior, approx. 6 years post-MSc experience).** Derived from Swiss market data during `/setup`, July 2026. Jérôme **has not stated a personal minimum or expectation** — these are market figures for orientation only. Confirm with him before using any number in a negotiation, and never quote a figure to an employer on the basis of this table.

| Direction | Indicative annual gross |
|-----------|------------------------|
| AI / digital transformation / IT lead | CHF 110,000 - 135,000 |
| Consulting & strategy | CHF 110,000 - 140,000 |
| Sustainability x technology hybrid | CHF 105,000 - 130,000 |
| Sustainability / ESG (domain-only) | CHF 95,000 - 120,000 |
| Public sector / NGO | CHF 90,000 - 115,000 |

Underlying market data: IT-Projektleiter in Kanton Zürich averages roughly CHF 118,000, Switzerland-wide roughly CHF 122,000 with a 25th-75th percentile band of CHF 109,000-144,000; Digital Transformation Specialist averages roughly CHF 136,500; Sustainability Manager in Zürich averages roughly CHF 101,000, rising to roughly CHF 125,000 at 8+ years. Sources vary widely by methodology, so treat these as an order of magnitude, not a precise figure.

**How to use this when evaluating a posting:**
- A posting whose stated range sits clearly *below* the relevant row is worth flagging to him explicitly, especially since he is searching from employment and does not need to accept a downgrade.
- The sustainability and public-sector rows are genuinely lower than the technical rows. When a sustainability-only role scores well on every other dimension, name the likely compensation trade-off rather than leaving him to discover it at offer stage.
- Most Swiss postings omit salary entirely. Do not speculate about a specific employer's figure in a fit evaluation; say the posting is silent and reference the range above.
- Refresh these figures if the search runs long, salary data ages quickly.

If the salary lookup tool is configured (`salary_data.json` exists), look up the company:
```
python salary_lookup.py "<Company Name>" --json
```

If a city is known from the posting, add `--city "<City>"` to narrow results.

Present findings as:
```
### Salary Benchmark
| Metric | Value |
|--------|-------|
| [Category] index | XX.X (+/-X.X% vs baseline) |
| Overall index | XX.X (+/-X.X% vs baseline) |
```

Interpret results relative to the baseline defined in the data file's metadata. For index-based data, higher typically means above-market compensation.

If the salary tool is not configured, skip this section.

## Output Format

Present the evaluation as:

```
## Job Fit Evaluation: [Role] at [Company]

| Dimension | Score | Notes |
|-----------|-------|-------|
| Technical Skills | XX/100 | [brief note] |
| Experience Match | XX/100 | [brief note] |
| Behavioral Fit | XX/100 | [brief note] |
| Location | PASS/FAIL | [brief note] |
| Career Alignment | XX/100 | [brief note] |

**Overall Score: XX/100** (weighted average of scored dimensions)

### Verdict: [Strong Fit / Good Fit / Moderate Fit / Weak Fit / Poor Fit]

### Key Strengths for This Role
- [bullet points]

### Gaps to Address
- [bullet points]

### Recommendation
[1-2 sentences: apply/skip/apply with caveats]

### Company Research Checklist
- [ ] Checked company website (mission, values, recent news)
- [ ] Checked review sites (Glassdoor, Jobindex, etc.)
- [ ] Checked LinkedIn for team size, recent hires, connections
- [ ] Checked media for restructuring, growth, or workplace issues
- [ ] Identified network contacts who may know the team/manager
```

## Weighting
- Technical Skills: 30%
- Experience Match: 25%
- Behavioral Fit: 15%
- Career Alignment: 30%

(Location is pass/fail, not weighted)

## Thresholds
- **Strong Fit** (75+): Definitely apply, tailor everything
- **Good Fit** (60-74): Apply, address gaps in cover letter
- **Moderate Fit** (45-59): Consider carefully, discuss with user
- **Weak Fit** (30-44): Probably skip unless strategic reasons
- **Poor Fit** (<30): Skip

## Pre-Application: Call the Employer (Best Practice)

Before writing the application, consider whether the candidate should call the contact person listed in the posting. **Only call if there are substantive questions** - never call just to "be remembered."

### When to Suggest Calling
- The posting has unclear or ambiguous requirements
- It's unclear which competencies are essential vs. nice-to-have
- The role description is vague about day-to-day tasks
- There's a named contact person who invites questions

### Good Questions to Ask
- "What are the primary challenges in this role?"
- "How is time typically divided across the listed responsibilities?"
- "Which competencies are most critical for success in this position?"
- "What does success look like in the first 6-12 months?"

### Rules for the Call
- Prepare a 30-second "elevator pitch" about your background in case they ask
- The call's purpose is **gathering information**, not delivering a pitch
- Take notes - use what you learn to tailor the application
- Reference the conversation naturally in the cover letter ("After speaking with [name], I was especially drawn to...")
