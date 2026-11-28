import type { CountryOption } from '../countries';
import type { Job, SearchParams } from '../types';
import { fetchJson, stripHtml } from '../util';
import { matchesJobKeywords, normalise, parseLooseDate } from './common';

interface RemotiveJob {
  id: number;
  url: string;
  title: string;
  company_name: string;
  category?: string;
  job_type?: string;
  publication_date?: string;
  candidate_required_location?: string;
  description?: string;
  salary?: string;
  tags?: string[];
}

interface RemotiveResponse {
  jobs?: RemotiveJob[];
}

/**
 * Remotive - keyless, 100% remote roles, always has a publication_date.
 * https://remotive.com/api/remote-jobs
 */
export async function searchRemotive(
  params: SearchParams,
  country: CountryOption,
): Promise<Job[]> {
  const url = new URL('https://remotive.com/api/remote-jobs');
  url.searchParams.set('limit', '120');

  const data = await fetchJson<RemotiveResponse>(url.toString());

  return (data.jobs ?? [])
    .map((j) =>
      normalise({
        id: String(j.id),
        title: j.title,
        company: j.company_name,
        location: j.candidate_required_location ?? 'Remote',
        url: j.url,
        source: 'remotive',
        description: stripHtml(j.description),
        salary: j.salary ?? '',
        postedAt: parseLooseDate(j.publication_date),
        tags: [j.category, j.job_type, ...(j.tags ?? [])].filter(Boolean) as string[],
        remote: true,
        countryLabel: country.label,
      }),
    )
    // Remotive's own search is weak, so filter locally on the query words.
    .filter((job) => matchesJobKeywords(job, params.keywords));
}
