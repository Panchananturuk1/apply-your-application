import type { Job } from '../types';
import { ageInDays, looksRemote } from '../util';

/** Parse dates in the loose formats job boards return (e.g. Jooble's 7-digit ms). */
export function parseLooseDate(input: unknown): string | null {
  if (input === null || input === undefined) return null;
  if (typeof input === 'number') {
    // unix seconds (Arbeitnow) vs unix ms
    const ms = input < 1e12 ? input * 1000 : input;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  if (typeof input !== 'string' || !input.trim()) return null;
  const trimmed = input.trim();
  // collapse ".0000000" to ".000" so Date.parse is happy
  const sanitised = trimmed.replace(/\.(\d{3})\d+(?=Z|[+-]\d{2}:?\d{2}|$)/, '.$1');
  const direct = Date.parse(sanitised);
  if (!Number.isNaN(direct)) return new Date(direct).toISOString();
  const loose = Date.parse(sanitised.replace(' ', 'T'));
  if (!Number.isNaN(loose)) return new Date(loose).toISOString();
  return null;
}

export interface RawJob {
  id: string;
  title: string;
  company: string;
  location: string;
  url: string;
  source: string;
  description?: string;
  salary?: string;
  postedAt?: string | null;
  tags?: string[];
  remote?: boolean;
  countryLabel?: string;
}

/** Normalise a raw board record into the app's Job shape. */
export function normalise(raw: RawJob): Job {
  const postedAt = raw.postedAt ?? null;
  const description = (raw.description ?? '').slice(0, 6000);
  const location = raw.location ?? '';
  const remote =
    raw.remote ?? looksRemote(location, description);

  return {
    id: `${raw.source}:${raw.id}`,
    title: (raw.title ?? '').trim(),
    company: (raw.company ?? '').trim() || 'Unknown company',
    location: location.trim() || 'Not specified',
    country: (raw.countryLabel ?? '').toLowerCase(),
    remote,
    url: raw.url,
    source: raw.source,
    description,
    salary: raw.salary ?? '',
    postedAt,
    ageDays: ageInDays(postedAt),
    tags: raw.tags ?? [],
    matchScore: 0,
    matchedSkills: [],
  };
}

/** True when the haystack mentions any of the query words. */
export function matchesKeywords(haystack: string, keywords: string): boolean {
  const words = keywords
    .toLowerCase()
    .split(/[^a-z0-9.#+]+/)
    .filter((w) => w.length > 2);
  if (!words.length) return true;
  const hay = haystack.toLowerCase();
  return words.some((w) => hay.includes(w));
}

/**
 * Boards without a server-side search (Remotive, Jobicy, Arbeitnow, The Muse)
 * return generic titles like "Senior Software Engineer", so the stack is only
 * mentioned in the body. Match title + tags + the opening of the description.
 */
export function matchesJobKeywords(
  job: { title: string; tags: string[]; description: string },
  keywords: string,
): boolean {
  return matchesKeywords(
    `${job.title} ${job.tags.join(' ')} ${job.description.slice(0, 1800)}`,
    keywords,
  );
}
