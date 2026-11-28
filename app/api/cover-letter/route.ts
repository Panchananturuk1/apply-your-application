import { NextResponse } from 'next/server';
import { buildCoverLetter, buildShortNote } from '@/lib/coverLetter';
import { DEFAULT_PROFILE } from '@/lib/profile';
import type { Job, Profile } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Generate a tailored cover letter + a short outreach note for one job. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    job?: Job;
    profile?: Profile;
  };

  if (!body.job) {
    return NextResponse.json({ ok: false, error: 'job is required' }, { status: 400 });
  }

  const profile: Profile = { ...DEFAULT_PROFILE, ...(body.profile ?? {}) };
  return NextResponse.json({
    ok: true,
    letter: buildCoverLetter(body.job, profile),
    note: buildShortNote(body.job, profile),
  });
}
