'use client';

import { useRef, useState } from 'react';
import type { Profile } from '@/lib/types';

interface Props {
  onParsed: (patch: Partial<Profile>, filename: string) => void;
}

interface ParseResult {
  ok: boolean;
  filename?: string;
  characters?: number;
  text?: string;
  patch?: Partial<Profile>;
  error?: string;
}

export default function ResumeUploader({ onParsed }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ParseResult | null>(null);
  const [preview, setPreview] = useState(false);

  const upload = async (file: File) => {
    setBusy(true);
    setResult(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/resume/parse', { method: 'POST', body: form });
      const data = (await res.json()) as ParseResult;
      setResult(data);
      if (data.ok && data.patch) {
        onParsed(data.patch, data.filename ?? file.name);
      }
    } catch (err) {
      setResult({
        ok: false,
        error: err instanceof Error ? err.message : 'Upload failed',
      });
    } finally {
      setBusy(false);
    }
  };

  const patch = result?.patch ?? {};
  const filled = Object.entries(patch).filter(([, v]) => v !== undefined && v !== '');

  return (
    <div className="card">
      <div className="card-title">Resume</div>

      <p className="hint" style={{ marginTop: 0 }}>
        Upload your CV (PDF, DOCX or TXT). The app reads it, prefills the profile below and
        uses the same details to answer application forms.
      </p>

      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.docx,.txt,.md"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
          e.target.value = '';
        }}
      />

      <div className="btn-row">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          {busy ? <span className="spinner" /> : null}
          {busy ? 'Reading resume…' : 'Upload resume'}
        </button>
        {result?.text ? (
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setPreview((p) => !p)}
          >
            {preview ? 'Hide extracted text' : 'Show extracted text'}
          </button>
        ) : null}
      </div>

      {result && !result.ok ? (
        <div className="alert alert-bad" style={{ marginTop: '0.8rem' }}>
          {result.error}
        </div>
      ) : null}

      {result?.ok ? (
        <div className="alert alert-good" style={{ marginTop: '0.8rem' }}>
          Parsed <b>{result.filename}</b> — {result.characters} characters read.
          {filled.length ? (
            <div className="chips" style={{ marginTop: '0.5rem' }}>
              {filled.map(([k, v]) => (
                <span key={k} className="chip chip-good">
                  {k}: {Array.isArray(v) ? `${v.length} items` : String(v).slice(0, 34)}
                </span>
              ))}
            </div>
          ) : (
            <div className="hint">Nothing new detected — edit the fields manually below.</div>
          )}
        </div>
      ) : null}

      {preview && result?.text ? (
        <textarea
          readOnly
          value={result.text}
          style={{ minHeight: 220, marginTop: '0.8rem', fontSize: '0.78rem' }}
        />
      ) : null}
    </div>
  );
}
