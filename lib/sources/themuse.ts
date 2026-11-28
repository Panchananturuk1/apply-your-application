import type { CountryOption } from '../countries';
import type { Job, SearchParams } from '../types';
import { fetchJson, stripHtml } from '../util';
import { matchesJobKeywords, normalise, parseLooseDate } from './common';

interface MuseJob {
  id: number;
  name: string;
  company?: { name?: string };
  locations?: Array<{ name?: string }>;
  levels?: Array<{ name?: string; short_name?: string }>;
  categories?: Array<{ name?: string }>;
  contents?: string;
  publication_date?: string;
  refs?: { landing_page?: string };
}

interface MuseResponse {
  results?: MuseJob[];
}

/**
 * The Muse - public jobs API. It now rejects keyless calls with a 403, so a free
 * API key is required: https://www.themuse.com/developers/api/v2
 */
export async function searchTheMuse(
  params: SearchParams,
  country: CountryOption,
): Promise<Job[]> {
  const apiKey = process.env.THE_MUSE_API_KEY;
  if (!apiKey) return [];

  const url = new URL('https://www.themuse.com/api/public/jobs');
  url.searchParams.set('category', 'Software Engineering');
  url.searchParams.set('descending', 'true');
  url.searchParams.set('page', '1');
  url.searchParams.set('api_key', apiKey);

  const data = await fetchJson<MuseResponse>(url.toString());

  return (data.results ?? [])
    .map((j) =>
      normalise({
        id: String(j.id),
        title: j.name,
        company: j.company?.name ?? 'Unknown company',
        location: (j.locations ?? []).map((l) => l.name).filter(Boolean).join(', ') || 'Flexible',
        url: j.refs?.landing_page ?? '',
        source: 'themuse',
        description: stripHtml(j.contents),
        salary: '',
        postedAt: parseLooseDate(j.publication_date),
        tags: [
          ...(j.levels ?? []).map((l) => l.name).filter(Boolean),
          ...(j.categories ?? []).map((c) => c.name).filter(Boolean),
        ] as string[],
        countryLabel: country.label,
      }),
    )
    .filter((job) => matchesJobKeywords(job, params.keywords));
}
