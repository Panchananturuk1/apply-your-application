import type { Job } from './types';

/** Whole days between `iso` and now. Invalid/future dates collapse to 0. */
export function ageInDays(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  const diff = Date.now() - t;
  if (diff < 0) return 0;
  return Math.floor(diff / 86_400_000);
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** Turn any string into a url/id safe slug. */
export function slug(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/** Strip html tags and collapse whitespace so descriptions are safe to show. */
export function stripHtml(html: string | null | undefined): string {
  if (!html) return '';
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|li|div|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const INDIA_PATTERN =
  /\b(india|bengaluru|bangalore|hyderabad|pune|mumbai|chennai|delhi|noida|gurgaon|gurugram|kolkata|ahmedabad|kochi|cochin|jaipur|indore|coimbatore|thiruvananthapuram|trivandrum|mysore|mysuru|nagpur|chandigarh|vizag|visakhapatnam)\b/i;

const REMOTE_PATTERN =
  /\b(remote|anywhere|work from home|wfh|distributed|telecommute|home[- ]based|worldwide|global)\b/i;

export function looksIndia(location: string): boolean {
  return INDIA_PATTERN.test(location || '');
}

export function looksRemote(location: string, description = ''): boolean {
  return (
    REMOTE_PATTERN.test(location || '') || REMOTE_PATTERN.test(description.slice(0, 400))
  );
}

/** De-duplicate an array keeping the first occurrence of `key`. */
export function uniqueBy<T>(items: T[], key: (item: T) => string): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    const k = key(item);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(item);
  }
  return out;
}

/** Drain an unknown error into a readable message. */
export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** fetch json with a hard timeout; throws on non-2xx. */
export async function fetchJson<T>(
  url: string,
  init: RequestInit = {},
  timeoutMs = 12_000,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'apply-your-application/1.0',
        ...(init.headers ?? {}),
      },
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${res.statusText} for ${url}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export const emptyJob = (): Job => ({
  id: '',
  title: '',
  company: '',
  location: '',
  country: '',
  remote: false,
  url: '',
  source: '',
  description: '',
  salary: '',
  postedAt: null,
  ageDays: null,
  tags: [],
  matchScore: 0,
  matchedSkills: [],
});

export function formatSalary(min?: number | null, max?: number | null, currency = ''): string {
  const fmt = (n: number) =>
    n >= 1000 ? `${Math.round(n / 1000)}k` : String(Math.round(n));
  if (min && max) return `${currency}${fmt(min)} - ${currency}${fmt(max)}`;
  if (min) return `${currency}${fmt(min)}+`;
  if (max) return `up to ${currency}${fmt(max)}`;
  return '';
}

export function relativeAge(ageDays: number | null): string {
  if (ageDays === null) return 'date unknown';
  if (ageDays === 0) return 'today';
  if (ageDays === 1) return '1 day ago';
  return `${ageDays} days ago`;
}
