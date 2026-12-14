'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { History, LogIn, LogOut, UserPlus } from 'lucide-react';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { fetchUserDownloadHistory } from '@/lib/repository';
import { DownloadRecord } from '@/lib/types';
import { formatDateShort } from '@/lib/security';
import { AppIcon } from '@/components/AppIcon';

export default function DownloadHistoryPage() {
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [records, setRecords] = useState<DownloadRecord[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return;
    }

    let active = true;
    async function checkSession() {
      if (!supabase) return;
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (active && session?.user) {
        setUserId(session.user.id);
        setUserEmail(session.user.email || null);
        try {
          const hist = await fetchUserDownloadHistory(session.user.id);
          if (active) setRecords(hist);
        } catch {
          // Ignore error if table not initialized yet
        }
      }
      if (active) setLoading(false);
    }

    checkSession();
    return () => {
      active = false;
    };
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase) {
      setAuthError('Supabase is not configured in environment variables yet.');
      return;
    }

    setAuthError(null);
    setAuthSuccess(null);
    setSubmitting(true);

    try {
      if (mode === 'signin') {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw new Error(error.message);
        if (data.user) {
          setUserId(data.user.id);
          setUserEmail(data.user.email || null);
          const hist = await fetchUserDownloadHistory(data.user.id);
          setRecords(hist);
        }
      } else {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: fullName.trim() },
          },
        });
        if (error) throw new Error(error.message);
        setAuthSuccess(
          'Account created. Check your inbox if email verification is enabled, or sign in now.'
        );
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setUserId(null);
    setUserEmail(null);
    setRecords([]);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Download History
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Optional account sign-in to keep track of your downloaded APK versions across devices.
          </p>
        </div>

        {userId && (
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-600 dark:text-slate-300">{userEmail}</span>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="h-40 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
      ) : !isSupabaseConfigured ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-6 space-y-3">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            Supabase Authentication Not Connected Yet
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Public browsing and downloads require no login. Configure{' '}
            <code className="font-mono-tabular text-xs">NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
            <code className="font-mono-tabular text-xs">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to enable optional synced user download history.
          </p>
          <Link
            href="/apps"
            className="inline-flex items-center rounded-lg bg-[#01875F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#016E4D]"
          >
            Browse Public APKs
          </Link>
        </div>
      ) : !userId ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 max-w-lg space-y-6">
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-4">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setAuthError(null);
                setAuthSuccess(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                mode === 'signin'
                  ? 'bg-[#01875F] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setAuthError(null);
                setAuthSuccess(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                mode === 'signup'
                  ? 'bg-[#01875F] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              Create Account
            </button>
          </div>

          <form onSubmit={handleAuth} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            {authError && <p className="text-xs text-red-600 dark:text-red-400">{authError}</p>}
            {authSuccess && (
              <p className="text-xs text-[#01875F] dark:text-emerald-400">{authSuccess}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#01875F] hover:bg-[#016E4D] disabled:opacity-50 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'signin'
                ? 'Sign In to View History'
                : 'Register Free Account'}
            </button>
          </form>
        </div>
      ) : records.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-10 text-center space-y-3">
          <History className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            No downloads recorded on your account yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Downloads triggered while signed in appear here automatically.
          </p>
          <Link
            href="/apps"
            className="inline-flex items-center rounded-lg bg-[#01875F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#016E4D]"
          >
            Browse APK Catalog
          </Link>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          {records.map((rec) => (
            <div key={rec.id} className="flex items-center justify-between gap-4 p-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <AppIcon
                  src={rec.app?.icon_url}
                  name={rec.app?.name || 'APK'}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {rec.app?.name || 'Archived Application'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    v{rec.version_name || rec.app?.version_name || '1.0'} · Downloaded{' '}
                    {formatDateShort(rec.downloaded_at)}
                  </p>
                </div>
              </div>
              {rec.app?.slug && (
                <Link
                  href={`/app?slug=${encodeURIComponent(rec.app.slug)}`}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
                >
                  Open App
                </Link>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
