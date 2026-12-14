'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search } from 'lucide-react';
import { ApkApp } from '@/lib/types';
import { fetchPublishedApps, isSupabaseConfigured } from '@/lib/repository';
import { PREVIEW_APPS } from '@/lib/preview-data';
import { useSite } from './SiteProvider';
import { AppCard } from './AppCard';
import { CategoryBadgeIcon } from './CategoryBadgeIcon';

type SortOption = 'latest' | 'popular' | 'updated' | 'rating';

export function AppsCatalogClient() {
  const { categories } = useSite();
  const router = useRouter();
  const searchParams = useSearchParams();

  const categorySlug = searchParams.get('category') || 'all';
  const query = searchParams.get('q') || '';
  const sort = (searchParams.get('sort') as SortOption) || 'latest';

  const [apps, setApps] = useState<ApkApp[]>(isSupabaseConfigured ? [] : PREVIEW_APPS);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchPublishedApps({
      categorySlug,
      query,
      sort,
    })
      .then((result) => {
        if (active) {
          setApps(result);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load applications.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [categorySlug, query, sort]);

  const updateUrlParams = (nextCat: string, nextQ: string, nextSort: SortOption) => {
    const params = new URLSearchParams();
    if (nextCat && nextCat !== 'all') params.set('category', nextCat);
    if (nextQ.trim()) params.set('q', nextQ.trim());
    if (nextSort !== 'latest') params.set('sort', nextSort);
    const qs = params.toString();
    router.replace(qs ? `/apps?${qs}` : '/apps');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-slate-200 dark:border-slate-800 pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Android APK Directory
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Search by application name, developer, or package identifier across verified builds.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => updateUrlParams(categorySlug, e.target.value, sort)}
              placeholder="Search app or developer..."
              aria-label="Search app or developer"
              className="w-full sm:w-64 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 py-2 pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100 focus:border-[#01875F] focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />
          </div>

          <select
            value={sort}
            aria-label="Sort applications"
            onChange={(e) =>
              updateUrlParams(categorySlug, query, e.target.value as SortOption)
            }
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 focus:border-[#01875F] focus:outline-none"
          >
            <option value="latest">Latest Releases</option>
            <option value="popular">Most Popular</option>
            <option value="updated">Recently Updated</option>
            <option value="rating">Top Rated</option>
          </select>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => updateUrlParams('all', query, sort)}
          className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            categorySlug === 'all'
              ? 'bg-[#01875F] text-white'
              : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          All Categories
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => updateUrlParams(cat.slug, query, sort)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              categorySlug === cat.slug
                ? 'bg-[#01875F] text-white'
                : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <CategoryBadgeIcon
              iconUrl={cat.icon_url}
              iconName={cat.icon_name}
              className="w-3.5 h-3.5"
            />
            <span>{cat.name}</span>
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 p-4 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-48 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse"
            />
          ))}
        </div>
      ) : apps.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 p-12 text-center space-y-3">
          <p className="text-base font-semibold text-slate-800 dark:text-slate-200">
            No APK packages matched your filters
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Try clearing your search query or switching to All Categories.
          </p>
          <button
            type="button"
            onClick={() => updateUrlParams('all', '', 'latest')}
            className="inline-flex items-center rounded-lg bg-[#01875F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#016E4D]"
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {apps.map((app) => (
            <AppCard key={app.id} app={app} />
          ))}
        </div>
      )}
    </div>
  );
}
