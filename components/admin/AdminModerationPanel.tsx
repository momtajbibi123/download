'use client';

import React, { useEffect, useState } from 'react';
import { Check, Eye, EyeOff, Star, Trash2 } from 'lucide-react';
import {
  deleteAdminReview,
  fetchAdminReports,
  fetchAdminReviews,
  updateAdminReportStatus,
  updateAdminReviewApproval,
} from '@/lib/repository';
import { AppReview, BrokenLinkReport, ReportStatus } from '@/lib/types';
import { formatDateShort } from '@/lib/security';

interface AdminModerationPanelProps {
  onChanged: () => void;
}

export function AdminModerationPanel({ onChanged }: AdminModerationPanelProps) {
  const [subTab, setSubTab] = useState<'reports' | 'reviews'>('reports');
  const [reports, setReports] = useState<BrokenLinkReport[]>([]);
  const [reviews, setReviews] = useState<AppReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [repData, revData] = await Promise.all([
        fetchAdminReports(),
        fetchAdminReviews(),
      ]);
      setReports(repData);
      setReviews(revData);
      const draft: Record<string, string> = {};
      repData.forEach((r) => {
        draft[r.id] = r.admin_notes || '';
      });
      setNotesDraft(draft);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load moderation items.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([fetchAdminReports(), fetchAdminReviews()])
      .then(([repData, revData]) => {
        if (!active) return;
        setReports(repData);
        setReviews(revData);
        const draft: Record<string, string> = {};
        repData.forEach((r) => {
          draft[r.id] = r.admin_notes || '';
        });
        setNotesDraft(draft);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load moderation items.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleReportStatus = async (reportId: string, status: ReportStatus) => {
    try {
      await updateAdminReportStatus(reportId, status, notesDraft[reportId] || '');
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update report.');
    }
  };

  const handleToggleReview = async (rev: AppReview) => {
    try {
      await updateAdminReviewApproval(rev.id, !rev.is_approved);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update review.');
    }
  };

  const handleDeleteReview = async (id: string) => {
    try {
      await deleteAdminReview(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete review.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <button
          type="button"
          onClick={() => setSubTab('reports')}
          className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
            subTab === 'reports'
              ? 'bg-[#01875F] text-white'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          Broken Link Reports ({reports.filter((r) => r.status === 'pending').length} pending)
        </button>
        <button
          type="button"
          onClick={() => setSubTab('reviews')}
          className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
            subTab === 'reviews'
              ? 'bg-[#01875F] text-white'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          User Reviews ({reviews.length})
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-48 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
      ) : subTab === 'reports' ? (
        reports.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500">
            No broken link reports have been submitted.
          </div>
        ) : (
          <div className="space-y-3">
            {reports.map((rep) => (
              <div
                key={rep.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {rep.app?.name || 'Application'}
                    </span>{' '}
                    <span className="text-slate-500">
                      · {rep.reason.replace(/_/g, ' ')} · {formatDateShort(rep.created_at)}
                    </span>
                  </div>
                  <span
                    className={`text-xs font-semibold capitalize ${
                      rep.status === 'pending'
                        ? 'text-amber-600 dark:text-amber-400'
                        : rep.status === 'resolved'
                        ? 'text-[#01875F] dark:text-emerald-400'
                        : 'text-slate-500'
                    }`}
                  >
                    {rep.status}
                  </span>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300">{rep.details}</p>
                {rep.reporter_email && (
                  <p className="text-[11px] text-slate-500">Reporter: {rep.reporter_email}</p>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={notesDraft[rep.id] || ''}
                    onChange={(e) =>
                      setNotesDraft((prev) => ({ ...prev, [rep.id]: e.target.value }))
                    }
                    placeholder="Admin resolution notes..."
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
                  />
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleReportStatus(rep.id, 'resolved')}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#01875F] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Resolve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReportStatus(rep.id, 'dismissed')}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : reviews.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500">
          No user reviews yet.
        </div>
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          {reviews.map((rev) => (
            <div key={rev.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {rev.author_name}
                  </span>
                  <span className="text-slate-500">on {rev.app?.name || 'App'}</span>
                  <span className="inline-flex items-center gap-0.5 text-amber-500 font-semibold">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                    {rev.rating}
                  </span>
                  <span className="text-slate-400">· {formatDateShort(rev.created_at)}</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">{rev.comment}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleReview(rev)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium"
                >
                  {rev.is_approved ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      Hide
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      Approve
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteReview(rev.id)}
                  className="p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600"
                  aria-label="Delete review"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
