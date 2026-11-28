/**
 * Work out which applicant-tracking system hosts a posting, and whether this app
 * can submit the application for you without a signed-in browser session.
 *
 * Only Greenhouse exposes a documented, keyless, public endpoint for submitting
 * applications (Job Board API: POST /v1/boards/{board_token}/jobs/{id}). Every
 * other ATS (Lever, Ashby, Workday, SmartRecruiters, iCIMS, Taleo, ...) either
 * needs an employer API key or a signed-in account, so those are handed to the
 * local Playwright agent instead.
 */

export type AtsName =
  | 'greenhouse'
  | 'lever'
  | 'ashby'
  | 'workday'
  | 'smartrecruiters'
  | 'icims'
  | 'taleo'
  | 'other';

export interface AtsInfo {
  ats: AtsName;
  /** human label, e.g. "Greenhouse" or the bare host for an unknown site */
  label: string;
  /** board slug, when the URL exposes it */
  boardToken?: string;
  /** posting id inside the board */
  jobId?: string;
  /** true when the server can POST the application with no user session */
  canAutoSubmit: boolean;
  /** endpoint the server posts to when canAutoSubmit is true */
  endpoint?: string;
}

const HOSTS: Array<[RegExp, AtsName, string]> = [
  [/(^|\.)greenhouse\.io$/i, 'greenhouse', 'Greenhouse'],
  [/(^|\.)lever\.co$/i, 'lever', 'Lever'],
  [/(^|\.)ashbyhq\.com$/i, 'ashby', 'Ashby'],
  [/(^|\.)(myworkdayjobs|workday)\.com$/i, 'workday', 'Workday'],
  [/(^|\.)smartrecruiters\.com$/i, 'smartrecruiters', 'SmartRecruiters'],
  [/(^|\.)icims\.com$/i, 'icims', 'iCIMS'],
  [/(^|\.)taleo\.net$/i, 'taleo', 'Taleo'],
];

/** Greenhouse job post ids are numeric; anything after the id is tracking noise. */
const cleanId = (value?: string | null): string | undefined => {
  const digits = value?.match(/\d+/)?.[0];
  return digits || undefined;
};

function greenhouse(boardToken?: string, jobId?: string): AtsInfo {
  const id = cleanId(jobId);
  const token = boardToken?.trim() || undefined;
  const canAutoSubmit = Boolean(token && id);
  return {
    ats: 'greenhouse',
    label: 'Greenhouse',
    boardToken: token,
    jobId: id,
    canAutoSubmit,
    endpoint: canAutoSubmit
      ? `https://boards-api.greenhouse.io/v1/boards/${token}/jobs/${id}`
      : undefined,
  };
}

export function detectAts(url: string): AtsInfo {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { ats: 'other', label: 'Unknown', canAutoSubmit: false };
  }

  const host = parsed.hostname.toLowerCase();
  const hit = HOSTS.find(([re]) => re.test(host));

  if (!hit) {
    return {
      ats: 'other',
      label: parsed.hostname.replace(/^www\./, ''),
      canAutoSubmit: false,
    };
  }

  const [, ats, label] = hit;
  const params = parsed.searchParams;

  if (ats === 'greenhouse') {
    // Embedded widget: boards.greenhouse.io/embed/job_app?for=TOKEN&token=JOB_ID
    if (parsed.pathname.includes('/embed/')) {
      return greenhouse(
        params.get('for') ?? undefined,
        params.get('token') ?? params.get('gh_jid') ?? undefined,
      );
    }
    // Standard board: boards.greenhouse.io/{token}/jobs/{id}
    const segments = parsed.pathname.split('/').filter(Boolean);
    const jobsAt = segments.indexOf('jobs');
    if (jobsAt > 0) {
      return greenhouse(segments[jobsAt - 1], segments[jobsAt + 1]);
    }
    // Company career site with an embedded ?gh_jid= but no board slug in the path.
    return greenhouse(undefined, params.get('gh_jid') ?? undefined);
  }

  return { ats, label, canAutoSubmit: false };
}

/** Short label for a job card, e.g. "Greenhouse - one-click" or "Lever - via agent". */
export function atsSummary(info: AtsInfo): string {
  return info.canAutoSubmit ? `${info.label} - one-click` : `${info.label} - via agent`;
}
