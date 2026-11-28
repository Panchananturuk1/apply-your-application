import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface SourceConfig {
  name: string;
  label: string;
  configured: boolean;
  requiredEnv: string[];
  signup: string;
  note: string;
}

/** Lets the UI show which boards are live and how to switch the others on. */
export async function GET() {
  const has = (...keys: string[]) => keys.every((k) => Boolean(process.env[k]));

  const sources: SourceConfig[] = [
    {
      name: 'adzuna',
      label: 'Adzuna',
      configured: has('ADZUNA_APP_ID', 'ADZUNA_APP_KEY'),
      requiredEnv: ['ADZUNA_APP_ID', 'ADZUNA_APP_KEY'],
      signup: 'https://developer.adzuna.com/',
      note: 'Country-specific index with reliable posted dates (US, UK, SG, CA, AU, DE, NL).',
    },
    {
      name: 'jooble',
      label: 'Jooble',
      configured: has('JOOBLE_API_KEY'),
      requiredEnv: ['JOOBLE_API_KEY'],
      signup: 'https://jooble.org/api/about',
      note: 'Large aggregator covering the US, UK and Singapore.',
    },
    {
      name: 'remotive',
      label: 'Remotive',
      configured: true,
      requiredEnv: [],
      signup: 'https://remotive.com',
      note: 'Keyless. Remote-only roles with publication dates.',
    },
    {
      name: 'jobicy',
      label: 'Jobicy',
      configured: true,
      requiredEnv: [],
      signup: 'https://jobicy.com',
      note: 'Keyless. Remote roles bucketed by geo (USA, UK, Canada, EMEA, APAC, ANZ).',
    },
    {
      name: 'arbeitnow',
      label: 'Arbeitnow',
      configured: true,
      requiredEnv: [],
      signup: 'https://www.arbeitnow.com',
      note: 'Keyless. Strong EU + remote coverage.',
    },
    {
      name: 'themuse',
      label: 'The Muse',
      configured: has('THE_MUSE_API_KEY'),
      requiredEnv: ['THE_MUSE_API_KEY'],
      signup: 'https://www.themuse.com/developers/api/v2',
      note: 'Software Engineering category with publication dates. Keyless calls now 403.',
    },
  ];

  return NextResponse.json({
    ok: true,
    sources,
    aiCoverLetters: has('GEMINI_API_KEY'),
    maxAgeDays: Number(process.env.DEFAULT_MAX_AGE_DAYS) || 20,
  });
}
