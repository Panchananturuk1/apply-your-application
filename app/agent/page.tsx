'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { downloadJson, useLocalState } from '@/lib/client';
import { DEFAULT_PROFILE, STORAGE_KEYS } from '@/lib/profile';
import type { ApplicationRecord, ApplicationStatus, ApplyPack, ApplyPackItem, Job, Profile } from '@/lib/types';

const QUEUE_KEY = 'applyjobs.queue.v1';
const RESUME_PATH_KEY = 'applyjobs.resumePath.v1';

interface SourceConfig {
  name: string;
  label: string;
  configured: boolean;
  requiredEnv: string[];
  signup: string;
  note: string;
}

interface AgentResult {
  jobId: string;
  title: string;
  company: string;
  url: string;
  status: ApplicationStatus;
  message?: string;
}

const COMMANDS = [
  'cd agent',
  'npm install',
  'npx playwright install chromium',
  'node autoapply.mjs --pack apply-pack.json --min-score 45',
  '# add --submit to send the form without pausing for review',
  'node autoapply.mjs --pack apply-pack.json --min-score 45 --submit',
];

export default function AgentPage() {
  const [profile] = useLocalState<Profile>(STORAGE_KEYS.profile, DEFAULT_PROFILE);
  const [queue] = useLocalState<Job[]>(QUEUE_KEY, []);
  const [resumePath, setResumePath] = useLocalState<string>(RESUME_PATH_KEY, '');
  const [, setApplications] = useLocalState<ApplicationRecord[]>(STORAGE_KEYS.applications, []);

  const [config, setConfig] = useState<SourceConfig[]>([]);
  const [building, setBuilding] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [imported, setImported] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/config')
      .then((r) => r.json())
      .then((d) => setConfig(d.sources ?? []))
      .catch(() => setConfig([]));
  }, []);

  const missingKeys = useMemo(() => config.filter((c) => !c.configured), [config]);

  const buildPack = async () => {
    if (!queue.length) {
      setMessage('The apply queue is empty. Add jobs from the search page first.');
      return;
    }
    setBuilding(true);
    setMessage(null);
    try {
      const items: ApplyPackItem[] = [];
      for (const job of queue) {
        const res = await fetch('/api/cover-letter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ job, profile }),
        });
        const data = await res.json();
        items.push({
          id: job.id,
          title: job.title,
          company: job.company,
          location: job.location,
          url: job.url,
          source: job.source,
          matchScore: job.matchScore,
          coverLetter: data.ok ? data.letter : '',
        });
      }

      const pack: ApplyPack = {
        generatedAt: new Date().toISOString(),
        profile,
        resumePath: resumePath || 'C:\\Users\\pturu\\Desktop\\apply-jobs\\Panchanan_Turuk_CV.pdf',
        jobs: items,
      };

      downloadJson('apply-pack.json', pack);
      setMessage(
        `Built apply-pack.json with ${items.length} job${items.length > 1 ? 's' : ''}. Move it into the agent/ folder and run the agent.`,
      );
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not build the pack');
    } finally {
      setBuilding(false);
    }
  };

  const importResults = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as { results?: AgentResult[] };
      const results = parsed.results ?? [];
      if (!results.length) {
        setImported('That file has no results array.');
        return;
      }
      const now = new Date().toISOString();
      setApplications((prev) => {
        const next = [...prev];
        for (const r of results) {
          const record: ApplicationRecord = {
            id: r.jobId,
            jobId: r.jobId,
            title: r.title,
            company: r.company,
            location: '',
            url: r.url,
            source: 'agent',
            matchScore: 0,
            status: r.status,
            updatedAt: now,
            note: r.message,
          };
          const idx = next.findIndex((a) => a.jobId === r.jobId);
          if (idx === -1) next.push(record);
          else next[idx] = { ...next[idx], ...record };
        }
        return next;
      });
      setImported(`Imported ${results.length} result${results.length > 1 ? 's' : ''}.`);
    } catch (err) {
      setImported(err instanceof Error ? err.message : 'Could not read that file');
    }
  };

  return (
    <main className="container">
      <div className="page-head">
        <div>
          <h1>Auto-apply agent</h1>
          <p>
            A local Playwright script that opens each queued posting, fills the form from your
            profile, uploads your CV and either submits or pauses for your review.
          </p>
        </div>
        <div className="btn-row">
          <Link className="btn btn-sm" href="/">
            Back to search
          </Link>
          <Link className="btn btn-sm" href="/tracker">
            Applications
          </Link>
        </div>
      </div>

      <div className="alert alert-info">
        Why local and not hosted: LinkedIn, Indeed and Workday all require a signed-in browser
        session and forbid server-side submission. The agent runs on your machine with your own
        session, and it never invents answers - anything it cannot fill from your profile is left
        blank for you.
      </div>

      <div className="layout">
        <div>
          <div className="card sticky">
            <div className="card-title">Build the apply pack</div>

            <div className="field">
              <label htmlFor="resumePath">Absolute path to your resume file</label>
              <input
                id="resumePath"
                value={resumePath}
                onChange={(e) => setResumePath(e.target.value)}
                placeholder="C:\Users\pturu\Desktop\apply-jobs\Panchanan_Turuk_CV.pdf"
              />
              <div className="hint">The agent uploads this exact file into every form.</div>
            </div>

            <p className="hint">
              {queue.length} job{queue.length === 1 ? '' : 's'} queued. Each one gets its own
              tailored cover letter inside the pack.
            </p>

            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={buildPack}
              disabled={building}
            >
              {building ? <span className="spinner" /> : null}
              {building ? 'Generating letters…' : 'Download apply-pack.json'}
            </button>

            {message ? (
              <div className="alert alert-good" style={{ marginTop: '0.8rem', marginBottom: 0 }}>
                {message}
              </div>
            ) : null}
          </div>

          <div className="card">
            <div className="card-title">Import agent results</div>
            <p className="hint" style={{ marginTop: 0 }}>
              After a run, the agent writes <span className="mono">agent/results/results.json</span>.
              Load it here to update the tracker.
            </p>
            <input
              type="file"
              accept=".json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void importResults(file);
                e.target.value = '';
              }}
            />
            {imported ? (
              <div className="alert alert-good" style={{ marginTop: '0.8rem', marginBottom: 0 }}>
                {imported}
              </div>
            ) : null}
          </div>
        </div>

        <div>
          <div className="card">
            <div className="card-title">Run it</div>
            <p className="hint" style={{ marginTop: 0 }}>
              Save the downloaded <span className="mono">apply-pack.json</span> into the{' '}
              <span className="mono">agent/</span> folder, then run:
            </p>
            <pre
              className="mono"
              style={{
                background: '#0b1220',
                border: '1px solid var(--border)',
                borderRadius: 10,
                padding: '0.85rem',
                overflowX: 'auto',
                whiteSpace: 'pre-wrap',
                margin: 0,
              }}
            >
              {COMMANDS.join('\n')}
            </pre>
            <p className="hint" style={{ marginTop: '0.7rem' }}>
              Default mode is <b>review</b>: the browser stays open on the filled form and you
              press Enter in the terminal to submit. Add <span className="mono">--submit</span>{' '}
              to let it send forms unattended.
            </p>
          </div>

          <div className="card">
            <div className="card-title">Job board status</div>
            {config.length === 0 ? (
              <p className="hint" style={{ margin: 0 }}>Loading…</p>
            ) : (
              config.map((c) => (
                <div className="source-row" key={c.name}>
                  <span className="source-name">
                    {c.configured ? '●' : '◌'} {c.label}
                  </span>
                  <span className="source-note">
                    {c.configured ? c.note : `needs ${c.requiredEnv.join(', ')} in .env.local`}
                  </span>
                </div>
              ))
            )}
          </div>

          {missingKeys.length ? (
            <div className="card">
              <div className="card-title">Turn on the bigger indexes</div>
              <p className="hint" style={{ marginTop: 0 }}>
                Both are free and take a minute. Add the keys to{' '}
                <span className="mono">.env.local</span> and restart the dev server.
              </p>
              {missingKeys.map((c) => (
                <div key={c.name} style={{ marginBottom: '0.6rem' }}>
                  <b>{c.label}</b>
                  <div className="hint">
                    {c.requiredEnv.join(', ')} — register at{' '}
                    <a href={c.signup} target="_blank" rel="noreferrer" style={{ color: '#9db9ff' }}>
                      {c.signup.replace(/^https?:\/\//, '')}
                    </a>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}
