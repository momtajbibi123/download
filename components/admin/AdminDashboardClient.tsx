'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MessageSquareWarning,
  Package,
  Settings,
  ShieldAlert,
} from 'lucide-react';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  fetchAdminOverview,
  fetchCategories,
  fetchCurrentAdminProfile,
} from '@/lib/repository';
import { Category, Profile } from '@/lib/types';
import { formatCompactNumber } from '@/lib/security';
import { useSite } from '../SiteProvider';
import { AdminAppsManager } from './AdminAppsManager';
import { AdminCategoriesManager } from './AdminCategoriesManager';
import { AdminAnalyticsPanel } from './AdminAnalyticsPanel';
import { AdminModerationPanel } from './AdminModerationPanel';
import { AdminSettingsPanel } from './AdminSettingsPanel';

type AdminTab = 'overview' | 'apps' | 'categories' | 'analytics' | 'moderation' | 'settings';

export function AdminDashboardClient() {
  const { refreshSiteData } = useSite();
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  // Login & forgot password states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [forgotMode, setForgotMode] = useState(false);
  const [resetSent, setResetSent] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  // Dashboard states
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [categories, setCategories] = useState<Category[]>([]);
  const [overview, setOverview] = useState({
    totalApps: 0,
    publishedApps: 0,
    totalDownloads: 0,
    totalCategories: 0,
    totalUsers: 0,
    pendingReports: 0,
  });

  const loadDashboardData = useCallback(async () => {
    try {
      const [stats, cats] = await Promise.all([
        fetchAdminOverview(),
        fetchCategories(true),
      ]);
      setOverview(stats);
      setCategories(cats);
      await refreshSiteData();
    } catch {
      // Errors surfaced per panel
    }
  }, [refreshSiteData]);

  const verifyAdminSession = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setCheckingAuth(false);
      return;
    }
    setCheckingAuth(true);
    try {
      const prof = await fetchCurrentAdminProfile();
      if (prof && prof.role === 'admin') {
        setProfile(prof);
        setAuthError(null);
        await loadDashboardData();
      } else if (prof) {
        setProfile(null);
        setAuthError(
          'Access denied: your account does not have administrator privileges (role = admin).'
        );
      } else {
        setProfile(null);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to verify session.');
    } finally {
      setCheckingAuth(false);
    }
  }, [loadDashboardData]);

  useEffect(() => {
    let active = true;
    if (!isSupabaseConfigured) {
      Promise.resolve().then(() => {
        if (active) setCheckingAuth(false);
      });
      return () => {
        active = false;
      };
    }

    fetchCurrentAdminProfile()
      .then(async (prof) => {
        if (!active) return;
        if (prof && prof.role === 'admin') {
          setProfile(prof);
          setAuthError(null);
          await loadDashboardData();
        } else if (prof) {
          setProfile(null);
          setAuthError(
            'Access denied: your account does not have administrator privileges (role = admin).'
          );
        } else {
          setProfile(null);
        }
      })
      .catch((err) => {
        if (active) {
          setAuthError(err instanceof Error ? err.message : 'Unable to verify session.');
        }
      })
      .finally(() => {
        if (active) setCheckingAuth(false);
      });

    return () => {
      active = false;
    };
  }, [loadDashboardData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setSigningIn(true);
    setAuthError(null);
    setResetSent(null);

    try {
      if (forgotMode) {
        const redirectTo =
          typeof window !== 'undefined' ? `${window.location.origin}/admin` : undefined;
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo,
        });
        if (error) throw new Error(error.message);
        setResetSent('Password reset link sent to your email address.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw new Error(error.message);
        await verifyAdminSession();
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setProfile(null);
    setEmail('');
    setPassword('');
  };

  if (checkingAuth) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="h-64 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
      </div>
    );
  }

  if (!isSupabaseConfigured) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 space-y-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
              <ShieldAlert className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                Connect Supabase to Activate Admin Panel
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Supabase environment variables are not configured yet.
              </p>
            </div>
          </div>

          <ol className="list-decimal list-inside space-y-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <li>Create a Supabase project and run the complete schema in <code className="font-mono-tabular text-xs">supabase/schema.sql</code>.</li>
            <li>Set <code className="font-mono-tabular text-xs">NEXT_PUBLIC_SUPABASE_URL</code> and <code className="font-mono-tabular text-xs">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in your environment secrets.</li>
            <li>Create your admin user in Supabase Authentication and set <code className="font-mono-tabular text-xs">role = &apos;admin&apos;</code> in <code className="font-mono-tabular text-xs">public.profiles</code>.</li>
          </ol>

          <Link
            href="/"
            className="inline-flex items-center rounded-lg bg-[#01875F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#016E4D]"
          >
            Return to Storefront
          </Link>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 space-y-6">
          <div className="space-y-1.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#01875F] dark:text-emerald-400">
              <KeyRound className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white pt-2">
              {forgotMode ? 'Reset Admin Password' : 'Admin Panel Sign In'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {forgotMode
                ? 'Enter your administrator email to receive a Supabase reset link.'
                : 'Authenticated administrator role required to manage APKs, storage, and settings.'}
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Admin Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            {!forgotMode && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
            )}

            {authError && (
              <p className="text-xs text-red-600 dark:text-red-400">{authError}</p>
            )}
            {resetSent && (
              <p className="text-xs text-[#01875F] dark:text-emerald-400">{resetSent}</p>
            )}

            <button
              type="submit"
              disabled={signingIn}
              className="w-full rounded-lg bg-[#01875F] hover:bg-[#016E4D] disabled:opacity-50 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
            >
              {signingIn
                ? 'Please wait...'
                : forgotMode
                ? 'Send Password Reset Email'
                : 'Sign In to Admin Console'}
            </button>
          </form>

          <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setForgotMode((v) => !v);
                setAuthError(null);
                setResetSent(null);
              }}
              className="font-medium text-[#01875F] dark:text-emerald-400 hover:underline"
            >
              {forgotMode ? 'Back to Sign In' : 'Forgot Password?'}
            </button>
            <Link href="/" className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
              Back to Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const navTabs: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'apps', label: 'Applications', icon: Package },
    { id: 'categories', label: 'Categories', icon: FolderKanban },
    { id: 'analytics', label: 'Downloads', icon: BarChart3 },
    { id: 'moderation', label: 'Reports & Reviews', icon: MessageSquareWarning },
    { id: 'settings', label: 'Website Settings', icon: Settings },
  ];

  const kpiCards = [
    { label: 'Total Applications', value: overview.totalApps.toLocaleString() },
    { label: 'Published Apps', value: overview.publishedApps.toLocaleString() },
    { label: 'Total Downloads', value: formatCompactNumber(overview.totalDownloads) },
    { label: 'Total Categories', value: overview.totalCategories.toLocaleString() },
    { label: 'Registered Users', value: overview.totalUsers.toLocaleString() },
    { label: 'Pending Reports', value: overview.pendingReports.toLocaleString() },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-6 lg:flex-row">
        {/* Sidebar Navigation */}
        <aside className="lg:w-64 shrink-0 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div>
              <p className="text-xs font-semibold text-[#01875F] dark:text-emerald-400">
                Administrator Console
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 truncate mt-0.5">
                {profile.email}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1">
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[#01875F] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Workspace */}
        <div className="flex-1 min-w-0 space-y-6">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-4 flex items-center justify-between">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              {navTabs.find((t) => t.id === activeTab)?.label}
            </h1>
            <Link
              href="/"
              className="text-xs font-semibold text-[#01875F] dark:text-emerald-400 hover:underline"
            >
              View Live Storefront
            </Link>
          </div>

          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {kpiCards.map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
                  >
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {kpi.label}
                    </p>
                    <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white font-mono-tabular">
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Quick Publishing Workflow
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Upload a new Android APK binary, assign screenshots, or review pending user reports.
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab('apps')}
                    className="rounded-lg bg-[#01875F] hover:bg-[#016E4D] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Manage APKs
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('moderation')}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Review Reports
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'apps' && (
            <AdminAppsManager categories={categories} onChanged={loadDashboardData} />
          )}

          {activeTab === 'categories' && (
            <AdminCategoriesManager onChanged={loadDashboardData} />
          )}

          {activeTab === 'analytics' && <AdminAnalyticsPanel />}

          {activeTab === 'moderation' && (
            <AdminModerationPanel onChanged={loadDashboardData} />
          )}

          {activeTab === 'settings' && <AdminSettingsPanel />}
        </div>
      </div>
    </div>
  );
}
