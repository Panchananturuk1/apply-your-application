# Apply Your Application

An IT job-search and assisted auto-apply workspace, tuned for **Panchanan Turuk** — a full
stack developer with 3+ years across **.NET Core (C#), Java Spring Boot, Angular, React,
Python, Azure and AWS** — who wants **remote roles outside India (US / UK / Singapore)**.

It does three things:

1. **Finds fresh jobs.** Queries six boards, normalises them into one shape, and drops
   anything older than a configurable window (**20 days by default**).
2. **Scores and tailors.** Ranks every posting against your skills, then writes an
   ATS-friendly cover letter per job.
3. **Applies.** Exports an `apply-pack.json` that a local Playwright agent uses to open each
   posting, fill the form from your profile, upload your CV and submit — or pause for review.

---

## Why the agent runs locally

Fully automated submission to LinkedIn / Indeed / Workday from a server is not possible: those
sites require a signed-in browser session and their terms forbid it. So the web app does the
thinking (search, filter, score, tailor) and the agent does the clicking **on your machine,
inside your own browser profile**.

By default the agent stops on the filled form and waits for you to press Enter. Pass
`--submit` to let it send forms unattended. It never invents answers — anything it cannot
derive from your profile is left blank and printed at the end of the run.

---

## Quick start

```bash
npm install
cp .env.example .env.local     # then add the Adzuna + Jooble keys
npm run dev                    # http://localhost:3000
```

Then:

1. **Profile & resume** → upload `Panchanan_Turuk_CV.pdf`. The app reads it and prefills your
   profile; check the fields and save.
2. **Job search** → pick a country, keep *Remote only* and *Posted within 20 days*, hit
   **Search latest jobs**.
3. **Prepare application** on any card → review the generated cover letter → either apply
   manually, or **Add to apply queue**.
4. **Auto-apply agent** → set the absolute path to your CV, **Download apply-pack.json**, move
   it into `agent/`, and run the agent (below).
5. **Applications** → import `agent/results/results.json` to sync the tracker, then export CSV.

---

## Environment variables

Every board is optional; the app skips a source with no key and tells you so in the UI.

| Variable | Required | Where to get it |
|---|---|---|
| `ADZUNA_APP_ID` | recommended | [developer.adzuna.com](https://developer.adzuna.com/) — free |
| `ADZUNA_APP_KEY` | recommended | same app registration |
| `JOOBLE_API_KEY` | recommended | [jooble.org/api/about](https://jooble.org/api/about) — free |
| `THE_MUSE_API_KEY` | optional | [themuse.com/developers](https://www.themuse.com/developers/api/v2) — keyless calls now 403 |
| `DEFAULT_MAX_AGE_DAYS` | no | defaults to `20` |

**Adzuna** is the important one: it is the only source with a real country index **and** a
reliable published date, which is what makes the "under 20 days" filter trustworthy.

### Keyless sources (always on)

| Board | Coverage |
|---|---|
| Remotive | Remote-only roles, publication dates |
| Jobicy | Remote roles by geo (USA, UK, Canada, EMEA, APAC, ANZ) |
| Arbeitnow | EU + remote, unix timestamps |

The Muse works too, but only with a free key — its public endpoint started returning 403 to
keyless callers.

---

## How filtering works

A posting survives only if **all** of these hold:

| Filter | Rule |
|---|---|
| Age | `posted ≤ maxAgeDays` (default 20). Postings with no date are kept and flagged *date unknown*. |
| Geography | India-based locations excluded when *Exclude India* is on. On-site roles must match the chosen country; remote roles pass from anywhere. |
| Remote | When *Remote only* is on, the posting must look remote (location or description). |
| Relevance | Titles such as sales, recruiting, warehouse or nursing are dropped. |
| Seniority | Postings advertising a band far outside your 2–4 years are dropped. |
| Duplicates | Same `title @ company` from two boards collapses into one row. |

Remaining jobs are scored 0–100 from skill overlap (up to 45), target-title hit (25),
role-word hit (8), seniority alignment, remote flag and freshness, then sorted by score and
recency. Anything below the **Minimum match score** slider (default 10) is hidden — set it to
0 to see the raw board output.

---

## Running the auto-apply agent

```bash
cd agent
npm install
npx playwright install chromium

# one-time: sign in to LinkedIn / Indeed inside the persistent profile
node autoapply.mjs --login

# review mode — fills the form, you press Enter to submit
node autoapply.mjs --pack apply-pack.json --min-score 45

# unattended
node autoapply.mjs --pack apply-pack.json --min-score 45 --submit
```

| Flag | Effect |
|---|---|
| `--pack <file>` | Apply pack exported from the Agent page (default `apply-pack.json`) |
| `--resume <file>` | Absolute CV path, overrides the path stored in the pack |
| `--min-score <n>` | Skip jobs scoring below `n` |
| `--limit <n>` / `--only <text>` | Run fewer jobs / filter by title or company |
| `--submit` | Submit without pausing for review |
| `--headless` | No visible window (incompatible with review mode) |
| `--delay <ms>` | Pause between applications (default 4000) |
| `--login` | Open the browser to sign in, then exit |

The agent knows the field layout of **Greenhouse**, **Lever** and **Ashby** by name, and falls
back to a label heuristic everywhere else (name, id, placeholder, `aria-label`, `autocomplete`,
nearby `<label>`). It fills name, email, phone, location, LinkedIn, GitHub, website and the
cover letter; it answers work-authorisation and country dropdowns; it warns you when it hits a
sign-in wall instead of guessing.

Results land in `agent/results/results.json` plus full-page screenshots, including
`FAIL-*.png` for anything that went wrong.

**Please keep `--delay` at a sane value.** Hammering a board gets accounts rate-limited.

---

## Project layout

```
app/
  page.tsx                 search dashboard: filters, results, apply drawer
  profile/page.tsx         resume upload + editable profile
  tracker/page.tsx         application tracker with CSV/JSON export
  agent/page.tsx           build the apply pack, import agent results
  api/
    jobs/route.ts          fan-out search across all boards
    config/route.ts        which sources are configured
    cover-letter/route.ts  tailored letter + short outreach note
    resume/parse/route.ts  PDF/DOCX/TXT -> text -> profile patch
components/
  SearchFilters.tsx  JobCard.tsx  ApplyPanel.tsx  ResumeUploader.tsx  NavLinks.tsx
lib/
  sources/                 adzuna, jooble, remotive, jobicy, arbeitnow, themuse + aggregator
  profile.ts               profile seeded from the CV (edit freely)
  score.ts                 match scoring, relevance and seniority gates
  coverLetter.ts           deterministic ATS-friendly letter
  resumeParse.ts           pdfjs + mammoth extraction and profile inference
  countries.ts util.ts types.ts client.ts
agent/
  autoapply.mjs            the Playwright agent
  package.json             its own dependency (playwright)
types/pdfjs-legacy.d.ts    typing shim for pdfjs-dist's Node build
```

## Scripts

```bash
npm run dev      # dev server on :3000
npm run build    # production build
npm run start    # serve the production build
npm run lint     # tsc --noEmit
```

## Honest limitations

- **No board guarantees a posted date.** Adzuna and The Muse do; Jooble and some feeds do not.
  Undated postings are kept and clearly marked rather than silently dropped.
- **Workday-style sites need an account.** The agent detects that and hands the job back to you
  instead of pretending it applied.
- **Custom questions vary per employer.** The agent fills what it can from your profile and
  reports the rest — it will not fabricate a notice period or a salary figure.
- **Keys are per-machine.** `.env.local` is gitignored; your CV and results stay local too.

## License

MIT — use it, fork it, point it at your own resume.
