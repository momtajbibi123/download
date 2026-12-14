'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  Download,
  Flag,
  Lock,
  Share2,
  ShieldCheck,
  Smartphone,
  Star,
  X,
} from 'lucide-react';
import { ApkApp, AppReview, ReportReason } from '@/lib/types';
import {
  fetchAppBySlug,
  isSupabaseConfigured,
  recordAppDownload,
  resolveApkDownloadUrl,
  submitAppReview,
  submitBrokenReport,
} from '@/lib/repository';
import {
  formatCompactNumber,
  formatDateShort,
  sanitizeHttpUrl,
} from '@/lib/security';
import { AppIcon } from './AppIcon';
import { useSite } from './SiteProvider';

interface AppDetailsClientProps {
  slugOverride?: string;
}

export function AppDetailsClient({ slugOverride }: AppDetailsClientProps) {
  const searchParams = useSearchParams();
  const { settings } = useSite();
  const slug = slugOverride || searchParams.get('slug') || '';

  const [app, setApp] = useState<ApkApp | null>(null);
  const [reviews, setReviews] = useState<AppReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Download progress state
  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [downloadMessage, setDownloadMessage] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [showInstructions, setShowInstructions] = useState(false);

  // Share feedback
  const [copiedShare, setCopiedShare] = useState(false);

  // Lightbox screenshot
  const [activeScreenshot, setActiveScreenshot] = useState<string | null>(null);

  // Review form state
  const [reviewAuthor, setReviewAuthor] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState<string | null>(null);

  // Report broken link state
  const [reportOpen, setReportOpen] = useState(false);
  const [reportEmail, setReportEmail] = useState('');
  const [reportReason, setReportReason] = useState<ReportReason>('broken_link');
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);
  const [reportFeedback, setReportFeedback] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!slug) {
        setLoading(false);
        setApp(null);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const res = await fetchAppBySlug(slug);
        if (active) {
          setApp(res.app);
          setReviews(res.reviews);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load application details.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (app) {
      document.title = `${app.name} v${app.version_name} APK — ${settings.site_name}`;
    }
  }, [app, settings.site_name]);

  const downloadUrl = useMemo(() => (app ? resolveApkDownloadUrl(app) : ''), [app]);

  const handleDownloadApk = async () => {
    if (!app) return;
    setDownloadError(null);
    setDownloadMessage(null);
    setShowInstructions(true);

    if (!downloadUrl) {
      if (!isSupabaseConfigured) {
        setDownloadMessage(
          'Preview Mode: Connect your Supabase project and upload an APK in the Admin Panel to serve live binary downloads.'
        );
      } else {
        setDownloadError(
          'No APK binary or external mirror URL is attached to this release yet. Please report this link if needed.'
        );
      }
      return;
    }

    setDownloading(true);
    setDownloadProgress(0);

    try {
      const countRes = await recordAppDownload(app.id);
      if (countRes.ok && typeof countRes.downloadCount === 'number') {
        setApp((prev) =>
          prev ? { ...prev, download_count: countRes.downloadCount! } : prev
        );
      }

      const response = await fetch(downloadUrl);
      if (!response.ok) {
        throw new Error(`Download failed (${response.status})`);
      }

      const contentLength = Number(response.headers.get('content-length') || 0);
      const reader = response.body?.getReader();

      if (reader && contentLength > 0) {
        const chunks: Uint8Array[] = [];
        let received = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.length;
            setDownloadProgress(Math.min(100, Math.round((received / contentLength) * 100)));
          }
        }

        const blob = new Blob(chunks as BlobPart[], {
          type: 'application/vnd.android.package-archive',
        });
        const objectUrl = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = objectUrl;
        anchor.download = `${app.slug}-v${app.version_name}.apk`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 15000);
        setDownloadProgress(100);
        setDownloadMessage(`Download started: ${app.slug}-v${app.version_name}.apk`);
      } else {
        // Fallback when Content-Length is omitted
        const anchor = document.createElement('a');
        anchor.href = downloadUrl;
        anchor.download = `${app.slug}-v${app.version_name}.apk`;
        anchor.rel = 'noopener noreferrer';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setDownloadProgress(100);
        setDownloadMessage('Direct APK download started in your browser.');
      }
    } catch {
      // Cross-origin external hosts without CORS headers still allow standard anchor downloads
      const anchor = document.createElement('a');
      anchor.href = downloadUrl;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setDownloadProgress(null);
      setDownloadMessage('Opened external APK release link in a new tab.');
    } finally {
      setDownloading(false);
    }
  };

  const handleShare = async () => {
    if (!app) return;
    const url = typeof window !== 'undefined' ? window.location.href : '';
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `${app.name} v${app.version_name} APK`,
          text: app.short_description,
          url,
        });
        return;
      } catch {
        // Fall through to clipboard copy
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!app) return;
    setReviewFeedback(null);
    setSubmittingReview(true);
    try {
      const created = await submitAppReview({
        appId: app.id,
        authorName: reviewAuthor,
        rating: reviewRating,
        comment: reviewComment,
      });
      setReviews((prev) => [created, ...prev]);
      const nextCount = app.rating_count + 1;
      const nextAvg =
        ((app.rating_avg * app.rating_count) + created.rating) / nextCount;
      setApp((prev) =>
        prev
          ? {
              ...prev,
              rating_count: nextCount,
              rating_avg: Number(nextAvg.toFixed(2)),
            }
          : prev
      );
      setReviewAuthor('');
      setReviewComment('');
      setReviewRating(5);
      setReviewFeedback('Review published. Thank you for your feedback.');
    } catch (err) {
      setReviewFeedback(err instanceof Error ? err.message : 'Unable to post review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!app) return;
    setReportFeedback(null);
    setSubmittingReport(true);
    try {
      await submitBrokenReport({
        appId: app.id,
        reporterEmail: reportEmail,
        reason: reportReason,
        details: reportDetails,
      });
      setReportEmail('');
      setReportDetails('');
      setReportFeedback('Report submitted. An administrator will review this package shortly.');
    } catch (err) {
      setReportFeedback(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setSubmittingReport(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
        <div className="h-8 w-40 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
        <div className="h-44 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
      </div>
    );
  }

  if (error || !app) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          {error ? 'Unable to load application' : 'Application not found'}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {error || 'The requested APK release may have been unpublished or moved.'}
        </p>
        <Link
          href="/apps"
          className="inline-flex items-center gap-2 rounded-lg bg-[#01875F] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#016E4D]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Directory
        </Link>
      </div>
    );
  }

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: app.name,
    operatingSystem: `Android ${app.min_android_version}+`,
    applicationCategory: app.category?.name || 'UtilitiesApplication',
    softwareVersion: app.version_name,
    fileSize: app.file_size_label,
    author: {
      '@type': 'Organization',
      name: app.developer_name,
    },
    ...(app.rating_count > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: Number(app.rating_avg).toFixed(1),
            ratingCount: app.rating_count,
          },
        }
      : {}),
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, '\\u003c'),
        }}
      />

      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <Link href="/" className="hover:text-[#01875F] dark:hover:text-emerald-400">
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link
          href={
            app.category?.slug
              ? `/apps?category=${encodeURIComponent(app.category.slug)}`
              : '/apps'
          }
          className="hover:text-[#01875F] dark:hover:text-emerald-400"
        >
          {app.category?.name || 'Apps'}
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
          {app.name}
        </span>
      </nav>

      {/* Primary Play Store App Header & Download Module */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-5 min-w-0">
            <AppIcon src={app.icon_url} name={app.name} size="xl" />
            <div className="min-w-0 space-y-2">
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                {app.name}
              </h1>
              <p className="text-sm font-medium text-[#01875F] dark:text-emerald-400">
                {app.developer_name}
              </p>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                <span>Version {app.version_name}</span>
                <span aria-hidden="true">·</span>
                <span>{app.file_size_label}</span>
                <span aria-hidden="true">·</span>
                <span>Android {app.min_android_version}+</span>
                <span aria-hidden="true">·</span>
                <span>{app.category?.name || 'Android'}</span>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                  {Number(app.rating_avg || 0).toFixed(1)} ({app.rating_count} reviews)
                </span>
                <span>{formatCompactNumber(app.download_count)} downloads</span>
                <span>Updated {formatDateShort(app.updated_at)}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
            <button
              type="button"
              onClick={handleDownloadApk}
              disabled={downloading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#01875F] hover:bg-[#016E4D] dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:opacity-60 px-6 py-3 text-sm font-semibold text-white transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>
                {downloading
                  ? `Downloading${downloadProgress !== null ? ` (${downloadProgress}%)` : '...'}`
                  : `Download APK (${app.file_size_label})`}
              </span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                {copiedShare ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#01875F]" />
                    <span>Link Copied</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setReportOpen((v) => !v)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>Report Link</span>
              </button>
            </div>
          </div>
        </div>

        {/* Download Progress & Status Feedback */}
        {(downloadProgress !== null || downloadMessage || downloadError) && (
          <div className="mt-6 border-t border-slate-200 dark:border-slate-800 pt-5 space-y-3">
            {downloadProgress !== null && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                  <span>Transferring APK package...</span>
                  <span>{downloadProgress}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full bg-[#01875F] transition-all duration-150"
                    style={{ width: `${downloadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {downloadMessage && (
              <div className="flex items-start gap-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-3.5 text-xs text-emerald-900 dark:text-emerald-200">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#01875F] dark:text-emerald-400" />
                <span>{downloadMessage}</span>
              </div>
            )}

            {downloadError && (
              <div className="flex items-start gap-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-3.5 text-xs text-red-800 dark:text-red-200">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{downloadError}</span>
              </div>
            )}
          </div>
        )}

        {/* Download & Sideload Instructions */}
        {showInstructions && (
          <div className="mt-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-2">
            <h2 className="text-xs font-semibold text-slate-900 dark:text-white">
              How to install this APK on Android
            </h2>
            <ol className="list-decimal list-inside space-y-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <li>Wait for the <span className="font-mono-tabular">{app.slug}-v{app.version_name}.apk</span> file download to complete.</li>
              <li>Open your device Files app or browser Downloads list and tap the APK file.</li>
              <li>If prompted, enable &ldquo;Install unknown apps&rdquo; for your browser in Android Settings.</li>
              <li>Tap Install and verify the package identifier matches <span className="font-mono-tabular">{app.package_name}</span>.</li>
            </ol>
          </div>
        )}

        {/* Broken Link Report Inline Panel */}
        {reportOpen && (
          <form
            onSubmit={handleSubmitReport}
            className="mt-6 border-t border-slate-200 dark:border-slate-800 pt-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Report Broken Link or Package Issue
              </h2>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Issue Reason
                </label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value as ReportReason)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="broken_link">Broken download link (404)</option>
                  <option value="corrupted_apk">Corrupted or invalid APK file</option>
                  <option value="outdated_version">Outdated version</option>
                  <option value="malware_concern">Security or integrity concern</option>
                  <option value="other">Other issue</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Your Email (optional)
                </label>
                <input
                  type="email"
                  value={reportEmail}
                  onChange={(e) => setReportEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Details
              </label>
              <textarea
                rows={2}
                required
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Describe what happened when downloading or installing..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            {reportFeedback && (
              <p className="text-xs font-medium text-[#01875F] dark:text-emerald-400">
                {reportFeedback}
              </p>
            )}
            <button
              type="submit"
              disabled={submittingReport}
              className="rounded-lg bg-slate-900 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:bg-slate-800 disabled:opacity-50"
            >
              {submittingReport ? 'Submitting...' : 'Submit Report'}
            </button>
          </form>
        )}
      </section>

      {/* Screenshots Gallery */}
      {app.screenshots && app.screenshots.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Screenshots
          </h2>
          <div className="flex gap-4 overflow-x-auto pb-2">
            {app.screenshots.map((shot) => {
              const safeShot = sanitizeHttpUrl(shot.image_url);
              if (!safeShot) return null;
              return (
                <button
                  key={shot.id}
                  type="button"
                  onClick={() => setActiveScreenshot(safeShot)}
                  className="relative h-56 sm:h-64 aspect-video shrink-0 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 focus-visible:outline-2 focus-visible:outline-[#01875F]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={safeShot}
                    alt={`${app.name} screenshot`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Content Split: Description / What's New / Permissions + Technical Metadata */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-8">
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              About this application
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line">
              {app.full_description || app.short_description}
            </p>
          </section>

          {app.whats_new && (
            <section className="border-t border-slate-200 dark:border-slate-800 pt-6 space-y-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                What&apos;s New in v{app.version_name}
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line">
                {app.whats_new}
              </p>
            </section>
          )}

          <section className="border-t border-slate-200 dark:border-slate-800 pt-6 space-y-3">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              App Permissions
            </h2>
            {app.permissions && app.permissions.length > 0 ? (
              <ul className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                {app.permissions.map((perm, idx) => (
                  <li
                    key={`${perm}-${idx}`}
                    className="flex items-start gap-3 px-4 py-3 text-xs sm:text-sm text-slate-700 dark:text-slate-300"
                  >
                    <Lock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <span>{perm}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No special Android permissions listed for this release.
              </p>
            )}
          </section>

          {/* User Ratings & Reviews */}
          <section className="border-t border-slate-200 dark:border-slate-800 pt-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Ratings &amp; Reviews
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  Average {Number(app.rating_avg || 0).toFixed(1)} out of 5 ({app.rating_count} total reviews)
                </p>
              </div>
            </div>

            <form
              onSubmit={handleSubmitReview}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-5 space-y-4"
            >
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Write a Review
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Your Name
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={reviewAuthor}
                    onChange={(e) => setReviewAuthor(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Rating
                  </label>
                  <div className="flex items-center gap-1.5 pt-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        aria-label={`Rate ${star} stars`}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            star <= reviewRating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-300 dark:text-slate-600'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Review Comment
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share device compatibility, performance, or stability notes..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              {reviewFeedback && (
                <p className="text-xs font-medium text-[#01875F] dark:text-emerald-400">
                  {reviewFeedback}
                </p>
              )}
              <button
                type="submit"
                disabled={submittingReview}
                className="rounded-lg bg-[#01875F] hover:bg-[#016E4D] disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white transition-colors"
              >
                {submittingReview ? 'Posting...' : 'Post Review'}
              </button>
            </form>

            {reviews.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No reviews published yet. Be the first to review this release.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                {reviews.map((rev) => (
                  <div key={rev.id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {rev.author_name}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {formatDateShort(rev.created_at)}
                      </span>
                    </div>
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`w-3.5 h-3.5 ${
                            n <= rev.rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-200 dark:text-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {rev.comment}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Sidebar: Technical Package Metadata */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#01875F]" />
              <span>Package Information</span>
            </h2>
            <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">Package ID</dt>
                <dd className="font-mono-tabular text-slate-900 dark:text-slate-100 text-right break-all">
                  {app.package_name}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">Version</dt>
                <dd className="font-mono-tabular text-slate-900 dark:text-slate-100">
                  {app.version_name} ({app.version_code})
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">APK Size</dt>
                <dd className="font-mono-tabular text-slate-900 dark:text-slate-100">
                  {app.file_size_label}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">Requires Android</dt>
                <dd className="font-mono-tabular text-slate-900 dark:text-slate-100">
                  {app.min_android_version}+
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">Developer</dt>
                <dd className="text-slate-900 dark:text-slate-100 text-right">
                  {app.developer_name}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">Category</dt>
                <dd className="text-slate-900 dark:text-slate-100">
                  {app.category?.name || 'Android'}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">Updated</dt>
                <dd className="font-mono-tabular text-slate-900 dark:text-slate-100">
                  {formatDateShort(app.updated_at)}
                </dd>
              </div>
              {app.sha256_checksum && (
                <div className="py-2.5 space-y-1">
                  <dt className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#01875F]" />
                    <span>SHA-256 Checksum</span>
                  </dt>
                  <dd className="font-mono-tabular text-[11px] text-slate-700 dark:text-slate-300 break-all bg-slate-50 dark:bg-slate-950 p-2 rounded-lg border border-slate-200 dark:border-slate-800">
                    {app.sha256_checksum}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </aside>
      </div>

      {/* Screenshot Lightbox Modal */}
      {activeScreenshot && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setActiveScreenshot(null)}
        >
          <button
            type="button"
            onClick={() => setActiveScreenshot(null)}
            aria-label="Close screenshot preview"
            className="absolute top-4 right-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
          >
            <X className="w-5 h-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activeScreenshot}
            alt="App screenshot preview"
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] max-w-full rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
