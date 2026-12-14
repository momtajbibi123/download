import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Disclaimer — DroidVault',
  description: 'Independent software distribution disclaimer and package verification policy.',
};

export default function DisclaimerPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
      <header className="border-b border-slate-200 dark:border-slate-800 pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          Disclaimer
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Important Software Distribution Notice
        </p>
      </header>

      <section className="space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        <p>
          DroidVault is an independent Android software repository and is not affiliated with, endorsed by, or sponsored by Google LLC or the Google Play Store. Android is a trademark of Google LLC.
        </p>
        <p>
          We publish original, unmodified APK packages alongside developer metadata, version codes, requested permissions, and SHA-256 checksums where available. Users assume responsibility for verifying device compatibility and reviewing requested permissions prior to sideloading any application.
        </p>
        <p>
          If you encounter a corrupted package, mismatched signature, or broken download URL, please use the Report Link tool on the application details page so our team can investigate immediately.
        </p>
      </section>
    </article>
  );
}
