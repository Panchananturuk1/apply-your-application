import type { Job, Profile } from './types';
import { clamp } from './util';

const SENIOR_PATTERN =
  /\b(senior|sr\.?|lead|principal|staff|architect|head of|manager|director|vp|chief|distinguished|fellow)\b/i;
const JUNIOR_PATTERN = /\b(junior|jr\.?|associate|entry[- ]level|graduate|intern|trainee|fresher)\b/i;

/** True when a title advertises a level above the 2-4 year / associate band. */
export function isSeniorTitle(title: string): boolean {
  return SENIOR_PATTERN.test(title || '');
}

/**
 * Score a job 0-100 against the profile.
 * Signals: skill overlap in title/tags/description, target-title hit,
 * seniority alignment with the 2-4 year band, and remote friendliness.
 */
export function scoreJob(job: Job, profile: Profile): { score: number; matched: string[] } {
  const title = (job.title || '').toLowerCase();
  const haystack = `${job.title} ${job.company} ${job.tags.join(' ')} ${job.description}`.toLowerCase();

  const matched: string[] = [];
  for (const skill of profile.skills) {
    const needle = skill.toLowerCase();
    if (needle.length < 2) continue;
    if (haystack.includes(needle)) matched.push(skill);
  }

  let score = 0;

  // Skill overlap: 5 points each, capped at 45.
  score += clamp(matched.length * 5, 0, 45);

  // Target title appears in the posting title: strong signal.
  const titleHit = profile.titles.some((t) => title.includes(t.toLowerCase()));
  if (titleHit) score += 25;

  // Keywords from the search box present in the title: medium signal.
  const titleWords = title.split(/[^a-z0-9.#+]+/i).filter((w) => w.length > 2);
  if (titleWords.some((w) => profile.skills.some((s) => s.toLowerCase() === w))) {
    score += 8;
  }

  // Seniority alignment for a 2-4 year band.
  if (SENIOR_PATTERN.test(title)) score -= 20;
  if (JUNIOR_PATTERN.test(title)) score += 6;
  if (/\b(engineer|developer|programmer)\b/i.test(title)) score += 6;

  // Remote is the user's stated preference.
  if (job.remote) score += 8;

  // Freshness nudge: newer is better, but only mildly.
  if (job.ageDays !== null) {
    if (job.ageDays <= 3) score += 4;
    else if (job.ageDays <= 7) score += 2;
  }

  return { score: clamp(Math.round(score), 0, 100), matched: matched.slice(0, 12) };
}

/** Relevance gate: drop postings that clearly are not software roles. */
const NON_SOFTWARE =
  /\b(sales|account executive|recruit|nurse|driver|warehouse|barista|chef|cook|cleaner|security guard|teacher|cashier|hair|beauty|truck|marketing manager|seo specialist|content writer|copywriter|graphic designer|office assistant|administrative assistant|virtual assistant|data entry|bookkeep|customer (service|support) (rep|agent|associate))\b/i;

/** Non-English titles (the EU job boards are full of them) are noise here. */
const NON_ENGLISH_TITLE =
  /(\(m\/w\/d\)|\(w\/m\/d\)|\(f\/m\/d\)|\(m\/f\/d\)|\(h\/f\)|entwickler|berater|spezialist|mitarbeiter|ingenieur|developpeur|desarrollador|sviluppatore|ontwikkelaar)/i;

/** Roles well above the 2-4 year band. */
const TOO_SENIOR =
  /\b(director|vp|vice[- ]president|chief|cto|head of|principal|distinguished|fellow|postdoc)\b/i;

export function isRelevant(job: Job): boolean {
  const title = job.title || '';
  if (!title) return false;
  if (NON_SOFTWARE.test(title)) return false;
  if (NON_ENGLISH_TITLE.test(title)) return false;
  if (TOO_SENIOR.test(title)) return false;
  return true;
}

/** Drop roles far outside the 2-4 year band when the title advertises it. */
export function withinExperienceBand(job: Job, minYears: number, maxYears: number): boolean {
  const text = `${job.title} ${job.description.slice(0, 600)}`;
  const m = text.match(/(\d{1,2})\s*\+?\s*(?:to|-|–)\s*(\d{1,2})\s*years?/i);
  if (m) {
    const lo = Number(m[1]);
    const hi = Number(m[2]);
    if (hi < minYears - 1) return false;
    if (lo > maxYears + 3) return false;
  }
  const single = text.match(/(\d{1,2})\s*\+\s*years?/i);
  if (single) {
    const lo = Number(single[1]);
    if (lo > maxYears + 3) return false;
  }
  return true;
}
