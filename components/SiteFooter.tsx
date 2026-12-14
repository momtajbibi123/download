'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { useSite } from './SiteProvider';
import { sanitizeHttpUrl } from '@/lib/security';

export function SiteFooter() {
  const { settings } = useSite();

  const socialLinks = [
    { label: 'Telegram', url: sanitizeHttpUrl(settings.telegram_url) },
    { label: 'X / Twitter', url: sanitizeHttpUrl(settings.twitter_url) },
    { label: 'GitHub', url: sanitizeHttpUrl(settings.github_url) },
    { label: 'YouTube', url: sanitizeHttpUrl(settings.youtube_url) },
  ].filter((s) => Boolean(s.url));

  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131D] text-slate-600 dark:text-slate-400">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="md:col-span-2 space-y-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#01875F] text-white">
                <ShieldCheck className="h-3.5 w-3.5" />
              </span>
              <span>{settings.site_name}</span>
            </Link>
            <p className="max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {settings.footer_text}
            </p>
            {settings.contact_email && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Support:{' '}
                <a
                  href={`mailto:${settings.contact_email}`}
                  className="text-slate-700 dark:text-slate-300 underline hover:text-[#01875F]"
                >
                  {settings.contact_email}
                </a>
              </p>
            )}
          </div>

          <div>
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Browse Repository
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/apps?sort=latest" className="hover:text-[#01875F] dark:hover:text-emerald-400">
                  Latest APKs
                </Link>
              </li>
              <li>
                <Link href="/apps?sort=popular" className="hover:text-[#01875F] dark:hover:text-emerald-400">
                  Popular Apps
                </Link>
              </li>
              <li>
                <Link href="/apps?category=games" className="hover:text-[#01875F] dark:hover:text-emerald-400">
                  Popular Games
                </Link>
              </li>
              <li>
                <Link href="/categories" className="hover:text-[#01875F] dark:hover:text-emerald-400">
                  All Categories
                </Link>
              </li>
              <li>
                <Link href="/history" className="hover:text-[#01875F] dark:hover:text-emerald-400">
                  Download History
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Legal &amp; Support
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/contact" className="hover:text-[#01875F] dark:hover:text-emerald-400">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-[#01875F] dark:hover:text-emerald-400">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[#01875F] dark:hover:text-emerald-400">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link href="/disclaimer" className="hover:text-[#01875F] dark:hover:text-emerald-400">
                  Disclaimer
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-[#01875F] dark:hover:text-emerald-400">
                  Admin Console
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-slate-200 dark:border-slate-800 pt-6 sm:flex-row sm:items-center">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            © {new Date().getFullYear()} {settings.site_name}. All trademarks belong to their respective developers.
          </p>
          {socialLinks.length > 0 && (
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
              {socialLinks.map((item) => (
                <a
                  key={item.label}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-600 dark:text-slate-400 hover:text-[#01875F] dark:hover:text-emerald-400 transition-colors"
                >
                  {item.label}
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </footer>
  );
}
