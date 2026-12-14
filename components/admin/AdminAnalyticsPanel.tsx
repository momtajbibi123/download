'use client';

import React, { useEffect, useState } from 'react';
import { fetchAdminDownloadsAnalytics } from '@/lib/repository';
import { ApkApp, DownloadRecord } from '@/lib/types';
import { formatCompactNumber, formatDateShort } from '@/lib/security';
import { AppIcon } from '../AppIcon';

export function AdminAnalyticsPanel() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dailyCounts, setDailyCounts] = useState<Array<{ label: string; count: number }>>([]);
  const [monthlyCounts, setMonthlyCounts] = useState<Array<{ label: string; count: number }>>([]);
  const [topApps, setTopApps] = useState<ApkApp[]>([]);
  const [recentDownloads, setRecentDownloads] = useState<DownloadRecord[]>([]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchAdminDownloadsAnalytics();
        if (active) {
          setDailyCounts(res.dailyCounts);
          setMonthlyCounts(res.monthlyCounts);
          setTopApps(res.topApps);
          setRecentDownloads(res.recentDownloads);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load analytics.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="h-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-4 text-xs text-red-700 dark:text-red-300">
        {error}
      </div>
    );
  }

  const maxDaily = Math.max(1, ...dailyCounts.map((d) => d.count));
  const maxMonthly = Math.max(1, ...monthlyCounts.map((m) => m.count));

  return (
    <div className="space-y-8">
      {/* Daily & Monthly Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Daily Downloads (Last 14 Days)
            </h2>
            <span className="text-xs text-slate-500 font-mono-tabular">
              {dailyCounts.reduce((s, d) => s + d.count, 0).toLocaleString()} total
            </span>
          </div>

          <div className="flex items-end gap-1.5 h-40 pt-4">
            {dailyCounts.map((item) => {
              const heightPct = Math.max(4, Math.round((item.count / maxDaily) * 100));
              return (
                <div
                  key={item.label}
                  className="flex-1 flex flex-col items-center justify-end gap-1.5 h-full"
                  title={`${item.label}: ${item.count} downloads`}
                >
                  <span className="text-[10px] font-mono-tabular text-slate-500">
                    {item.count > 0 ? item.count : ''}
                  </span>
                  <div
                    className="w-full rounded-t bg-[#01875F] dark:bg-emerald-500 transition-all"
                    style={{ height: `${heightPct}%` }}
                  />
                  <span className="text-[10px] font-mono-tabular text-slate-400 truncate max-w-full">
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Monthly Downloads (Last 6 Months)
            </h2>
            <span className="text-xs text-slate-500 font-mono-tabular">
              {monthlyCounts.reduce((s, m) => s + m.count, 0).toLocaleString()} total
            </span>
          </div>

          <div className="flex items-end gap-3 h-40 pt-4">
            {monthlyCounts.map((item) => {
              const heightPct = Math.max(4, Math.round((item.count / maxMonthly) * 100));
              return (
                <div
                  key={item.label}
                  className="flex-1 flex flex-col items-center justify-end gap-1.5 h-full"
                  title={`${item.label}: ${item.count} downloads`}
                >
                  <span className="text-[11px] font-mono-tabular text-slate-600 dark:text-slate-300">
                    {item.count}
                  </span>
                  <div
                    className="w-full rounded-t bg-slate-800 dark:bg-emerald-600 transition-all"
                    style={{ height: `${heightPct}%` }}
                  />
                  <span className="text-[11px] font-mono-tabular text-slate-400">
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* App-wise Top Downloaded & Recent History */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Most Downloaded Applications
            </h2>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {topApps.length === 0 ? (
              <p className="p-5 text-xs text-slate-500">No applications published yet.</p>
            ) : (
              topApps.map((app) => (
                <div key={app.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <AppIcon src={app.icon_url} name={app.name} size="sm" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {app.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        v{app.version_name} · {app.category?.name || 'Android'}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold font-mono-tabular text-[#01875F] dark:text-emerald-400">
                    {formatCompactNumber(app.download_count)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Recent Download Activity
            </h2>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-96 overflow-y-auto">
            {recentDownloads.length === 0 ? (
              <p className="p-5 text-xs text-slate-500">No download requests logged yet.</p>
            ) : (
              recentDownloads.map((rec) => (
                <div key={rec.id} className="flex items-center justify-between gap-3 px-5 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 dark:text-white truncate">
                      {rec.app?.name || 'Application'}
                    </p>
                    <p className="text-[11px] text-slate-500 font-mono-tabular">
                      v{rec.version_name || '—'} · {rec.client_fingerprint.slice(0, 8)}
                    </p>
                  </div>
                  <span className="text-[11px] font-mono-tabular text-slate-500 shrink-0">
                    {formatDateShort(rec.downloaded_at)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
