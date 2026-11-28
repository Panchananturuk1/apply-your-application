import type { Profile } from './types';

/** Skill dictionary used to pull keywords out of a pasted/uploaded resume. */
const SKILL_DICTIONARY: string[] = [
  '.NET Core',
  '.NET Framework',
  'ASP.NET Core',
  'ASP.NET',
  'C#',
  'Java',
  'Spring Boot',
  'Spring',
  'Hibernate',
  'Python',
  'Django',
  'Flask',
  'FastAPI',
  'Node.js',
  'Express',
  'TypeScript',
  'JavaScript',
  'Angular',
  'React',
  'Next.js',
  'Vue',
  'Redux',
  'RxJS',
  'HTML5',
  'CSS3',
  'SASS',
  'Tailwind',
  'Bootstrap',
  'Blazor',
  'MVC',
  'Web API',
  'RESTful API',
  'REST API',
  'GraphQL',
  'gRPC',
  'Microservices',
  'Docker',
  'Kubernetes',
  'Terraform',
  'Jenkins',
  'GitHub Actions',
  'Azure DevOps',
  'CI/CD',
  'Git',
  'Azure',
  'AWS',
  'GCP',
  'Azure Functions',
  'Azure Service Bus',
  'Azure Cosmos DB',
  'Azure Blob Storage',
  'Application Insights',
  'AWS Lambda',
  'DynamoDB',
  'S3',
  'EC2',
  'MySQL',
  'MS SQL Server',
  'PostgreSQL',
  'MongoDB',
  'Redis',
  'Entity Framework Core',
  'LINQ',
  'JWT',
  'OAuth',
  'Agile',
  'Scrum',
  'Jira',
  'Unit Testing',
  'xUnit',
  'NUnit',
  'Jest',
  'Cypress',
  'Playwright',
  'GenAI',
  'Prompt Engineering',
  'Machine Learning',
  'Data Science',
  'System Design',
];

const TITLE_DICTIONARY: string[] = [
  'Software Engineer',
  'Software Developer',
  'Full Stack Developer',
  'Full Stack Engineer',
  'Backend Developer',
  'Backend Engineer',
  'Frontend Developer',
  'Frontend Engineer',
  'UI Developer',
  'UI Engineer',
  '.NET Developer',
  '.NET Engineer',
  'Java Developer',
  'Java Engineer',
  'Angular Developer',
  'React Developer',
  'Cloud Engineer',
  'DevOps Engineer',
  'Application Developer',
  'Programmer Analyst',
];

/** Extract plain text from a PDF or DOCX buffer. */
export async function extractResumeText(
  buffer: Buffer,
  filename: string,
): Promise<string> {
  const lower = filename.toLowerCase();

  if (lower.endsWith('.pdf')) {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const doc = await pdfjs.getDocument({
      data: new Uint8Array(buffer),
      useWorkerFetch: false,
      isEvalSupported: false,
      useSystemFonts: true,
      disableFontFace: true,
    }).promise;

    const chunks: string[] = [];
    for (let i = 1; i <= doc.numPages; i += 1) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      chunks.push(
        content.items
          .map((item) => item.str ?? '')
          .join(' ')
          .replace(/\s+/g, ' '),
      );
    }
    return chunks.join('\n').trim();
  }

  if (lower.endsWith('.docx')) {
    const mammoth = await import('mammoth');
    const result = await mammoth.extractRawText({ buffer });
    return result.value.replace(/\n{3,}/g, '\n\n').trim();
  }

  if (lower.endsWith('.txt') || lower.endsWith('.md')) {
    return buffer.toString('utf-8').trim();
  }

  throw new Error('Unsupported file type. Upload a PDF, DOCX, TXT or MD resume.');
}

const firstMatch = (text: string, pattern: RegExp): string => {
  const m = text.match(pattern);
  return m ? m[0].trim() : '';
};

/**
 * Best-effort profile extraction. Deliberately conservative: it only fills
 * fields it is confident about so the user reviews rather than fixes garbage.
 */
export function parseProfile(text: string, fallback: Profile): Partial<Profile> {
  const flat = text.replace(/\s+/g, ' ');

  const email = firstMatch(flat, /[\w.+-]+@[\w-]+\.[\w.]{2,}/);
  const phone = firstMatch(flat, /(\+\d{1,3}[\s-]?)?\(?\d{2,4}\)?[\s-]?\d{3,4}[\s-]?\d{3,4}/);
  const linkedin = firstMatch(flat, /(https?:\/\/)?(www\.)?linkedin\.com\/[^\s|,)]+/i);
  const github = firstMatch(flat, /(https?:\/\/)?(www\.)?github\.com\/[^\s|,)]+/i);

  const yearsMatch = flat.match(/(\d{1,2})\s*\+?\s*(?:years?|yrs?)\s*(?:of\s*)?experience/i)
    ?? flat.match(/experience[^.]{0,40}?(\d{1,2})\s*\+?\s*years?/i);
  const yearsExperience = yearsMatch ? Number(yearsMatch[1]) : fallback.yearsExperience;

  const lower = flat.toLowerCase();
  const skills = SKILL_DICTIONARY.filter((s) => lower.includes(s.toLowerCase()));
  const titles = TITLE_DICTIONARY.filter((t) => lower.includes(t.toLowerCase()));

  // Name = first line that looks like a human name (no @, no digits, <= 4 words).
  const name = text
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l.length > 2 && l.length < 48 && !/[@\d]/.test(l) && l.split(' ').length <= 4);

  const summaryMatch = text.match(
    /(?:professional\s+summary|summary|profile|objective)\s*[:\n]+([\s\S]{40,900}?)(?:\n\s*\n|\n[A-Z][A-Z\s&]{4,}\n|$)/i,
  );

  return {
    ...(name ? { fullName: name } : {}),
    ...(email ? { email } : {}),
    ...(phone ? { phone } : {}),
    ...(linkedin ? { linkedin: linkedin.startsWith('http') ? linkedin : `https://${linkedin}` } : {}),
    ...(github ? { github: github.startsWith('http') ? github : `https://${github}` } : {}),
    ...(Number.isFinite(yearsExperience) ? { yearsExperience } : {}),
    ...(summaryMatch ? { summary: summaryMatch[1].replace(/\s+/g, ' ').trim() } : {}),
    ...(skills.length >= 4 ? { skills } : {}),
    ...(titles.length >= 2 ? { titles } : {}),
  };
}
