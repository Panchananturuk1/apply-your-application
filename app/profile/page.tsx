'use client';

import { useState } from 'react';
import Link from 'next/link';
import ResumeUploader from '@/components/ResumeUploader';
import { useLocalState } from '@/lib/client';
import { DEFAULT_PROFILE, STORAGE_KEYS } from '@/lib/profile';
import type { Profile } from '@/lib/types';

export default function ProfilePage() {
  const [profile, setProfile] = useLocalState<Profile>(STORAGE_KEYS.profile, DEFAULT_PROFILE);
  const [saved, setSaved] = useState(false);

  const patch = (p: Partial<Profile>) => setProfile({ ...profile, ...p });

  const onParsed = (parsed: Partial<Profile>, filename: string) => {
    setProfile({ ...profile, ...parsed });
    window.localStorage.setItem(STORAGE_KEYS.resumeName, JSON.stringify(filename));
  };

  const flash = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 1600);
  };

  return (
    <main className="container">
      <div className="page-head">
        <div>
          <h1>Profile & resume</h1>
          <p>
            Everything saved here drives job matching and pre-fills application forms. Changes
            save to this browser automatically.
          </p>
        </div>
        <div className="btn-row">
          <Link className="btn btn-sm" href="/">
            Back to search
          </Link>
          <button type="button" className="btn btn-sm" onClick={flash}>
            {saved ? 'Saved ✓' : 'Save'}
          </button>
        </div>
      </div>

      <div className="layout">
        <div>
          <ResumeUploader onParsed={onParsed} />

          <div className="card">
            <div className="card-title">Job preferences</div>

            <label className="checkbox">
              <input
                type="checkbox"
                checked={profile.remoteOnly}
                onChange={(e) => patch({ remoteOnly: e.target.checked })}
              />
              Remote roles only
            </label>

            <label className="checkbox">
              <input
                type="checkbox"
                checked={profile.requireSponsorship}
                onChange={(e) =>
                  patch({
                    requireSponsorship: e.target.checked,
                    workAuthorization: e.target.checked
                      ? 'Requires sponsorship'
                      : 'No sponsorship needed',
                  })
                }
              />
              I need visa sponsorship
            </label>

            <div className="field" style={{ marginTop: '0.8rem' }}>
              <label htmlFor="countries">Preferred countries (comma separated)</label>
              <input
                id="countries"
                value={profile.preferredCountries.join(', ')}
                onChange={(e) =>
                  patch({
                    preferredCountries: e.target.value
                      .split(',')
                      .map((c) => c.trim())
                      .filter(Boolean),
                  })
                }
              />
            </div>

            <div className="row">
              <div className="field">
                <label htmlFor="notice">Notice period</label>
                <input
                  id="notice"
                  value={profile.noticePeriod}
                  onChange={(e) => patch({ noticePeriod: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="salary">Expected salary</label>
                <input
                  id="salary"
                  value={profile.expectedSalary}
                  onChange={(e) => patch({ expectedSalary: e.target.value })}
                  placeholder="optional"
                />
              </div>
            </div>

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setProfile({ ...DEFAULT_PROFILE })}
            >
              Reset to CV defaults
            </button>
          </div>
        </div>

        <div>
          <div className="card">
            <div className="card-title">Identity</div>
            <div className="row">
              <div className="field">
                <label htmlFor="fullName">Full name</label>
                <input
                  id="fullName"
                  value={profile.fullName}
                  onChange={(e) => patch({ fullName: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="years">Years of experience</label>
                <input
                  id="years"
                  type="number"
                  min={0}
                  max={40}
                  value={profile.yearsExperience}
                  onChange={(e) => patch({ yearsExperience: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="row">
              <div className="field">
                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  value={profile.email}
                  onChange={(e) => patch({ email: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="phone">Phone</label>
                <input
                  id="phone"
                  value={profile.phone}
                  onChange={(e) => patch({ phone: e.target.value })}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="location">Current location</label>
              <input
                id="location"
                value={profile.location}
                onChange={(e) => patch({ location: e.target.value })}
              />
            </div>

            <div className="row">
              <div className="field">
                <label htmlFor="linkedin">LinkedIn</label>
                <input
                  id="linkedin"
                  value={profile.linkedin}
                  onChange={(e) => patch({ linkedin: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="github">GitHub</label>
                <input
                  id="github"
                  value={profile.github}
                  onChange={(e) => patch({ github: e.target.value })}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="headline">Headline</label>
              <input
                id="headline"
                value={profile.headline}
                onChange={(e) => patch({ headline: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="summary">Professional summary</label>
              <textarea
                id="summary"
                value={profile.summary}
                onChange={(e) => patch({ summary: e.target.value })}
              />
            </div>
          </div>

          <div className="card">
            <div className="card-title">Skills & target titles</div>

            <div className="field">
              <label htmlFor="skills">Skills (comma separated — drives the match score)</label>
              <textarea
                id="skills"
                value={profile.skills.join(', ')}
                onChange={(e) =>
                  patch({
                    skills: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                style={{ minHeight: 120 }}
              />
            </div>

            <div className="field">
              <label htmlFor="titles">Target job titles</label>
              <textarea
                id="titles"
                value={profile.titles.join(', ')}
                onChange={(e) =>
                  patch({
                    titles: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                style={{ minHeight: 100 }}
              />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
