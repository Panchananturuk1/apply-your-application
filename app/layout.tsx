import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';
import NavLinks from '@/components/NavLinks';

export const metadata: Metadata = {
  title: 'Apply Your Application - IT job search & assisted auto-apply',
  description:
    'Search .NET, Java, Python, Angular, React, Azure and AWS roles outside India, filter to postings under 20 days old, and auto-apply with a local browser agent.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <div className="topbar-inner">
            <Link href="/" className="brand">
              <span className="brand-mark">AY</span>
              <span>
                Apply Your Application
                <small>IT roles outside India - remote first</small>
              </span>
            </Link>
            <NavLinks />
          </div>
        </header>
        {children}
        <footer className="footer">
          Postings come from Adzuna, Jooble, Remotive, Jobicy, Arbeitnow and The Muse.
          Always review a posting before submitting - the agent fills forms, it does not
          invent answers.
        </footer>
      </body>
    </html>
  );
}
