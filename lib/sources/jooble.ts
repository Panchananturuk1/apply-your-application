import type { CountryOption } from '../countries';
import type { Job, SearchParams } from '../types';
import { errorMessage, fetchJson, stripHtml } from '../util';
import { normalise, parseLooseDate } from './common';

interface JoobleJob {
  id?: number | string;
  title?: string;
  location?: string;
  snippet?: string;
  salary?: string;
  source?: string;
  type?: string;
  link?: string;
  company?: string;
  updated?: string;
}

interface JoobleResponse {
  totalCount?: number;
  jobs?: JoobleJob[];
}

/**
 * Jooble - POST based API covering most markets including Singapore.
 * Free key from https://jooble.org/api/about
 */
export async function searchJooble(
  params: SearchParams,
  country: CountryOption,
): Promise<Job[]> {
  const key = process.env.JOOBLE_API_KEY;
  if (!key) return [];

  const body = {
    keywords: params.keywords || 'software engineer',
    location: country.jooble || '',
    page: '1',
  };

  let data: JoobleResponse;
  try {
    data = await fetchJson<JoobleResponse>(`https://jooble.org/api/${key}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (err) {
    // Jooble answers with a plain-text 403 when the key is invalid
    throw new Error(`Jooble: ${errorMessage(err)}`);
  }

  return (data.jobs ?? []).map((j) =>
    normalise({
      id: String(j.id ?? j.link),
      title: j.title ?? '',
      company: j.company ?? 'Unknown company',
      location: j.location ?? country.label,
      url: j.link ?? '',
      source: 'jooble',
      description: stripHtml(j.snippet),
      salary: j.salary ?? '',
      postedAt: parseLooseDate(j.updated),
      tags: [j.type, j.source].filter(Boolean) as string[],
      countryLabel: country.label,
    }),
  );
}
