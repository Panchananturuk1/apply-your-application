'use client';

import { useEffect, useState } from 'react';
import { downloadText } from '@/lib/client';
import type { Job, Profile } from '@/lib/types';

interface Props {
  job: Job;
  profile: Profile;
  onClose: () => void;
  onMarkApplied: (job: Job, note: string) => void;
}

export default function ApplyPanel({ job, profile, onClose, onMarkApplied }: Props) {
  const [letter, setLetter] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetch('/api/cover-letter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ job, profile }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (!data.ok) throw new Error(data.error ?? 'Could not build the cover letter');
        setLetter(data.letter);
        setNote(data.note);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [job, profile]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(letter);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Clipboard blocked by the browser. Use Download instead.');
    }
  };

  return (
    <div className="drawer-backdrop" onClick={onClose} role="presentation">
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div>
            <h2 style={{ fontSize: '1.15rem' }}>{job.title}</h2>
            <div className="job-company">
              {job.company} · {job.location}
            </div>
            <div className="chips">
              <span className="chip chip-accent">{job.matchScore} match</span>
              <span className="chip">{job.source}</span>
              {job.remote ? <span className="chip chip-good">Remote</span> : null}
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            Close ✕
          </button>
        </div>

        {error ? <div className="alert alert-bad">{error}</div> : null}

        <div className="alert alert-info">
          Review the letter, then either submit it yourself on the posting, or add the job
          to the apply queue and let the local agent fill the form for you.
        </div>

        <div className="field">
          <label htmlFor="letter">Tailored cover letter</label>
          {loading ? (
            <div className="hint">Generating…</div>
          ) : (
            <textarea
              id="letter"
              className="letter"
              value={letter}
              onChange={(e) => setLetter(e.target.value)}
            />
          )}
        </div>

        {note ? (
          <div className="field">
            <label>Short outreach note (LinkedIn / email)</label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              style={{ minHeight: 70 }}
            />
          </div>
        ) : null}

        <div className="btn-row" style={{ marginBottom: '1.2rem' }}>
          <a className="btn btn-primary btn-sm" href={job.url} target="_blank" rel="noreferrer">
            Open application page ↗
          </a>
          <button type="button" className="btn btn-sm" onClick={copy} disabled={!letter}>
            {copied ? 'Copied ✓' : 'Copy letter'}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={!letter}
            onClick={() =>
              downloadText(
                `cover-letter-${job.company.replace(/\W+/g, '-')}-${job.title
                  .replace(/\W+/g, '-')
                  .slice(0, 40)}.txt`,
                letter,
              )
            }
          >
            Download .txt
          </button>
          <button
            type="button"
            className="btn btn-accent btn-sm"
            onClick={() => onMarkApplied(job, `Cover letter generated (${job.matchScore} match)`)}
          >
            Mark as applied
          </button>
        </div>

        <div className="card">
          <div className="card-title">Posting details</div>
          <div className="job-meta" style={{ marginTop: 0 }}>
            <span>Source: {job.source}</span>
            <span>Location: {job.location}</span>
            <span>Remote: {job.remote ? 'yes' : 'not stated'}</span>
          </div>
          <p className="job-desc" style={{ WebkitLineClamp: 12 as unknown as number }}>
            {job.description || 'No description returned by this board.'}
          </p>
        </div>

        <p className="hint" style={{ marginTop: '1rem' }}>
          Applications are stored in this browser only. Export them from the Applications
          page to keep a copy.
        </p>
      </div>
    </div>
  );
}
