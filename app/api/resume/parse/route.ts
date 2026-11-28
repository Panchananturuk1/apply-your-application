import { NextResponse } from 'next/server';
import { DEFAULT_PROFILE } from '@/lib/profile';
import { extractResumeText, parseProfile } from '@/lib/resumeParse';
import { errorMessage } from '@/lib/util';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/** Upload a resume (PDF/DOCX/TXT) and get back text + a prefilled profile patch. */
export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, error: 'Attach a resume file in the "file" field.' },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const text = await extractResumeText(buffer, file.name);

    if (!text) {
      return NextResponse.json(
        { ok: false, error: 'No readable text found in that file.' },
        { status: 422 },
      );
    }

    return NextResponse.json({
      ok: true,
      filename: file.name,
      characters: text.length,
      text,
      patch: parseProfile(text, DEFAULT_PROFILE),
    });
  } catch (err) {
    return NextResponse.json({ ok: false, error: errorMessage(err) }, { status: 500 });
  }
}
