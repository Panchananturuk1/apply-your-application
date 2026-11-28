import { NextResponse } from 'next/server';
import { detectAts } from '@/lib/ats';
import { buildCoverLetter } from '@/lib/coverLetter';
import { DEFAULT_PROFILE } from '@/lib/profile';
import type { Job, Profile, ResumeFile } from '@/lib/types';
import { errorMessage } from '@/lib/util';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

interface Body {
  job?: Job;
  profile?: Profile;
  coverLetter?: string;
  resume?: ResumeFile;
}

/** Turn a base64 data URL back into a Blob so it can be attached as a file part. */
function dataUrlToBlob(resume: ResumeFile): { blob: Blob; filename: string } {
  const comma = resume.dataUrl.indexOf(',');
  const header = comma >= 0 ? resume.dataUrl.slice(0, comma) : '';
  const base64 = comma >= 0 ? resume.dataUrl.slice(comma + 1) : resume.dataUrl;
  const type =
    resume.type || /data:([^;]+)/.exec(header)?.[1] || 'application/octet-stream';
  return { blob: new Blob([Buffer.from(base64, 'base64')], { type }), filename: resume.name };
}

/**
 * One-click apply. Submits the application directly for postings hosted on
 * Greenhouse (public Job Board API). For every other ATS it returns "assisted"
 * so the UI can hand the job to the local browser agent.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Body;
  if (!body.job?.url) {
    return NextResponse.json({ ok: false, error: 'job is required' }, { status: 400 });
  }

  const profile: Profile = { ...DEFAULT_PROFILE, ...(body.profile ?? {}) };
  const info = detectAts(body.job.url);

  if (!info.canAutoSubmit || !info.endpoint) {
    return NextResponse.json({
      ok: true,
      submitted: false,
      status: 'assisted',
      ats: info.ats,
      atsLabel: info.label,
      message: `${info.label} has no public apply API, so the app cannot submit this one server-side. It was added to the apply queue - run the local Playwright agent to fill it in your own browser.`,
    });
  }

  if (!body.resume?.dataUrl) {
    return NextResponse.json(
      {
        ok: false,
        submitted: false,
        status: 'failed',
        ats: info.ats,
        atsLabel: info.label,
        error:
          'Greenhouse needs a resume file. Upload your CV on the Profile page, then try again.',
      },
      { status: 422 },
    );
  }

  const letter = body.coverLetter?.trim() || buildCoverLetter(body.job, profile);
  const [first, ...rest] = profile.fullName.trim().split(/\s+/);

  try {
    const { blob, filename } = dataUrlToBlob(body.resume);

    const form = new FormData();
    form.append('first_name', first ?? '');
    form.append('last_name', rest.join(' ') || first || '');
    form.append('email', profile.email);
    form.append('phone', profile.phone);
    form.append('location', profile.location);
    form.append('cover_letter', letter);
    form.append('resume', blob, filename || 'resume.pdf');
    if (profile.linkedin) form.append('urls[LinkedIn]', profile.linkedin);
    if (profile.github) form.append('urls[GitHub]', profile.github);
    if (profile.portfolio) form.append('urls[Portfolio]', profile.portfolio);

    const res = await fetch(info.endpoint, { method: 'POST', body: form, cache: 'no-store' });
    const text = await res.text().catch(() => '');

    if (!res.ok) {
      return NextResponse.json(
        {
          ok: false,
          submitted: false,
          status: 'failed',
          ats: info.ats,
          atsLabel: info.label,
          error: `Greenhouse rejected the application (HTTP ${res.status}).`,
          detail: text.slice(0, 300),
        },
        { status: 502 },
      );
    }

    return NextResponse.json({
      ok: true,
      submitted: true,
      status: 'applied',
      ats: info.ats,
      atsLabel: info.label,
      message: `Application submitted to ${body.job.company} via Greenhouse.`,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        submitted: false,
        status: 'failed',
        ats: info.ats,
        atsLabel: info.label,
        error: errorMessage(err),
      },
      { status: 500 },
    );
  }
}
