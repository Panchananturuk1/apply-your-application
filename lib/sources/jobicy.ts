import type { CountryOption } from '../countries';
import type { Job, SearchParams } from '../types';
import { fetchJson, formatSalary } from '../util';
import { matchesJobKeywords, normalise, parseLooseDate } from './common';

interface JobicyJob {
  id: number;
  url: string;
  jobTitle: string;
  companyName: string;
  jobGeo?: string;
  jobLevel?: string;
  jobType?: string;
  jobIndustry?: string[];
  jobExcerpt?: string;
  jobDescription?: string;
  pubDate?: string;
  annualSalaryMin?: number | string;
  annualSalaryMax?: number | string;
  salaryCurrency?: string;
}

interface JobicyResponse {
  jobs?: JobicyJob[];
}

const num = (v: number | string | undefined): number | null => {
  if (v === undefined || v === null || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
};

/**
 * Jobicy - keyless remote board with geo buckets (usa, uk, canada, emea, apac, anz, any).
 * https://jobicy.com/api/v2/remote-jobs
 */
export async function searchJobicy(
  params: SearchParams,
  country: CountryOption,
): Promise<Job[]> {
  const url = new URL('https://jobicy.com/api/v2/remote-jobs');
  url.searchParams.set('count', '50');
  url.searchParams.set('geo', country.jobicy);
  url.searchParams.set('industry', 'engineering');

  const data = await fetchJson<JobicyResponse>(url.toString());

  return (data.jobs ?? [])
    .map((j) =>
      normalise({
        id: String(j.id),
        title: j.jobTitle,
        company: j.companyName,
        location: j.jobGeo ?? 'Remote',
        url: j.url,
        source: 'jobicy',
        description: j.jobDescription ?? j.jobExcerpt ?? '',
        salary: formatSalary(
          num(j.annualSalaryMin),
          num(j.annualSalaryMax),
          j.salaryCurrency ?? '',
        ),
        postedAt: parseLooseDate(j.pubDate),
        tags: [j.jobLevel, j.jobType, ...(j.jobIndustry ?? [])].filter(Boolean) as string[],
        remote: true,
        countryLabel: country.label,
      }),
    )
    .filter((job) => matchesJobKeywords(job, params.keywords));
}
