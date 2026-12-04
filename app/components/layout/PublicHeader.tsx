'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import LogoTile from '@/components/layout/LogoTile';

interface PublicHeaderProps {
  user: User | null;
}

export default function PublicHeader({ user }: PublicHeaderProps) {
  const pathname = usePathname();

  const navLinks = [
    { href: '/', label: 'Home' },
    { href: '/about', label: 'About' },
    { href: '/developers', label: 'Developers' },
  ];

  return (
    <>
    <a href="#main-content" className="skip-link">Skip to main content</a>
    <header className="bg-primary-dark text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center space-x-3">
            <LogoTile />
            <span className="font-bold text-xl text-white">Review Works</span>
          </Link>

          {/* Navigation */}
          <nav aria-label="Main" className="hidden md:flex items-center space-x-8">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={pathname === link.href ? 'page' : undefined}
                className={`text-sm font-bold transition-colors ${
                  pathname === link.href
                    ? 'text-white underline underline-offset-8 decoration-2'
                    : 'text-white hover:text-primary-light'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Auth buttons */}
          <div className="flex items-center space-x-4">
            {user ? (
              <Link
                href="/dashboard"
                className="px-4 py-2 bg-white text-primary-dark text-sm font-bold rounded-md hover:bg-primary-lighter transition-colors"
              >
                Dashboard
              </Link>
            ) : (
              <Link
                href="/login"
                className="px-4 py-2 bg-white text-primary-dark text-sm font-bold rounded-md hover:bg-primary-lighter transition-colors"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
    </>
  );
}
