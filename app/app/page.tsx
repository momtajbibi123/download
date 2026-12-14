import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AppDetailsClient } from '@/components/AppDetailsClient';

export const metadata: Metadata = {
  title: 'APK Details & Download — DroidVault',
  description:
    'Inspect APK version details, Android compatibility, permissions, screenshots, user reviews, and download verified releases.',
};

export default function AppDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="h-44 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
        </div>
      }
    >
      <AppDetailsClient />
    </Suspense>
  );
}
