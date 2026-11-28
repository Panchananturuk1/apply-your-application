import { NextResponse } from 'next/server';
import { DEFAULT_PROFILE, DEFAULT_SEARCH } from '@/lib/profile';
import { searchAllJobs } from '@/lib/sources';
import type { Profile, SearchParams } from '@/lib/types';
import { errorMessage } from '@/lib/util';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req: Request) {
  let body: { params?: Partial<SearchParams>; profile?: Partial<Profile> } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const params: SearchParams = { ...DEFAULT_SEARCH, ...(body.params ?? {}) };
  const profile: Profile = { ...DEFAULT_PROFILE, ...(body.profile ?? {}) };

  // guard against nonsense from the client
  params.maxAgeDays = Math.max(1, Math.min(365, Number(params.maxAgeDays) || 20));
  params.minScore = Math.max(0, Math.min(100, Number(params.minScore) || 0));
  params.limit = Math.max(1, Math.min(200, Number(params.limit) || 60));

  try {
    const outcome = await searchAllJobs(params, profile);
    return NextResponse.json({ ok: true, ...outcome, params });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: errorMessage(err), jobs: [], status: [] },
      { status: 500 },
    );
  }
}
