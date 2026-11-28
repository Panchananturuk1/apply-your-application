/**
 * Country registry. Each entry knows how to talk to every source:
 *  - `adzuna`   Adzuna search path segment (null = Adzuna does not cover it)
 *  - `jooble`   human readable location string Jooble expects
 *  - `jobicy`   Jobicy `geo` bucket
 *  - `match`    regex used to keep only jobs that really belong to this country
 */
export interface CountryOption {
  code: string;
  label: string;
  adzuna: string | null;
  jooble: string;
  jobicy: string;
  match: RegExp;
}

export const COUNTRIES: CountryOption[] = [
  {
    code: 'us',
    label: 'United States',
    adzuna: 'us',
    jooble: 'United States',
    jobicy: 'usa',
    match: /\b(united states|usa|u\.s\.|us\b|new york|san francisco|seattle|austin|boston|chicago|dallas|atlanta|denver|los angeles|remote)\b/i,
  },
  {
    code: 'gb',
    label: 'United Kingdom',
    adzuna: 'gb',
    jooble: 'United Kingdom',
    jobicy: 'uk',
    match: /\b(united kingdom|uk|u\.k\.|england|scotland|wales|london|manchester|birmingham|leeds|edinburgh|bristol|remote)\b/i,
  },
  {
    code: 'sg',
    label: 'Singapore',
    adzuna: 'sg',
    jooble: 'Singapore',
    jobicy: 'apac',
    match: /\b(singapore|sg\b|remote)\b/i,
  },
  {
    code: 'ca',
    label: 'Canada',
    adzuna: 'ca',
    jooble: 'Canada',
    jobicy: 'canada',
    match: /\b(canada|toronto|vancouver|montreal|ottawa|calgary|remote)\b/i,
  },
  {
    code: 'au',
    label: 'Australia',
    adzuna: 'au',
    jooble: 'Australia',
    jobicy: 'anz',
    match: /\b(australia|sydney|melbourne|brisbane|perth|canberra|remote)\b/i,
  },
  {
    code: 'de',
    label: 'Germany',
    adzuna: 'de',
    jooble: 'Germany',
    jobicy: 'emea',
    match: /\b(germany|berlin|munich|munchen|hamburg|frankfurt|stuttgart|remote)\b/i,
  },
  {
    code: 'nl',
    label: 'Netherlands',
    adzuna: 'nl',
    jooble: 'Netherlands',
    jobicy: 'emea',
    match: /\b(netherlands|amsterdam|rotterdam|utrecht|eindhoven|remote)\b/i,
  },
  {
    code: 'ie',
    label: 'Ireland',
    adzuna: null,
    jooble: 'Ireland',
    jobicy: 'emea',
    match: /\b(ireland|dublin|cork|galway|remote)\b/i,
  },
  {
    code: 'any',
    label: 'Anywhere (remote-first)',
    adzuna: null,
    jooble: '',
    jobicy: 'any',
    match: /[\s\S]*/,
  },
];

export function getCountry(code: string): CountryOption {
  return COUNTRIES.find((c) => c.code === code) ?? COUNTRIES[0];
}
