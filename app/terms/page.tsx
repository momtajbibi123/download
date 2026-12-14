import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms & Conditions — DroidVault',
  description: 'Terms and conditions for browsing and downloading APK packages.',
};

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
      <header className="border-b border-slate-200 dark:border-slate-800 pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          Terms &amp; Conditions
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Effective Date: December 2026
        </p>
      </header>

      <section className="space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          1. Acceptable Use
        </h2>
        <p>
          This repository provides Android APK packages for personal device installation, developer archival, and compatibility testing. Automated scraping, bandwidth abuse, or redistribution of modified binaries is prohibited.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          2. Intellectual Property &amp; Takedowns
        </h2>
        <p>
          All application names, icons, and trademarks remain the property of their respective developers. Copyright owners may request immediate package removal or version correction through the Contact Us form.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          3. User Contributions
        </h2>
        <p>
          Submitted reviews and broken-link reports must remain factual and constructive. Administrators reserve the right to moderate or remove spam and abusive submissions.
        </p>
      </section>
    </article>
  );
}
