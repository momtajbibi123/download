'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { AppDetailsClient } from '@/components/AppDetailsClient';

export default function NotFoundPage() {
  const pathname = usePathname() || '';

  // Support clean /apps/<slug> paths gracefully on static GitHub Pages deployments
  const appsMatch = pathname.match(/^\/apps\/([^/]+)\/?$/);
  if (appsMatch && appsMatch[1]) {
    const slug = decodeURIComponent(appsMatch[1]);
    return (
      <Suspense fallback={<div className="p-10 text-center text-sm">Loading application...</div>}>
        <AppDetailsClient slugOverride={slug} />
      </Suspense>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center space-y-4">
      <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Page not found</h1>
      <p className="text-sm text-slate-500 dark:text-slate-400">
        The requested page or APK package could not be located.
      </p>
      <Link
        href="/"
        className="inline-flex items-center gap-2 rounded-lg bg-[#01875F] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#016E4D]"
      >
        <ArrowLeft className="w-4 h-4" />
        Return Home
      </Link>
    </div>
  );
}
