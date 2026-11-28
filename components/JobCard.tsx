'use client';

import { detectAts } from '@/lib/ats';
import type { Job, OneClickState } from '@/lib/types';
import { relativeAge } from '@/lib/util';

interface Props {
  job: Job;
  onApply: (job: Job) => void;
  onOneClick: (job: Job) => void;
  oneClick: OneClickState;
  oneClickMessage?: string;
  saved: boolean;
  onToggleSave: (job: Job) => void;
  queued: boolean;
}

function scoreClass(score: number) {
  if (score >= 60) return 'score high';
  if (score >= 35) return 'score mid';
  return 'score low';
}

export default function JobCard({
  job,
  onApply,
  onOneClick,
  oneClick,
  oneClickMessage,
  saved,
  onToggleSave,
  queued,
}: Props) {
  const fresh = job.ageDays !== null && job.ageDays <= 7;
  const ats = detectAts(job.url);
  const applied = oneClick === 'applied';

  const applyLabel = applied
    ? 'Applied ✓'
    : oneClick === 'busy'
      ? 'Applying…'
      : oneClick === 'failed'
        ? '⚡ Retry apply'
        : ats.canAutoSubmit
          ? '⚡ One-click apply'
          : '⚡ Apply via agent';

  return (
    <article className="job-card">
      <div className="job-card-top">
        <div style={{ minWidth: 0 }}>
          <div className="job-title">{job.title}</div>
          <div className="job-company">{job.company}</div>

          <div className="job-meta">
            <span>📍 {job.location}</span>
            <span>🗂 {job.source}</span>
            <span>🕒 {relativeAge(job.ageDays)}</span>
            {job.salary ? <span>💰 {job.salary}</span> : null}
          </div>

          <div className="chips">
            {job.remote ? <span className="chip chip-good">Remote</span> : null}
            {fresh ? <span className="chip chip-accent">Fresh</span> : null}
            {job.ageDays === null ? <span className="chip chip-warn">Date unknown</span> : null}
            <span className={ats.canAutoSubmit ? 'chip chip-good' : 'chip'}>
              {ats.canAutoSubmit ? `⚡ ${ats.label} one-click` : `${ats.label} · agent`}
            </span>
            {job.matchedSkills.slice(0, 6).map((s) => (
              <span key={s} className="chip">
                {s}
              </span>
            ))}
          </div>
        </div>

        <div className={scoreClass(job.matchScore)} title="Profile fit score">
          {job.matchScore}
          <span>MATCH</span>
        </div>
      </div>

      {job.description ? (
        <p className="job-desc">{job.description.slice(0, 320)}</p>
      ) : null}

      <div className="job-actions">
        <button
          type="button"
          className="btn btn-accent btn-sm"
          disabled={oneClick === 'busy' || applied}
          onClick={() => onOneClick(job)}
          title={
            ats.canAutoSubmit
              ? `Submit this application now via ${ats.label}`
              : `Open the posting and queue it for the local ${ats.label} agent`
          }
        >
          {oneClick === 'busy' ? <span className="spinner" /> : null}
          {applyLabel}
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => onApply(job)}>
          {queued ? 'Review / re-generate' : 'Prepare letter'}
        </button>
        <a className="btn btn-sm" href={job.url} target="_blank" rel="noreferrer">
          Open posting ↗
        </a>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onToggleSave(job)}>
          {saved ? '★ In apply queue' : '☆ Add to apply queue'}
        </button>
      </div>

      {oneClickMessage && oneClick !== 'applied' && oneClick !== 'idle' ? (
        <p
          className="hint"
          style={{ marginTop: '0.55rem', color: oneClick === 'failed' ? '#ffb4b4' : undefined }}
        >
          {oneClickMessage}
        </p>
      ) : null}
    </article>
  );
}
