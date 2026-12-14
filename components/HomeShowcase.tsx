'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Download, Search, ShieldCheck, Star } from 'lucide-react';
import { motion } from 'motion/react';
import { ApkApp } from '@/lib/types';
import { PREVIEW_APPS } from '@/lib/preview-data';
import { fetchPublishedApps, isSupabaseConfigured } from '@/lib/repository';
import { STATIC_ASSETS } from '@/lib/assets';
import { formatCompactNumber, sanitizeHttpUrl } from '@/lib/security';
import { useSite } from './SiteProvider';
import { AppCard } from './AppCard';
import { AppIcon } from './AppIcon';
import { CategoryBadgeIcon } from './CategoryBadgeIcon';

export function HomeShowcase() {
  const { settings, categories } = useSite();
  const [apps, setApps] = useState<ApkApp[]>(isSupabaseConfigured ? [] : PREVIEW_APPS);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [quickQuery, setQuickQuery] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      if (!isSupabaseConfigured) {
        setApps(PREVIEW_APPS);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const fetched = await fetchPublishedApps({ sort: 'latest', limit: 60 });
        if (active) {
          setApps(fetched);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load APK repository.');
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

  const filteredApps = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    return apps.filter((app) => {
      const catMatch =
        activeCategory === 'all' || app.category?.slug === activeCategory;
      const queryMatch =
        !q ||
        app.name.toLowerCase().includes(q) ||
        app.developer_name.toLowerCase().includes(q) ||
        app.package_name.toLowerCase().includes(q);
      return catMatch && queryMatch;
    });
  }, [apps, activeCategory, quickQuery]);

  const featuredApps = useMemo(() => {
    const featured = apps.filter((a) => a.is_featured);
    return featured.length > 0 ? featured : apps.slice(0, 3);
  }, [apps]);

  const heroApp = featuredApps[0] || apps[0] || null;

  const latestApps = useMemo(
    () =>
      [...filteredApps].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      ),
    [filteredApps]
  );

  const popularApps = useMemo(
    () => [...apps].sort((a, b) => b.download_count - a.download_count).slice(0, 6),
    [apps]
  );

  const recentlyUpdatedApps = useMemo(
    () =>
      [...apps]
        .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
        .slice(0, 6),
    [apps]
  );

  const popularGames = useMemo(
    () =>
      apps
        .filter((a) => a.category?.slug === 'games')
        .sort((a, b) => b.download_count - a.download_count)
        .slice(0, 6),
    [apps]
  );

  const customHeroUrl = sanitizeHttpUrl(settings.hero_banner_url);
  const useLocalHeroImage =
    !customHeroUrl || customHeroUrl === STATIC_ASSETS.heroShowcase.src;

  return (
    <div className="bg-white dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100">
      {/* Featured APK Hero Section */}
      <section className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0E1420]">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="lg:col-span-7 flex flex-col justify-between space-y-6"
            >
              <div className="space-y-4">
                <p className="inline-flex items-center gap-2 text-xs font-semibold text-[#01875F] dark:text-emerald-400">
                  <ShieldCheck className="w-4 h-4" />
                  <span>{settings.site_tagline}</span>
                </p>

                <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-5xl text-balance leading-[1.12]">
                  {settings.hero_title}
                </h1>

                <p className="max-w-2xl text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                  {settings.hero_subtitle}
                </p>
              </div>

              {heroApp && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <AppIcon src={heroApp.icon_url} name={heroApp.name} size="lg" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#01875F] dark:text-emerald-400">
                        Featured Release
                      </p>
                      <h2 className="text-lg font-semibold text-slate-900 dark:text-white truncate">
                        {heroApp.name}
                      </h2>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        <span>{heroApp.developer_name}</span>
                        <span aria-hidden="true">·</span>
                        <span>v{heroApp.version_name}</span>
                        <span aria-hidden="true">·</span>
                        <span>{heroApp.file_size_label}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-200 font-medium">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          {Number(heroApp.rating_avg || 0).toFixed(1)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <Link
                    href={`/app?slug=${encodeURIComponent(heroApp.slug)}`}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#01875F] hover:bg-[#016E4D] dark:bg-emerald-600 dark:hover:bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="w-4 h-4" />
                    Get APK
                  </Link>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <Link
                  href="/apps"
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-white px-5 py-2.5 text-sm font-semibold text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors whitespace-nowrap"
                >
                  <span>{settings.hero_cta_label}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/categories"
                  className="text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-[#01875F] dark:hover:text-emerald-400 transition-colors whitespace-nowrap"
                >
                  Browse by Category
                </Link>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25 }}
              className="lg:col-span-5 relative min-h-[240px] lg:min-h-[320px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900"
            >
              {useLocalHeroImage ? (
                <Image
                  src={STATIC_ASSETS.heroShowcase}
                  alt="Android smartphones displaying verified APK apps"
                  fill
                  priority
                  referrerPolicy="no-referrer"
                  className="object-cover"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={customHeroUrl}
                  alt="Featured APK banner"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              )}
            </motion.div>
          </div>
        </div>
      </section>

      {/* Live Search & Category Filter Workspace */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-14">
        <div className="space-y-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Latest APK Releases
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Filter instantly by app name, developer, or category.
              </p>
            </div>

            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Filter by name or developer..."
                aria-label="Filter applications by name or developer"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 py-2 pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#01875F] focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
              />
            </div>
          </div>

          {/* Interactive Segmented Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeCategory === 'all'
                  ? 'bg-[#01875F] text-white'
                  : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              All Apps
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.slug)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  activeCategory === cat.slug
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
          ) : latestApps.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-10 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No matching applications found.
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveCategory('all');
                  setQuickQuery('');
                }}
                className="mt-3 text-xs font-semibold text-[#01875F] dark:text-emerald-400 hover:underline"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {latestApps.slice(0, 6).map((app) => (
                <AppCard key={app.id} app={app} />
              ))}
            </div>
          )}
        </div>

        {/* Trending & Most Downloaded Strip */}
        {popularApps.length > 0 && (
          <div className="border-t border-slate-200 dark:border-slate-800 pt-10 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  Most Downloaded &amp; Trending
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Community-verified builds ranked by total downloads.
                </p>
              </div>
              <Link
                href="/apps?sort=popular"
                className="inline-flex items-center gap-1 text-sm font-semibold text-[#01875F] dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
              >
                <span>View all</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {popularApps.slice(0, 6).map((app, idx) => (
                <Link
                  key={app.id}
                  href={`/app?slug=${encodeURIComponent(app.slug)}`}
                  className="flex items-center gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                >
                  <span className="w-5 text-sm font-semibold text-slate-400 tabular-nums shrink-0">
                    {idx + 1}
                  </span>
                  <AppIcon src={app.icon_url} name={app.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {app.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                      {app.category?.name || 'App'} · v{app.version_name} ·{' '}
                      {formatCompactNumber(app.download_count)}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#01875F] dark:text-emerald-400 shrink-0">
                    Get
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Recently Updated & Popular Games Two-Column Editorial Split */}
        <div className="border-t border-slate-200 dark:border-slate-800 pt-10 grid grid-cols-1 gap-10 lg:grid-cols-2">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Recently Updated
              </h2>
              <Link
                href="/apps?sort=updated"
                className="text-xs font-semibold text-[#01875F] dark:text-emerald-400 hover:underline"
              >
                See updates
              </Link>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              {recentlyUpdatedApps.slice(0, 4).map((app) => (
                <Link
                  key={app.id}
                  href={`/app?slug=${encodeURIComponent(app.slug)}`}
                  className="flex items-center justify-between gap-4 p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <AppIcon src={app.icon_url} name={app.name} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {app.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                        v{app.version_name} · {app.file_size_label}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
                    View
                  </span>
                </Link>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Popular Games
              </h2>
              <Link
                href="/apps?category=games"
                className="text-xs font-semibold text-[#01875F] dark:text-emerald-400 hover:underline"
              >
                Browse games
              </Link>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              {(popularGames.length > 0 ? popularGames : popularApps).slice(0, 4).map((app) => (
                <Link
                  key={app.id}
                  href={`/app?slug=${encodeURIComponent(app.slug)}`}
                  className="flex items-center justify-between gap-4 p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <AppIcon src={app.icon_url} name={app.name} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {app.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                        {app.developer_name} · ★ {Number(app.rating_avg || 0).toFixed(1)}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-lg bg-[#01875F] px-3 py-1.5 text-xs font-semibold text-white shrink-0">
                    Download
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* App Categories Grid */}
        <div className="border-t border-slate-200 dark:border-slate-800 pt-10 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                App Categories
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Explore curated Android APK collections by purpose.
              </p>
            </div>
            <Link
              href="/categories"
              className="text-sm font-semibold text-[#01875F] dark:text-emerald-400 hover:underline whitespace-nowrap"
            >
              All categories
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/apps?category=${encodeURIComponent(cat.slug)}`}
                className="flex items-start gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-[#01875F] dark:hover:border-emerald-500 transition-colors"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-[#01875F] dark:text-emerald-400 shrink-0">
                  <CategoryBadgeIcon
                    iconUrl={cat.icon_url}
                    iconName={cat.icon_name}
                    className="w-5 h-5"
                  />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {cat.name}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {cat.description || 'Verified Android APK releases in this category.'}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
