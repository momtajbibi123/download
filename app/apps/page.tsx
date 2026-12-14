import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AppsCatalogClient } from '@/components/AppsCatalogClient';

export const metadata: Metadata = {
  title: 'Browse Android APKs — DroidVault',
  description:
    'Search and filter verified Android APK apps and games by category, developer, release date, and popularity.',
};

export default function AppsDirectoryPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="h-10 w-64 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
        </div>
      }
    >
      <AppsCatalogClient />
    </Suspense>
  );
}
