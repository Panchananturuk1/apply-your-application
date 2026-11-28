import type { CountryOption } from '../countries';
import type { Job, SearchParams } from '../types';
import { fetchJson, formatSalary, stripHtml } from '../util';
import { normalise, parseLooseDate } from './common';

interface AdzunaResult {
  id: string;
  title: string;
  created?: string;
  description?: string;
  redirect_url: string;
  salary_min?: number;
  salary_max?: number;
  company?: { display_name?: string };
  location?: { display_name?: string; area?: string[] };
  category?: { label?: string; tag?: string };
  contract_time?: string;
}

interface AdzunaResponse {
  results?: AdzunaResult[];
}

/**
 * Adzuna - the only source here with a true country index AND a real posted
 * date, which makes the "posted less than N days ago" filter trustworthy.
 * Free tier: register at https://developer.adzuna.com/
 */
export async function searchAdzuna(
  params: SearchParams,
  country: CountryOption,
): Promise<Job[]> {
  const appId = process.env.ADZUNA_APP_ID;
  const appKey = process.env.ADZUNA_APP_KEY;
  if (!appId || !appKey || !country.adzuna) return [];

  const build = (withCategory: boolean) => {
    const url = new URL(
      `https://api.adzuna.com/v1/api/jobs/${country.adzuna}/search/1`,
    );
    url.searchParams.set('app_id', appId);
    url.searchParams.set('app_key', appKey);
    url.searchParams.set('results_per_page', '50');
    url.searchParams.set('max_days_old', String(params.maxAgeDays));
    url.searchParams.set('sort_by', 'date');
    url.searchParams.set('content-type', 'application/json');
    url.searchParams.set('what_or', params.keywords || 'software developer');
    if (withCategory) url.searchParams.set('category', 'it-jobs');
    return url.toString();
  };

  let data: AdzunaResponse;
  try {
    data = await fetchJson<AdzunaResponse>(build(true));
  } catch {
    // some markets do not expose the it-jobs slug
    data = await fetchJson<AdzunaResponse>(build(false));
  }

  return (data.results ?? []).map((r) => {
    const area = r.location?.area ?? [];
    return normalise({
      id: r.id,
      title: r.title,
      company: r.company?.display_name ?? 'Unknown company',
      location: r.location?.display_name ?? area.slice(-1)[0] ?? country.label,
      url: r.redirect_url,
      source: 'adzuna',
      description: stripHtml(r.description),
      salary: formatSalary(r.salary_min, r.salary_max, ''),
      postedAt: parseLooseDate(r.created),
      tags: [r.category?.label, r.contract_time].filter(Boolean) as string[],
      countryLabel: country.label,
    });
  });
}
