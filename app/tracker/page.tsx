'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { downloadJson, downloadText, useLocalState } from '@/lib/client';
import { DEFAULT_PROFILE, STORAGE_KEYS } from '@/lib/profile';
import type { ApplicationRecord, ApplicationStatus, Profile } from '@/lib/types';

const QUEUE_KEY = 'applyjobs.queue.v1';

const STATUS_CHIP: Record<ApplicationStatus, string> = {
  queued: 'chip chip-accent',
  applied: 'chip chip-good',
  manual: 'chip',
  failed: 'chip chip-bad',
  skipped: 'chip chip-warn',
};

export default function TrackerPage() {
  const [applications, setApplications] = useLocalState<ApplicationRecord[]>(
    STORAGE_KEYS.applications,
    [],
  );
  const [filter, setFilter] = useState<'all' | ApplicationStatus>('all');

  const rows = useMemo(
    () =>
      applications
        .filter((a) => filter === 'all' || a.status === filter)
        .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)),
    [applications, filter],
  );

  const counts = useMemo(() => {
    const base: Record<string, number> = { all: applications.length };
    for (const a of applications) base[a.status] = (base[a.status] ?? 0) + 1;
    return base;
  }, [applications]);

  const setStatus = (jobId: string, status: ApplicationStatus) => {
    setApplications((prev) =>
      prev.map((a) =>
        a.jobId === jobId ? { ...a, status, updatedAt: new Date().toISOString() } : a,
      ),
    );
  };

  const exportCsv = () => {
    const header = ['title', 'company', 'location', 'source', 'matchScore', 'status', 'updatedAt', 'url'];
    const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [
      header.join(','),
      ...applications.map((a) =>
        header.map((k) => escape((a as unknown as Record<string, unknown>)[k])).join(','),
      ),
    ].join('\n');
    downloadText('applications.csv', csv);
  };

  const clearAll = () => {
    if (!window.confirm('Delete every tracked application in this browser?')) return;
    setApplications([]);
    window.localStorage.removeItem(QUEUE_KEY);
  };

  const [profile] = useLocalState<Profile>(STORAGE_KEYS.profile, DEFAULT_PROFILE);

  return (
    <main className="container">
      <div className="page-head">
        <div>
          <h1>Applications</h1>
          <p>
            Tracked in this browser for {profile.fullName}. Import the agent&apos;s
            results.json here once a run finishes.
          </p>
        </div>
        <div className="btn-row">
          <Link className="btn btn-sm" href="/agent">
            Agent page
          </Link>
          <button type="button" className="btn btn-sm" onClick={exportCsv} disabled={!applications.length}>
            Export CSV
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => downloadJson('applications.json', applications)}
            disabled={!applications.length}
          >
            Export JSON
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={clearAll} disabled={!applications.length}>
            Clear
          </button>
        </div>
      </div>

      <div className="stat-row">
        {(['all', 'queued', 'applied', 'failed', 'skipped'] as const).map((k) => (
          <button
            key={k}
            type="button"
            className="stat"
            style={{
              cursor: 'pointer',
              textAlign: 'left',
              borderColor: filter === k ? 'var(--accent)' : undefined,
            }}
            onClick={() => setFilter(k)}
          >
            <b>{counts[k] ?? 0}</b>
            <span>{k}</span>
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <div className="empty">
          <h3>Nothing here yet</h3>
          <p>
            Queue jobs from the <Link href="/" style={{ textDecoration: 'underline' }}>search page</Link>{' '}
            and they will show up here.
          </p>
        </div>
      ) : (
        <div className="card" style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr>
                <th>Role</th>
                <th>Company</th>
                <th>Location</th>
                <th>Source</th>
                <th>Match</th>
                <th>Status</th>
                <th>Updated</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.jobId}>
                  <td>
                    <a href={a.url} target="_blank" rel="noreferrer" style={{ color: '#9db9ff' }}>
                      {a.title}
                    </a>
                  </td>
                  <td>{a.company}</td>
                  <td>{a.location}</td>
                  <td className="mono">{a.source}</td>
                  <td>{a.matchScore}</td>
                  <td>
                    <span className={STATUS_CHIP[a.status]}>{a.status}</span>
                  </td>
                  <td className="mono">{new Date(a.updatedAt).toLocaleString()}</td>
                  <td>
                    <select
                      value={a.status}
                      onChange={(e) => setStatus(a.jobId, e.target.value as ApplicationStatus)}
                      style={{ width: 120, padding: '0.25rem' }}
                    >
                      {(['queued', 'applied', 'manual', 'failed', 'skipped'] as const).map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
