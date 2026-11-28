'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ApplyPanel from '@/components/ApplyPanel';
import JobCard from '@/components/JobCard';
import SearchFilters from '@/components/SearchFilters';
import { detectAts } from '@/lib/ats';
import { useLocalState } from '@/lib/client';
import { DEFAULT_PROFILE, DEFAULT_SEARCH, STORAGE_KEYS } from '@/lib/profile';
import type { SearchOutcome, SourceStatus } from '@/lib/sources';
import type {
  ApplicationRecord,
  ApplicationStatus,
  ApplyOutcome,
  AutoApplySettings,
  Job,
  OneClickState,
  Profile,
  ResumeFile,
  SearchParams,
} from '@/lib/types';

const QUEUE_KEY = 'applyjobs.queue.v1';
const DEFAULT_AUTO: AutoApplySettings = { minScore: 45, limit: 10 };

export default function SearchPage() {
  const [profile] = useLocalState<Profile>(STORAGE_KEYS.profile, DEFAULT_PROFILE);
  const [params, setParams] = useLocalState<SearchParams>(STORAGE_KEYS.search, DEFAULT_SEARCH);
  const [applications, setApplications] = useLocalState<ApplicationRecord[]>(
    STORAGE_KEYS.applications,
    [],
  );
  const [queue, setQueue] = useLocalState<Job[]>(QUEUE_KEY, []);
  const [autoSettings, setAutoSettings] = useLocalState<AutoApplySettings>(
    STORAGE_KEYS.autoApply,
    DEFAULT_AUTO,
  );

  const [jobs, setJobs] = useState<Job[]>([]);
  const [status, setStatus] = useState<SourceStatus[]>([]);
  const [meta, setMeta] = useState({ scanned: 0, dropped: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<Job | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const [applyStates, setApplyStates] = useState<Record<string, OneClickState>>({});
  const [applyMessages, setApplyMessages] = useState<Record<string, string>>({});
  const [autoRunning, setAutoRunning] = useState(false);
  const [autoProgress, setAutoProgress] = useState({ done: 0, total: 0 });
  const [autoSummary, setAutoSummary] = useState<string | null>(null);
  const [hasResume, setHasResume] = useState(false);
  const stopRef = useRef(false);

  const patch = (p: Partial<SearchParams>) => setParams({ ...params, ...p });

  useEffect(() => {
    try {
      setHasResume(Boolean(window.localStorage.getItem(STORAGE_KEYS.resumeData)));
    } catch {
      setHasResume(false);
    }
  }, []);

  const runSearch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ params, profile }),
      });
      const data = (await res.json()) as SearchOutcome & { ok: boolean; error?: string };
      if (!data.ok) throw new Error(data.error ?? 'Search failed');
      setJobs(data.jobs);
      setStatus(data.status);
      setMeta({ scanned: data.totalScanned, dropped: data.droppedTooOld });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setJobs([]);
      setStatus([]);
    } finally {
      setLoading(false);
      setHasSearched(true);
    }
  }, [params, profile]);

  // run one search as soon as stored state is hydrated
  const [booted, setBooted] = useState(false);
  useEffect(() => {
    if (booted || !profile.email) return;
    setBooted(true);
    void runSearch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booted, profile.email]);

  const queuedIds = useMemo(() => new Set(queue.map((j) => j.id)), [queue]);
  const appliedIds = useMemo(
    () => new Set(applications.filter((a) => a.status === 'applied').map((a) => a.jobId)),
    [applications],
  );

  const upsertApplication = (record: ApplicationRecord) => {
    setApplications((prev) => {
      const idx = prev.findIndex((a) => a.jobId === record.jobId);
      if (idx === -1) return [record, ...prev];
      const next = [...prev];
      next[idx] = { ...next[idx], ...record };
      return next;
    });
  };

  const toRecord = (job: Job, status: ApplicationStatus, note?: string): ApplicationRecord => ({
    id: job.id,
    jobId: job.id,
    title: job.title,
    company: job.company,
    location: job.location,
    url: job.url,
    source: job.source,
    matchScore: job.matchScore,
    status,
    updatedAt: new Date().toISOString(),
    note,
  });

  const setCardState = (id: string, state: OneClickState, message?: string) => {
    setApplyStates((prev) => ({ ...prev, [id]: state }));
    if (message !== undefined) setApplyMessages((prev) => ({ ...prev, [id]: message }));
  };

  const getResume = (): ResumeFile | null => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.resumeData);
      return raw ? (JSON.parse(raw) as ResumeFile) : null;
    } catch {
      return null;
    }
  };

  const addToQueue = (job: Job) => {
    setQueue((prev) => (prev.some((j) => j.id === job.id) ? prev : [...prev, job]));
    upsertApplication(toRecord(job, 'queued'));
  };

  const toggleSave = (job: Job) => {
    if (queuedIds.has(job.id)) {
      setQueue((prev) => prev.filter((j) => j.id !== job.id));
      setApplications((prev) => prev.filter((a) => a.jobId !== job.id || a.status === 'applied'));
    } else {
      addToQueue(job);
    }
  };

  const markApplied = (job: Job, note: string) => {
    upsertApplication(toRecord(job, 'applied', note));
    setActive(null);
  };

  const handleApply = (job: Job) => {
    setActive(job);
    addToQueue(job);
  };

  /** One-click apply. Submits on Greenhouse, hands everything else to the local agent. */
  const applyOne = async (job: Job): Promise<{ submitted: boolean; message: string }> => {
    const ats = detectAts(job.url);

    if (!ats.canAutoSubmit) {
      window.open(job.url, '_blank', 'noopener');
      addToQueue(job);
      const message = `${ats.label} has no public apply API - opened the posting and queued it for the local agent.`;
      upsertApplication(toRecord(job, 'manual', message));
      setCardState(job.id, 'manual', message);
      return { submitted: false, message };
    }

    const resume = getResume();
    if (!resume) {
      const message = 'Upload your CV on the Profile page first - Greenhouse needs a resume file.';
      setHasResume(false);
      setCardState(job.id, 'failed', message);
      return { submitted: false, message };
    }

    setCardState(job.id, 'busy');
    try {
      const res = await fetch('/api/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job, profile, resume }),
      });
      const data = (await res.json()) as ApplyOutcome;

      if (data.submitted) {
        const message = data.message ?? `Application submitted via ${data.atsLabel ?? 'the ATS'}.`;
        upsertApplication(toRecord(job, 'applied', `${data.atsLabel ?? 'ATS'} one-click submit`));
        setCardState(job.id, 'applied', message);
        return { submitted: true, message };
      }

      const message = data.error ?? data.message ?? 'The application could not be submitted.';
      upsertApplication(toRecord(job, data.status === 'assisted' ? 'manual' : 'failed', message));
      setCardState(job.id, data.status === 'assisted' ? 'manual' : 'failed', message);
      return { submitted: false, message };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Apply failed';
      setCardState(job.id, 'failed', message);
      return { submitted: false, message };
    }
  };

  const eligible = useMemo(
    () =>
      jobs.filter(
        (j) =>
          detectAts(j.url).canAutoSubmit &&
          !appliedIds.has(j.id) &&
          j.matchScore >= autoSettings.minScore,
      ),
    [jobs, appliedIds, autoSettings.minScore],
  );

  const runAutoApply = async () => {
    const targets = eligible.slice(0, Math.max(1, autoSettings.limit));
    if (!targets.length) {
      setAutoSummary('No eligible Greenhouse postings above your score threshold on this page.');
      return;
    }
    setAutoRunning(true);
    setAutoSummary(null);
    stopRef.current = false;
    setAutoProgress({ done: 0, total: targets.length });

    let submitted = 0;
    let notSubmitted = 0;
    for (let i = 0; i < targets.length; i += 1) {
      if (stopRef.current) break;
      const result = await applyOne(targets[i]);
      if (result.submitted) submitted += 1;
      else notSubmitted += 1;
      setAutoProgress({ done: i + 1, total: targets.length });
      if (i < targets.length - 1) await new Promise((r) => setTimeout(r, 1200));
    }

    setAutoRunning(false);
    setAutoSummary(
      `Auto-apply finished: ${submitted} submitted, ${notSubmitted} not submitted.${
        stopRef.current ? ' Stopped early.' : ''
      }`,
    );
  };

  const appliedCount = applications.filter((a) => a.status === 'applied').length;

  return (
    <main className="container">
      <div className="page-head">
        <div>
          <h1>
            {profile.fullName.split(' ')[0]}&apos;s job search - postings under{' '}
            {params.maxAgeDays} days old
          </h1>
          <p>
            {profile.headline} · {profile.yearsExperience}+ years ·{' '}
            {profile.remoteOnly ? 'remote first' : 'open to on-site'}
          </p>
        </div>
        <div className="btn-row">
          <Link className="btn btn-sm" href="/profile">
            Edit profile
          </Link>
          <Link className="btn btn-primary btn-sm" href="/agent">
            Apply queue ({queue.length})
          </Link>
        </div>
      </div>

      <div className="layout">
        <div>
          <SearchFilters params={params} onChange={patch} onSearch={runSearch} loading={loading} />

          <div className="card">
            <div className="card-title">Sources</div>
            {status.length === 0 ? (
              <p className="hint" style={{ margin: 0 }}>
                Run a search to see which boards answered.
              </p>
            ) : (
              status.map((s) => (
                <div className="source-row" key={s.source}>
                  <span className="source-name">
                    {s.configured ? (s.count > 0 ? '●' : '○') : '◌'} {s.source}
                  </span>
                  <span className="source-note">
                    {s.note ? s.note : `${s.count} postings`}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div>
          <div className="stat-row">
            <div className="stat">
              <b>{jobs.length}</b>
              <span>Matches</span>
            </div>
            <div className="stat">
              <b>{meta.scanned}</b>
              <span>Scanned</span>
            </div>
            <div className="stat">
              <b>{meta.dropped}</b>
              <span>Too old</span>
            </div>
            <div className="stat">
              <b>{eligible.length}</b>
              <span>One-click</span>
            </div>
            <div className="stat">
              <b>{appliedCount}</b>
              <span>Applied</span>
            </div>
          </div>

          {error ? <div className="alert alert-bad">{error}</div> : null}

          {jobs.length > 0 ? (
            <div className="card">
              <div className="card-title">⚡ One-click auto-apply</div>
              <p className="hint" style={{ marginTop: 0 }}>
                {eligible.length} of {jobs.length} postings sit on Greenhouse, which publishes a
                public apply API, so the app can submit those for you. Everything else opens the
                posting and is queued for the local browser agent.{' '}
                {hasResume
                  ? 'Resume ready to attach.'
                  : 'Upload your CV on the Profile page to enable submission.'}
              </p>

              <div className="row">
                <div className="field">
                  <label htmlFor="autoMin">Minimum match score</label>
                  <input
                    id="autoMin"
                    type="number"
                    min={0}
                    max={100}
                    value={autoSettings.minScore}
                    onChange={(e) =>
                      setAutoSettings({ ...autoSettings, minScore: Number(e.target.value) })
                    }
                  />
                </div>
                <div className="field">
                  <label htmlFor="autoLimit">Max applications per run</label>
                  <input
                    id="autoLimit"
                    type="number"
                    min={1}
                    max={50}
                    value={autoSettings.limit}
                    onChange={(e) =>
                      setAutoSettings({ ...autoSettings, limit: Number(e.target.value) })
                    }
                  />
                </div>
              </div>

              <div className="btn-row">
                <button
                  type="button"
                  className="btn btn-accent"
                  onClick={runAutoApply}
                  disabled={autoRunning || eligible.length === 0}
                >
                  {autoRunning ? <span className="spinner" /> : null}
                  {autoRunning
                    ? `Applying ${autoProgress.done}/${autoProgress.total}…`
                    : `⚡ Auto-apply to ${eligible.length} eligible job${
                        eligible.length === 1 ? '' : 's'
                      }`}
                </button>
                {autoRunning ? (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      stopRef.current = true;
                    }}
                  >
                    Stop
                  </button>
                ) : null}
              </div>

              {autoSummary ? (
                <div className="alert alert-info" style={{ marginTop: '0.8rem', marginBottom: 0 }}>
                  {autoSummary}
                </div>
              ) : null}
            </div>
          ) : null}

          {loading ? (
            <div className="empty">
              <h3>Searching every configured board…</h3>
              <p>Adzuna, Jooble, Remotive, Jobicy, Arbeitnow and The Muse.</p>
            </div>
          ) : null}

          {!loading && hasSearched && jobs.length === 0 ? (
            <div className="empty">
              <h3>No postings matched those filters</h3>
              <p>
                Try widening the age window, clearing a keyword, or switching location to
                &quot;Anywhere&quot;. Sources that need a key are listed on the left.
              </p>
            </div>
          ) : null}

          {!loading && jobs.length > 0 ? (
            <div className="job-list">
              {jobs.map((job) => (
                <JobCard
                  key={job.id}
                  job={job}
                  onApply={handleApply}
                  onOneClick={applyOne}
                  oneClick={applyStates[job.id] ?? (appliedIds.has(job.id) ? 'applied' : 'idle')}
                  oneClickMessage={applyMessages[job.id]}
                  saved={queuedIds.has(job.id)}
                  onToggleSave={toggleSave}
                  queued={queuedIds.has(job.id)}
                />
              ))}
            </div>
          ) : null}

          {queue.length > 0 ? (
            <div className="alert alert-info" style={{ marginTop: '1rem' }}>
              {queue.length} job{queue.length > 1 ? 's' : ''} in the apply queue.{' '}
              <Link href="/agent" style={{ textDecoration: 'underline' }}>
                Open the agent page
              </Link>{' '}
              to export the pack and run the browser agent.
            </div>
          ) : null}
        </div>
      </div>

      {active ? (
        <ApplyPanel
          job={active}
          profile={profile}
          onClose={() => setActive(null)}
          onMarkApplied={markApplied}
        />
      ) : null}
    </main>
  );
}
