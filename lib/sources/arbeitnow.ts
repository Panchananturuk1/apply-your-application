import type { CountryOption } from '../countries';
import type { Job, SearchParams } from '../types';
import { fetchJson, stripHtml } from '../util';
import { matchesJobKeywords, normalise, parseLooseDate } from './common';

interface ArbeitnowJob {
  slug: string;
  company_name: string;
  title: string;
  description?: string;
  remote?: boolean;
  url: string;
  tags?: string[];
  job_types?: string[];
  location?: string;
  created_at?: number;
}

interface ArbeitnowResponse {
  data?: ArbeitnowJob[];
  links?: { next?: string | null };
}

/**
 * Arbeitnow - keyless board with strong EU/remote coverage and a unix
 * `created_at` timestamp. https://www.arbeitnow.com/api/job-board-api
 */
export async function searchArbeitnow(
  params: SearchParams,
  country: CountryOption,
): Promise<Job[]> {
  const data = await fetchJson<ArbeitnowResponse>(
    'https://www.arbeitnow.com/api/job-board-api',
  );

  return (data.data ?? [])
    .map((j) =>
      normalise({
        id: j.slug,
        title: j.title,
        company: j.company_name,
        location: j.location ?? 'Remote',
        url: j.url,
        source: 'arbeitnow',
        description: stripHtml(j.description),
        salary: '',
        postedAt: parseLooseDate(j.created_at),
        tags: [...(j.tags ?? []), ...(j.job_types ?? [])],
        remote: j.remote,
        countryLabel: country.label,
      }),
    )
    .filter((job) => matchesJobKeywords(job, params.keywords));
}
