'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/', label: 'Job search' },
  { href: '/profile', label: 'Profile & resume' },
  { href: '/tracker', label: 'Applications' },
  { href: '/agent', label: 'Auto-apply agent' },
];

export default function NavLinks() {
  const pathname = usePathname();
  return (
    <nav className="nav">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} className={pathname === l.href ? 'active' : ''}>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
