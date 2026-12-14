import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy — DroidVault',
  description: 'Privacy Policy governing data collection, download analytics, and user accounts.',
};

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
      <header className="border-b border-slate-200 dark:border-slate-800 pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          Privacy Policy
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Effective Date: December 2026
        </p>
      </header>

      <section className="space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          1. Anonymous Browsing &amp; Downloads
        </h2>
        <p>
          Visitors can search, inspect, and download publicly listed Android APK packages without creating an account. To prevent accidental duplicate download counting and ensure mirror reliability, we record a temporary session identifier and browser user-agent string when a download starts.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          2. Optional User Accounts &amp; Reviews
        </h2>
        <p>
          If you register an account for synced download history or submit an application review, your email address and submitted display name are stored securely in our Supabase database protected by Row Level Security policies.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          3. Data Retention &amp; Deletion
        </h2>
        <p>
          You may request removal of your account profile, submitted reviews, or support inquiries at any time via our Contact Support page.
        </p>
      </section>
    </article>
  );
}
