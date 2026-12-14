'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useSite } from '@/components/SiteProvider';
import { CategoryBadgeIcon } from '@/components/CategoryBadgeIcon';

export default function CategoriesPage() {
  const { categories } = useSite();

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          APK Categories
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Browse verified Android software collections organized by category.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((cat) => (
          <Link
            key={cat.id}
            href={`/apps?category=${encodeURIComponent(cat.slug)}`}
            className="group flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 hover:border-[#01875F] dark:hover:border-emerald-500 transition-colors"
          >
            <div className="space-y-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#01875F] dark:text-emerald-400">
                <CategoryBadgeIcon
                  iconUrl={cat.icon_url}
                  iconName={cat.icon_name}
                  className="w-6 h-6"
                />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white group-hover:text-[#01875F] dark:group-hover:text-emerald-400 transition-colors">
                  {cat.name}
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {cat.description || 'Explore verified Android APK packages in this category.'}
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center gap-1.5 text-xs font-semibold text-[#01875F] dark:text-emerald-400">
              <span>Browse {cat.name}</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
