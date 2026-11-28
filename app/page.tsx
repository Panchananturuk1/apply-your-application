'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import ApplyPanel from '@/components/ApplyPanel';
import JobCard from '@/components/JobCard';
import SearchFilters from '@/components/SearchFilters';
import { useLocalState } from '@/lib/client';
import { DEFAULT_PROFILE, DEFAULT_SEARCH, STORAGE_KEYS } from '@/lib/profile';
import type { SearchOutcome, SourceStatus } from '@/lib/sources';
import type { ApplicationRecord, Job, Profile, SearchParams } from '@/lib/types';

const QUEUE_KEY = 'applyjobs.queue.v1';

export default function SearchPage() {
  const [profile] = useLocalState<Profile>(STORAGE_KEYS.profile, DEFAULT_PROFILE);
  const [params, setParams] = useLocalState<SearchParams>(STORAGE_KEYS.search, DEFAULT_SEARCH);
  const [applications, setApplications] = useLocalState<ApplicationRecord[]>(
    STORAGE_KEYS.applications,
    [],
  );
  const [queue, setQueue] = useLocalState<Job[]>(QUEUE_KEY, []);

  const [jobs, setJobs] = useState<Job[]>([]);
  const [status, setStatus] = useState<SourceStatus[]>([]);
  const [meta, setMeta] = useState({ scanned: 0, dropped: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<Job | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const patch = (p: Partial<SearchParams>) => setParams({ ...params, ...p });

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

  const upsertApplication = (record: ApplicationRecord) => {
    setApplications((prev) => {
      const idx = prev.findIndex((a) => a.jobId === record.jobId);
      if (idx === -1) return [record, ...prev];
      const next = [...prev];
      next[idx] = { ...next[idx], ...record };
      return next;
    });
  };

  const addToQueue = (job: Job) => {
    setQueue((prev) => (prev.some((j) => j.id === job.id) ? prev : [...prev, job]));
    upsertApplication({
      id: job.id,
      jobId: job.id,
      title: job.title,
      company: job.company,
      location: job.location,
      url: job.url,
      source: job.source,
      matchScore: job.matchScore,
      status: 'queued',
      updatedAt: new Date().toISOString(),
    });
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
    upsertApplication({
      id: job.id,
      jobId: job.id,
      title: job.title,
      company: job.company,
      location: job.location,
      url: job.url,
      source: job.source,
      matchScore: job.matchScore,
      status: 'applied',
      updatedAt: new Date().toISOString(),
      note,
    });
    setActive(null);
  };

  const handleApply = (job: Job) => {
    setActive(job);
    addToQueue(job);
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
              <b>{queue.length}</b>
              <span>In queue</span>
            </div>
            <div className="stat">
              <b>{appliedCount}</b>
              <span>Applied</span>
            </div>
          </div>

          {error ? <div className="alert alert-bad">{error}</div> : null}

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
