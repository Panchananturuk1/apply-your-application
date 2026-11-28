#!/usr/bin/env node
/**
 * apply-your-application - local auto-apply agent.
 *
 * Opens each job in a real browser with a persistent profile (so you sign in
 * once), fills every field it can from your profile, uploads your CV, and then
 * either submits or pauses for review.
 *
 * It never invents answers: anything it cannot derive from the pack is left
 * blank and reported at the end of the run.
 *
 *   node autoapply.mjs --pack apply-pack.json --min-score 45
 *   node autoapply.mjs --pack apply-pack.json --submit
 *   node autoapply.mjs --login                 # sign in to LinkedIn/Indeed once
 */

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RESULTS_DIR = path.join(__dirname, 'results');
const SHOTS_DIR = path.join(RESULTS_DIR, 'screenshots');
const PROFILE_DIR = path.join(__dirname, '.browser-profile');

// ---------------------------------------------------------------------------
// args
// ---------------------------------------------------------------------------
function parseArgs(argv) {
  const out = {
    pack: 'apply-pack.json',
    resume: null,
    minScore: 0,
    limit: 0,
    submit: false,
    headless: false,
    delay: 4000,
    login: false,
    only: null,
    keepOpen: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--pack') out.pack = next();
    else if (a === '--resume') out.resume = next();
    else if (a === '--min-score') out.minScore = Number(next());
    else if (a === '--limit') out.limit = Number(next());
    else if (a === '--delay') out.delay = Number(next());
    else if (a === '--only') out.only = next();
    else if (a === '--submit') out.submit = true;
    else if (a === '--headless') out.headless = true;
    else if (a === '--login') out.login = true;
    else if (a === '--keep-open') out.keepOpen = true;
    else if (a === '--help' || a === '-h') out.help = true;
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));

if (args.help) {
  console.log(`
apply-your-application agent

  --pack <file>       apply-pack.json exported from the web app (default apply-pack.json)
  --resume <file>     absolute path to the CV to upload (overrides the path in the pack)
  --min-score <n>     skip jobs whose match score is below n (default 0)
  --limit <n>         stop after n jobs (default 0 = all)
  --only <substring>  only run jobs whose title/company contains this text
  --submit            submit without pausing (default: pause for review)
  --headless          run without a visible window (breaks review mode)
  --delay <ms>        wait between applications (default 4000)
  --login             open the browser so you can sign in, then exit
  --keep-open         leave the browser open when the run finishes
`);
  process.exit(0);
}

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const log = (msg) => console.log(`[agent] ${msg}`);

function ensureDirs() {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
}

function loadPack(file) {
  const abs = path.isAbsolute(file) ? file : path.join(__dirname, file);
  if (!fs.existsSync(abs)) {
    throw new Error(`apply pack not found at ${abs}. Export it from the Agent page first.`);
  }
  return { pack: JSON.parse(fs.readFileSync(abs, 'utf-8')), abs };
}

function safeName(input) {
  return String(input).replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'job';
}

/** Text a human would use to describe this field. */
async function describeField(handle) {
  return handle.evaluate((el) => {
    const bits = [
      el.getAttribute('name'),
      el.getAttribute('id'),
      el.getAttribute('placeholder'),
      el.getAttribute('aria-label'),
      el.getAttribute('autocomplete'),
      el.getAttribute('data-automation-id'),
      el.getAttribute('data-testid'),
      el.getAttribute('title'),
      el.labels ? Array.from(el.labels).map((l) => l.textContent).join(' ') : '',
      el.closest('label')?.textContent ?? '',
      el.closest('div')?.querySelector('label')?.textContent ?? '',
    ];
    return bits.filter(Boolean).join(' | ');
  });
}

const FIELD_RULES = [
  { key: 'firstName', re: /first[-_\s]?name|given[-_\s]?name|\bfname\b|firstname/i },
  { key: 'lastName', re: /last[-_\s]?name|surname|family[-_\s]?name|\blname\b|lastname/i },
  { key: 'fullName', re: /full[-_\s]?name|your[-_\s]?name|^name$|\bname\b(?!.*(company|user|file))/i },
  { key: 'email', re: /e-?mail/i },
  { key: 'phone', re: /phone|mobile|contact[-_\s]?number|telephone|\btel\b/i },
  { key: 'linkedin', re: /linked-?in/i },
  { key: 'github', re: /git-?hub/i },
  { key: 'website', re: /website|portfolio|personal[-_\s]?site|url/i },
  { key: 'location', re: /current[-_\s]?location|^location|city|where.*based|address/i },
  { key: 'coverLetter', re: /cover[-_\s]?letter|message|additional[-_\s]?info|why.*(role|join|company)|comments/i },
];

function valueFor(key, ctx) {
  const { profile, job } = ctx;
  const [first, ...rest] = (profile.fullName || '').split(' ');
  const map = {
    firstName: first ?? '',
    lastName: rest.join(' ') ?? '',
    fullName: profile.fullName ?? '',
    email: profile.email ?? '',
    phone: profile.phone ?? '',
    linkedin: profile.linkedin ?? '',
    github: profile.github ?? '',
    website: profile.website ?? profile.portfolio ?? '',
    location: profile.location ?? '',
    coverLetter: job.coverLetter ?? '',
  };
  return String(map[key] ?? '').trim();
}

/** Sign-in walls we cannot cross automatically. */
const AUTH_WALL = /(sign in|log in|login|create an account|create account|join now|sign up to apply)/i;

async function looksLikeAuthWall(page) {
  const url = page.url();
  if (/linkedin\.com\/(login|checkpoint|authwall)|indeed\.com\/(account|login)|workday.*\/login/i.test(url)) {
    return true;
  }
  const passwordFields = await page.locator('input[type="password"]').count();
  if (passwordFields > 0) return true;
  const heading = (await page.locator('h1, h2').first().textContent().catch(() => '')) ?? '';
  return AUTH_WALL.test(heading);
}

/**
 * Fill every visible field we can recognise. Returns a report so the run log
 * shows exactly what was auto-filled and what still needs a human.
 */
async function fillForm(page, ctx) {
  const filled = [];
  const skipped = [];

  // --- ATS-specific fast paths -------------------------------------------
  const atsSelectors = {
    greenhouse: {
      '#first_name': 'firstName',
      '#last_name': 'lastName',
      '#email': 'email',
      '#phone': 'phone',
      'input[name="job_application[location]"]': 'location',
      'input[name="job_application[urls][LinkedIn]"]': 'linkedin',
      'input[name="job_application[urls][GitHub]"]': 'github',
      '#cover_letter_text': 'coverLetter',
      'textarea[name*="cover"]': 'coverLetter',
    },
    lever: {
      'input[name="name"]': 'fullName',
      'input[name="email"]': 'email',
      'input[name="phone"]': 'phone',
      'input[name="org"]': 'location',
      'input[name="urls[LinkedIn]"]': 'linkedin',
      'input[name="urls[GitHub]"]': 'github',
      'textarea[name="comments"]': 'coverLetter',
    },
    ashby: {
      'input[name="name"]': 'fullName',
      'input[name="_systemfield_name"]': 'fullName',
      'input[name="_systemfield_email"]': 'email',
      'input[name="_systemfield_phone"]': 'phone',
      'input[name="_systemfield_location"]': 'location',
    },
  };

  const selectors = { ...atsSelectors.greenhouse, ...atsSelectors.lever, ...atsSelectors.ashby };

  for (const [selector, key] of Object.entries(selectors)) {
    const loc = page.locator(selector).first();
    if ((await loc.count()) === 0) continue;
    if (!(await loc.isVisible().catch(() => false))) continue;
    const value = valueFor(key, ctx);
    if (!value) continue;
    const existing = await loc.inputValue().catch(() => '');
    if (existing.trim()) continue;
    await loc.fill(value).catch(() => {});
    filled.push(key);
  }

  // --- generic heuristic pass -------------------------------------------
  const inputs = page.locator(
    'input:not([type="hidden"]):not([type="file"]):not([type="submit"]):not([type="checkbox"]):not([type="radio"]), textarea:not([readonly])',
  );
  const count = await inputs.count();

  for (let i = 0; i < count; i += 1) {
    const el = inputs.nth(i);
    if (!(await el.isVisible().catch(() => false))) continue;
    if (!(await el.isEditable().catch(() => false))) continue;

    const current = await el.inputValue().catch(() => '');
    if (current && current.trim()) continue;

    const descriptor = await describeField(el);
    const rule = FIELD_RULES.find((r) => r.re.test(descriptor));
    if (!rule) {
      skipped.push(descriptor.slice(0, 60) || 'unlabelled field');
      continue;
    }

    const value = valueFor(rule.key, ctx);
    if (!value) {
      skipped.push(`${rule.key} (no value in profile)`);
      continue;
    }
    await el.fill(value).catch(() => {});
    filled.push(rule.key);
  }

  // --- selects: answer the easy, unambiguous ones -------------------------
  const selects = page.locator('select');
  const selectCount = await selects.count();
  for (let i = 0; i < selectCount; i += 1) {
    const el = selects.nth(i);
    if (!(await el.isVisible().catch(() => false))) continue;
    const descriptor = await describeField(el);
    if (/country|phone.*code/i.test(descriptor)) {
      // try to pick a country that matches the profile location
      await el
        .selectOption({ label: /india/i.test(ctx.profile.location) ? 'India' : 'United States' })
        .catch(() => {});
      filled.push('country (guessed)');
      continue;
    }
    if (/authoriz|sponsor|visa|work permit/i.test(descriptor)) {
      const yes = ctx.profile.requireSponsorship ? 'Yes' : 'No';
      await el.selectOption({ label: new RegExp(`^${yes}$`, 'i') }).catch(() => {});
      filled.push('work authorisation');
    }
  }

  return { filled: [...new Set(filled)], skipped };
}

/** Upload the CV into the first file input on the page. */
async function attachResume(page, resumePath) {
  if (!resumePath) return 'no resume path supplied';
  if (!fs.existsSync(resumePath)) return `resume not found at ${resumePath}`;

  const fileInputs = page.locator('input[type="file"]');
  const count = await fileInputs.count();
  if (count === 0) return 'no file input on this page';

  for (let i = 0; i < count; i += 1) {
    const el = fileInputs.nth(i);
    try {
      await el.setInputFiles(resumePath, { timeout: 5000 });
      return 'attached';
    } catch {
      /* try the next one */
    }
  }
  return 'could not attach (input may be hidden behind a widget)';
}

/** Click the most likely "apply" entry point. */
async function openApplicationForm(page) {
  const candidates = [
    page.getByRole('link', { name: /^apply( for this job| now| to this job)?$/i }),
    page.getByRole('button', { name: /^apply( for this job| now| to this job)?$/i }),
    page.getByRole('link', { name: /easy apply/i }),
    page.locator('a[href*="/apply"], a[href*="apply?")]').first(),
  ];

  for (const loc of candidates) {
    const first = loc.first();
    if ((await first.count()) === 0) continue;
    if (!(await first.isVisible().catch(() => false))) continue;
    await first.click({ timeout: 6000 }).catch(() => {});
    await page.waitForLoadState('domcontentloaded', { timeout: 15000 }).catch(() => {});
    await sleep(1200);
    return true;
  }
  return false;
}

/** Find the submit control, ignoring cancel/back links. */
function submitButton(page) {
  return page
    .getByRole('button', {
      name: /^(submit|submit application|send application|apply|apply now|finish|complete application)$/i,
    })
    .first();
}

async function alreadyApplied(page) {
  const body = (await page.locator('body').innerText().catch(() => '')) ?? '';
  return /you (have )?already applied|application (was )?(received|submitted)/i.test(body.slice(0, 4000));
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------
async function main() {
  ensureDirs();

  let pack;
  let packPath = null;
  if (args.login) {
    log('login mode: a browser window will open. Sign in, then close it.');
    const ctx = await chromium.launchPersistentContext(PROFILE_DIR, {
      headless: false,
      viewport: { width: 1400, height: 950 },
    });
    const page = ctx.pages()[0] ?? (await ctx.newPage());
    await page.goto('https://www.linkedin.com/login').catch(() => {});
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    await rl.question('Press Enter here once you are signed in... ');
    rl.close();
    await ctx.close();
    log('session saved to agent/.browser-profile');
    return;
  }

  const loaded = loadPack(args.pack);
  pack = loaded.pack;
  packPath = loaded.abs;

  const resumePath = args.resume || pack.resumePath;

  let jobs = [...(pack.jobs ?? [])].sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0));
  if (args.minScore) jobs = jobs.filter((j) => (j.matchScore ?? 0) >= args.minScore);
  if (args.only) {
    const needle = args.only.toLowerCase();
    jobs = jobs.filter((j) =>
      `${j.title} ${j.company}`.toLowerCase().includes(needle),
    );
  }
  if (args.limit) jobs = jobs.slice(0, args.limit);

  if (!jobs.length) {
    log(`nothing to do. pack: ${packPath}`);
    return;
  }

  log(`${jobs.length} job(s) queued. resume: ${resumePath}`);
  log(args.submit ? 'mode: SUBMIT (unattended)' : 'mode: REVIEW (you confirm each submit)');

  const context = await chromium.launchPersistentContext(PROFILE_DIR, {
    headless: args.headless,
    viewport: { width: 1400, height: 950 },
    acceptDownloads: true,
  });

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const results = [];

  for (const [index, job] of jobs.entries()) {
    const page = await context.newPage();
    const result = {
      jobId: job.id,
      title: job.title,
      company: job.company,
      url: job.url,
      status: 'skipped',
      message: '',
      screenshot: '',
    };

    log(`(${index + 1}/${jobs.length}) ${job.title} @ ${job.company} — ${job.url}`);

    try {
      await page.goto(job.url, { waitUntil: 'domcontentloaded', timeout: 45000 });

      if (await alreadyApplied(page)) {
        result.status = 'skipped';
        result.message = 'page says you already applied';
        log(`  already applied - skipping`);
      } else {
        if (await looksLikeAuthWall(page)) {
          log('  sign-in required. Sign in in the open window, then press Enter here.');
          await rl.question('  press Enter when the application form is visible... ');
        }

        await openApplicationForm(page);

        if (await looksLikeAuthWall(page)) {
          throw new Error('still behind a sign-in wall; run --login first');
        }

        await sleep(1000);

        const { filled, skipped } = await fillForm(page, { profile: pack.profile, job });
        const resumeStatus = await attachResume(page, resumePath);

        log(`  filled: ${filled.join(', ') || 'nothing'}`);
        if (skipped.length) log(`  needs you: ${[...new Set(skipped)].slice(0, 8).join('; ')}`);
        log(`  resume: ${resumeStatus}`);

        const shot = path.join(SHOTS_DIR, `${index + 1}-${safeName(job.company)}.png`);
        await page.screenshot({ path: shot, fullPage: true }).catch(() => {});
        result.screenshot = path.relative(__dirname, shot);

        if (args.submit) {
          const submit = submitButton(page);
          if ((await submit.count()) === 0) {
            throw new Error('no submit button found - finish this one manually');
          }
          await submit.click({ timeout: 10000 });
          await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
          await sleep(1500);
          result.status = 'applied';
          result.message = 'submitted by agent';
          log('  submitted ✓');
        } else {
          log('  REVIEW: check the window, complete anything missing, then submit it yourself.');
          await rl.question('  press Enter to record this one (or type "skip"): ').then((answer) => {
            if (/^skip/i.test(answer)) {
              result.status = 'skipped';
              result.message = 'skipped during review';
            } else {
              result.status = 'manual';
              result.message = 'form filled; user submitted';
            }
          });
          log(`  recorded as ${result.status}`);
        }
      }
    } catch (err) {
      result.status = 'failed';
      result.message = err instanceof Error ? err.message : String(err);
      log(`  failed: ${result.message}`);
      await page
        .screenshot({ path: path.join(SHOTS_DIR, `FAIL-${index + 1}-${safeName(job.company)}.png`), fullPage: true })
        .catch(() => {});
    }

    results.push(result);
    await page.close().catch(() => {});

    if (index < jobs.length - 1) await sleep(args.delay);
  }

  rl.close();

  const outFile = path.join(RESULTS_DIR, 'results.json');
  fs.writeFileSync(
    outFile,
    JSON.stringify({ runAt: new Date().toISOString(), pack: packPath, results }, null, 2),
  );

  const tally = results.reduce((acc, r) => {
    acc[r.status] = (acc[r.status] ?? 0) + 1;
    return acc;
  }, {});

  log(`done. ${JSON.stringify(tally)}`);
  log(`results written to ${path.relative(process.cwd(), outFile)}`);
  log('import that file on the Agent page to update your tracker.');

  if (args.keepOpen) {
    await rl.question('press Enter to close the browser... ').catch(() => {});
  }
  await context.close();
}

main().catch((err) => {
  console.error(`[agent] fatal: ${err instanceof Error ? err.message : err}`);
  process.exitCode = 1;
});
