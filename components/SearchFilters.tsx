'use client';

import { COUNTRIES } from '@/lib/countries';
import type { SearchParams } from '@/lib/types';

interface Props {
  params: SearchParams;
  onChange: (patch: Partial<SearchParams>) => void;
  onSearch: () => void;
  loading: boolean;
}

const PRESETS: Array<{ label: string; keywords: string; titles: string[] }> = [
  {
    label: '.NET',
    keywords: '.NET Core C# ASP.NET Core Web API',
    titles: ['.NET Developer', '.NET Engineer', 'Software Engineer'],
  },
  {
    label: 'Java',
    keywords: 'Java Spring Boot Microservices REST API',
    titles: ['Java Developer', 'Backend Engineer', 'Software Engineer'],
  },
  {
    label: 'Python',
    keywords: 'Python FastAPI Django Flask',
    titles: ['Python Developer', 'Backend Engineer', 'Software Engineer'],
  },
  {
    label: 'Angular',
    keywords: 'Angular TypeScript RxJS',
    titles: ['Angular Developer', 'Frontend Developer', 'Full Stack Developer'],
  },
  {
    label: 'React',
    keywords: 'React Next.js TypeScript',
    titles: ['React Developer', 'Frontend Developer', 'Full Stack Developer'],
  },
  {
    label: 'Cloud',
    keywords: 'Azure AWS DevOps CI/CD',
    titles: ['Cloud Engineer', 'DevOps Engineer', 'Software Engineer'],
  },
  {
    label: 'Full stack',
    keywords: 'full stack developer',
    titles: ['Full Stack Developer', 'Full Stack Engineer', 'Software Engineer'],
  },
];

export default function SearchFilters({ params, onChange, onSearch, loading }: Props) {
  return (
    <div className="card sticky">
      <div className="card-title">Search filters</div>

      <div className="field">
        <label htmlFor="keywords">Keywords</label>
        <input
          id="keywords"
          value={params.keywords}
          onChange={(e) => onChange({ keywords: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onSearch();
          }}
          placeholder="dotnet java spring boot angular"
        />
        <div className="hint">Matched against title, tags and description.</div>
      </div>

      <div className="field">
        <label>Quick presets</label>
        <div className="chips">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              className="chip"
              style={{ cursor: 'pointer' }}
              onClick={() => onChange({ keywords: p.keywords, titles: p.titles })}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label htmlFor="titles">Target titles (comma separated)</label>
        <input
          id="titles"
          value={params.titles.join(', ')}
          onChange={(e) =>
            onChange({
              titles: e.target.value
                .split(',')
                .map((t) => t.trim())
                .filter(Boolean),
            })
          }
          placeholder="Software Engineer, Full Stack Developer"
        />
      </div>

      <div className="field">
        <label htmlFor="country">Location</label>
        <select
          id="country"
          value={params.country}
          onChange={(e) => onChange({ country: e.target.value })}
        >
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.label}
            </option>
          ))}
        </select>
        <div className="hint">
          Remote roles are kept from anywhere; on-site roles must match the country.
        </div>
      </div>

      <div className="field">
        <label htmlFor="maxAge">
          Posted within {params.maxAgeDays} days
        </label>
        <input
          id="maxAge"
          type="range"
          min={1}
          max={60}
          value={params.maxAgeDays}
          onChange={(e) => onChange({ maxAgeDays: Number(e.target.value) })}
          style={{ padding: 0, accentColor: '#4f7dff' }}
        />
        <div className="hint">
          Default 20 days. Postings with no date are kept and flagged &quot;date unknown&quot;.
        </div>
      </div>

      <div className="field">
        <label>Experience band (years)</label>
        <div className="row">
          <input
            type="number"
            min={0}
            max={30}
            value={params.minYears}
            onChange={(e) => onChange({ minYears: Number(e.target.value) })}
            aria-label="Minimum years"
          />
          <input
            type="number"
            min={0}
            max={30}
            value={params.maxYears}
            onChange={(e) => onChange({ maxYears: Number(e.target.value) })}
            aria-label="Maximum years"
          />
        </div>
        <div className="hint">LinkedIn-style band: 2-4 years for associate / mid level.</div>
      </div>

      <div className="field">
        <label htmlFor="minScore">Minimum match score: {params.minScore}</label>
        <input
          id="minScore"
          type="range"
          min={0}
          max={70}
          value={params.minScore}
          onChange={(e) => onChange({ minScore: Number(e.target.value) })}
          style={{ padding: 0, accentColor: '#4f7dff' }}
        />
        <div className="hint">
          Set to 0 to see everything the boards returned, warts and all.
        </div>
      </div>

      <div className="field">
        <label htmlFor="limit">Max results</label>
        <select
          id="limit"
          value={params.limit}
          onChange={(e) => onChange({ limit: Number(e.target.value) })}
        >
          {[30, 60, 100, 150, 200].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </div>

      <label className="checkbox">
        <input
          type="checkbox"
          checked={params.remoteOnly}
          onChange={(e) => onChange({ remoteOnly: e.target.checked })}
        />
        Remote only
      </label>

      <label className="checkbox">
        <input
          type="checkbox"
          checked={params.excludeIndia}
          onChange={(e) => onChange({ excludeIndia: e.target.checked })}
        />
        Exclude India-based postings
      </label>

      <label className="checkbox">
        <input
          type="checkbox"
          checked={params.excludeSenior}
          onChange={(e) => onChange({ excludeSenior: e.target.checked })}
        />
        Exclude senior / lead / staff titles
      </label>
      <div className="hint" style={{ marginTop: '-0.2rem' }}>
        Keeps the list at associate-to-mid level. Untick to see everything.
      </div>

      <button
        type="button"
        className="btn btn-primary btn-block"
        style={{ marginTop: '0.9rem' }}
        disabled={loading}
        onClick={onSearch}
      >
        {loading ? <span className="spinner" /> : null}
        {loading ? 'Searching boards...' : 'Search latest jobs'}
      </button>
    </div>
  );
}
