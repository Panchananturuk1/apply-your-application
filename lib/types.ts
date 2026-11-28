/** Shared domain types for the job search + apply workspace. */

export interface Job {
  /** stable id, `${source}:${rawId}` */
  id: string;
  title: string;
  company: string;
  location: string;
  /** normalised lower-case country name, e.g. "united states" */
  country: string;
  remote: boolean;
  url: string;
  source: string;
  description: string;
  salary: string;
  /** ISO timestamp when the posting was published, when the source exposes it */
  postedAt: string | null;
  /** whole days since publication; null when the source gives no date */
  ageDays: number | null;
  tags: string[];
  /** 0-100 fit against the active profile */
  matchScore: number;
  matchedSkills: string[];
}

export interface SearchParams {
  /** free-text query, e.g. "java spring boot" */
  keywords: string;
  /** role titles the user targets; used for scoring */
  titles: string[];
  /** country code from lib/countries.ts */
  country: string;
  remoteOnly: boolean;
  excludeIndia: boolean;
  /** drop Senior / Lead / Staff / Principal / Manager style titles */
  excludeSenior: boolean;
  /** only keep postings newer than this many days (default 20) */
  maxAgeDays: number;
  /** seniority band in years, used to drop obviously mismatched roles */
  minYears: number;
  maxYears: number;
  /** drop results scoring below this against the profile (0 = keep everything) */
  minScore: number;
  /** max results returned after filtering */
  limit: number;
}

export interface Profile {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  portfolio: string;
  headline: string;
  summary: string;
  yearsExperience: number;
  workAuthorization: string;
  requireSponsorship: boolean;
  remoteOnly: boolean;
  noticePeriod: string;
  expectedSalary: string;
  preferredCountries: string[];
  skills: string[];
  titles: string[];
}

export type ApplicationStatus =
  | 'queued'
  | 'applied'
  | 'manual'
  | 'failed'
  | 'skipped';

/** Per-card state for the one-click apply button. */
export type OneClickState = 'idle' | 'busy' | 'applied' | 'manual' | 'failed';

/** The resume bytes, kept in this browser only and sent with each apply. */
export interface ResumeFile {
  name: string;
  type: string;
  /** base64 data URL */
  dataUrl: string;
}

/** Response shape of POST /api/apply. */
export interface ApplyOutcome {
  ok: boolean;
  submitted: boolean;
  status: 'applied' | 'assisted' | 'failed';
  ats?: string;
  atsLabel?: string;
  message?: string;
  error?: string;
  detail?: string;
}

/** Settings for the "auto-apply all eligible" run. */
export interface AutoApplySettings {
  minScore: number;
  limit: number;
}

export interface ApplicationRecord {
  id: string;
  jobId: string;
  title: string;
  company: string;
  location: string;
  url: string;
  source: string;
  matchScore: number;
  status: ApplicationStatus;
  updatedAt: string;
  note?: string;
}

/** A job plus its generated cover letter, ready to hand to the local agent. */
export interface ApplyPackItem {
  id: string;
  title: string;
  company: string;
  location: string;
  url: string;
  source: string;
  matchScore: number;
  coverLetter: string;
}

/** Written to agent/apply-pack.json and consumed by agent/autoapply.mjs */
export interface ApplyPack {
  generatedAt: string;
  profile: Profile;
  /** absolute path to the resume file the agent should upload */
  resumePath: string;
  jobs: ApplyPackItem[];
}
