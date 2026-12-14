'use client';

import React from 'react';
import Link from 'next/link';
import { Download, Star } from 'lucide-react';
import { ApkApp } from '@/lib/types';
import { formatCompactNumber } from '@/lib/security';
import { AppIcon } from './AppIcon';

interface AppCardProps {
  app: ApkApp;
}

export function AppCard({ app }: AppCardProps) {
  const detailHref = `/app?slug=${encodeURIComponent(app.slug)}`;
  const ratingDisplay = app.rating_count > 0 ? Number(app.rating_avg).toFixed(1) : 'New';

  return (
    <article className="group flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700">
      <div>
        <Link href={detailHref} className="flex items-start gap-4 focus-visible:outline-none">
          <AppIcon src={app.icon_url} name={app.name} size="md" />
          <div className="min-w-0 flex-1">
            <h3 className="text-[16px] font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-[#01875F] dark:group-hover:text-emerald-400 transition-colors">
              {app.name}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {app.developer_name}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                v{app.version_name}
              </span>
              <span aria-hidden="true">·</span>
              <span>{app.category?.name || 'Android'}</span>
              <span aria-hidden="true">·</span>
              <span>{app.file_size_label}</span>
            </div>
          </div>
        </Link>

        <p className="mt-3.5 text-sm text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
          {app.short_description}
        </p>
      </div>

      <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
          <span className="inline-flex items-center gap-1 font-medium text-slate-800 dark:text-slate-200">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
            {ratingDisplay}
          </span>
          <span aria-hidden="true">·</span>
          <span>{formatCompactNumber(app.download_count)} downloads</span>
        </div>

        <Link
          href={detailHref}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#01875F] hover:bg-[#016E4D] dark:bg-emerald-600 dark:hover:bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#01875F]"
        >
          <Download className="w-3.5 h-3.5" />
          Download
        </Link>
      </div>
    </article>
  );
}
