import { getCountry, type CountryOption } from '../countries';
import { isRelevant, isSeniorTitle, scoreJob, withinExperienceBand } from '../score';
import type { Job, Profile, SearchParams } from '../types';
import { errorMessage, looksIndia, slug, uniqueBy } from '../util';
import { searchAdzuna } from './adzuna';
import { searchArbeitnow } from './arbeitnow';
import { searchJobicy } from './jobicy';
import { searchJooble } from './jooble';
import { searchRemotive } from './remotive';
import { searchTheMuse } from './themuse';

export interface SourceStatus {
  source: string;
  count: number;
  /** set when the source failed or was skipped (e.g. missing key) */
  note?: string;
  configured: boolean;
}

export interface SearchOutcome {
  jobs: Job[];
  status: SourceStatus[];
  /** jobs removed by the age filter specifically */
  droppedTooOld: number;
  totalScanned: number;
}

type SourceFn = (params: SearchParams, country: CountryOption) => Promise<Job[]>;

const SOURCES: Array<{ name: string; run: SourceFn; requiresKey?: string }> = [
  { name: 'adzuna', run: searchAdzuna, requiresKey: 'ADZUNA_APP_ID + ADZUNA_APP_KEY' },
  { name: 'jooble', run: searchJooble, requiresKey: 'JOOBLE_API_KEY' },
  { name: 'remotive', run: searchRemotive },
  { name: 'jobicy', run: searchJobicy },
  { name: 'arbeitnow', run: searchArbeitnow },
  { name: 'themuse', run: searchTheMuse, requiresKey: 'THE_MUSE_API_KEY' },
];

const isConfigured = (requiresKey?: string): boolean => {
  if (!requiresKey) return true;
  return requiresKey
    .split(' + ')
    .every((k) => Boolean(process.env[k.trim()]));
};

/**
 * Fan out to every configured board, then normalise, de-duplicate and filter.
 * The hard rule: nothing older than `params.maxAgeDays` survives.
 */
export async function searchAllJobs(
  params: SearchParams,
  profile: Profile,
  countryCodeOverride?: string,
): Promise<SearchOutcome> {
  const country = getCountry(countryCodeOverride ?? params.country);

  const settled = await Promise.allSettled(SOURCES.map((s) => s.run(params, country)));

  const status: SourceStatus[] = [];
  let raw: Job[] = [];

  settled.forEach((result, i) => {
    const meta = SOURCES[i];
    const configured = isConfigured(meta.requiresKey);
    if (result.status === 'fulfilled') {
      raw = raw.concat(result.value);
      status.push({
        source: meta.name,
        count: result.value.length,
        configured,
        note: configured ? undefined : `add ${meta.requiresKey} to .env.local`,
      });
    } else {
      status.push({
        source: meta.name,
        count: 0,
        configured,
        note: configured
          ? errorMessage(result.reason)
          : `skipped - add ${meta.requiresKey} to .env.local`,
      });
    }
  });

  const totalScanned = raw.length;

  // 1. hard freshness cut
  let droppedTooOld = 0;
  let jobs = raw.filter((job) => {
    if (params.maxAgeDays > 0 && job.ageDays !== null && job.ageDays > params.maxAgeDays) {
      droppedTooOld += 1;
      return false;
    }
    return true;
  });

  // 2. geography
  if (params.excludeIndia) jobs = jobs.filter((j) => !looksIndia(j.location));

  if (countryCodeOverride && countryCodeOverride !== 'any') {
    jobs = jobs.filter((j) => j.remote || country.match.test(j.location));
  }

  // 3. remote preference
  if (params.remoteOnly) jobs = jobs.filter((j) => j.remote);

  // 4. relevance + seniority band
  jobs = jobs
    .filter((j) => j.title && j.url)
    .filter(isRelevant)
    .filter((j) => !params.excludeSenior || !isSeniorTitle(j.title))
    .filter((j) => withinExperienceBand(j, params.minYears, params.maxYears));

  // 5. de-duplicate across boards
  jobs = uniqueBy(jobs, (j) => `${slug(j.title)}@${slug(j.company)}`);

  // 6. score + rank
  jobs = jobs.map((job) => {
    const { score, matched } = scoreJob(job, profile);
    return { ...job, matchScore: score, matchedSkills: matched };
  });

  // 7. drop postings that share nothing with the profile
  if (params.minScore > 0) jobs = jobs.filter((j) => j.matchScore >= params.minScore);

  jobs.sort((a, b) => {
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
    const aAge = a.ageDays ?? 999;
    const bAge = b.ageDays ?? 999;
    return aAge - bAge;
  });

  const limit = params.limit > 0 ? params.limit : 60;
  return {
    jobs: jobs.slice(0, limit),
    status,
    droppedTooOld,
    totalScanned,
  };
}
