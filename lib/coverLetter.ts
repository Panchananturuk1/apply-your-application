import type { Job, Profile } from './types';

/**
 * Deterministic, ATS-friendly cover letter.
 * Keyword-aware: mirrors the skills the job asks for that are also in the
 * profile, so the letter reads as tailored without inventing experience.
 */
export function buildCoverLetter(job: Job, profile: Profile): string {
  const skills = profile.skills.map((s) => s.toLowerCase());
  const haystack = `${job.title} ${job.tags.join(' ')} ${job.description}`.toLowerCase();
  const emphasised = profile.skills.filter((s) => haystack.includes(s.toLowerCase())).slice(0, 6);
  const highlight = (emphasised.length ? emphasised : profile.skills.slice(0, 5)).join(', ');

  const today = new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const remoteLine = job.remote
    ? 'I am specifically looking for a fully remote role and am comfortable working across time zones.'
    : `I am open to relocating for this position in ${job.location || 'the advertised location'}.`;

  const sponsorshipLine = profile.requireSponsorship
    ? 'I would require visa sponsorship and can share documentation on request.'
    : 'I have full rights to work in the target location.';

  const years = profile.yearsExperience;

  return `${today}

Dear Hiring Team${job.company ? ` at ${job.company}` : ''},

I am writing to apply for the ${job.title} role${job.company ? ` at ${job.company}` : ''}. I am a full stack developer with ${years}+ years of hands-on experience building and modernising enterprise web applications, and the stack in your posting lines up closely with my day-to-day work.

Across my career I have delivered on the areas your role calls for${highlight ? `, working primarily with ${highlight}` : ''}. Most recently, as an Associate Engineering (Backend) consultant for Pearson Education at Ascendion, I led the migration of legacy .NET Framework applications to .NET Core / .NET 10, built Java Spring Boot REST services, and ran an Azure-to-AWS cloud migration while using Azure Application Insights and WebJobs for monitoring and background processing.

Earlier, at Centific on the UPS BOSS programme, I built scalable .NET Core and Spring Boot services backed by Azure Service Bus and Azure Cosmos DB, tuned EF Core and LINQ queries for high-traffic systems, and set up Azure DevOps CI/CD pipelines that cut deployment errors by roughly 25%. At Nivtech I built Angular and C# components wired to REST APIs over SQL Server, which is where my front-end and back-end skills came together.

What attracts me to ${job.company || 'your organisation'} is the chance to work on systems at real scale while continuing to grow across ${highlight.split(', ').slice(0, 3).join(', ') || 'modern .NET, Java and cloud platforms'}. I enjoy owning a problem end to end - API design, data modelling, performance tuning and the front-end experience - and I am comfortable operating in Agile teams with CI/CD as the default.

${remoteLine} ${sponsorshipLine}

My CV is attached and I would welcome the chance to talk through how I can contribute. Thank you for your time and consideration.

Kind regards,
${profile.fullName}
${profile.email} | ${profile.phone}
${profile.linkedin}${profile.github ? ` | ${profile.github}` : ''}
`.trim();
}

/** Short outreach note for LinkedIn / direct email applications. */
export function buildShortNote(job: Job, profile: Profile): string {
  return `Hi${job.company ? ` ${job.company} team` : ''} - I have applied for the ${job.title} role. I am a full stack developer with ${profile.yearsExperience}+ years across .NET Core, Java Spring Boot, Angular, Azure and AWS, and I would love to be considered. CV attached. Thanks, ${profile.fullName}.`;
}
