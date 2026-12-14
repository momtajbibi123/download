'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Save, Upload } from 'lucide-react';
import { SiteSettings } from '@/lib/types';
import { DEFAULT_SITE_SETTINGS } from '@/lib/preview-data';
import {
  fetchSiteSettings,
  updateAdminSiteSettings,
  uploadStorageAsset,
} from '@/lib/repository';
import { useSite } from '../SiteProvider';

export function AdminSettingsPanel() {
  const { refreshSiteData } = useSite();
  const [form, setForm] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetchSiteSettings()
      .then((data) => {
        if (active) setForm(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAssetUpload = async (
    field: 'logo_url' | 'favicon_url' | 'hero_banner_url',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(field);
    try {
      const res = await uploadStorageAsset(
        field === 'hero_banner_url' ? 'app-screenshots' : 'app-icons',
        file,
        `site-${field}`
      );
      setForm((prev) => ({ ...prev, [field]: res.publicUrl }));
      setFeedback({ type: 'ok', text: 'Asset uploaded. Remember to click Save Settings.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Upload failed.',
      });
    } finally {
      setUploading(null);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const updated = await updateAdminSiteSettings(form);
      setForm(updated);
      await refreshSiteData();
      setFeedback({ type: 'ok', text: 'Website settings saved and live.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="h-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
    );
  }

  return (
    <form
      onSubmit={handleSave}
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6"
    >
      {feedback && (
        <div
          className={`rounded-lg border p-3 text-xs font-medium flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
              : 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Website Name
          </label>
          <input
            type="text"
            required
            value={form.site_name}
            onChange={(e) => setForm((p) => ({ ...p, site_name: e.target.value }))}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Website Tagline
          </label>
          <input
            type="text"
            value={form.site_tagline}
            onChange={(e) => setForm((p) => ({ ...p, site_tagline: e.target.value }))}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
          Website Description
        </label>
        <textarea
          rows={2}
          value={form.site_description}
          onChange={(e) => setForm((p) => ({ ...p, site_description: e.target.value }))}
          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 border-t border-slate-200 dark:border-slate-800 pt-5">
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Logo URL
          </label>
          <input
            type="url"
            value={form.logo_url}
            onChange={(e) => setForm((p) => ({ ...p, logo_url: e.target.value }))}
            placeholder="https://..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
          />
          <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#01875F]">
            <Upload className="w-3 h-3" />
            <span>{uploading === 'logo_url' ? 'Uploading...' : 'Upload Logo'}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => handleAssetUpload('logo_url', e)}
              className="hidden"
            />
          </label>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Favicon URL
          </label>
          <input
            type="url"
            value={form.favicon_url}
            onChange={(e) => setForm((p) => ({ ...p, favicon_url: e.target.value }))}
            placeholder="https://..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
          />
          <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#01875F]">
            <Upload className="w-3 h-3" />
            <span>{uploading === 'favicon_url' ? 'Uploading...' : 'Upload Favicon'}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => handleAssetUpload('favicon_url', e)}
              className="hidden"
            />
          </label>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Homepage Banner URL
          </label>
          <input
            type="url"
            value={form.hero_banner_url}
            onChange={(e) => setForm((p) => ({ ...p, hero_banner_url: e.target.value }))}
            placeholder="https://..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
          />
          <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#01875F]">
            <Upload className="w-3 h-3" />
            <span>{uploading === 'hero_banner_url' ? 'Uploading...' : 'Upload Banner'}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => handleAssetUpload('hero_banner_url', e)}
              className="hidden"
            />
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-t border-slate-200 dark:border-slate-800 pt-5">
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Homepage Hero Title
          </label>
          <input
            type="text"
            value={form.hero_title}
            onChange={(e) => setForm((p) => ({ ...p, hero_title: e.target.value }))}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Hero Button Label
          </label>
          <input
            type="text"
            value={form.hero_cta_label}
            onChange={(e) => setForm((p) => ({ ...p, hero_cta_label: e.target.value }))}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
          Homepage Hero Subtitle
        </label>
        <textarea
          rows={2}
          value={form.hero_subtitle}
          onChange={(e) => setForm((p) => ({ ...p, hero_subtitle: e.target.value }))}
          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-t border-slate-200 dark:border-slate-800 pt-5">
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Contact Email
          </label>
          <input
            type="email"
            value={form.contact_email}
            onChange={(e) => setForm((p) => ({ ...p, contact_email: e.target.value }))}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Telegram Link
          </label>
          <input
            type="url"
            value={form.telegram_url}
            onChange={(e) => setForm((p) => ({ ...p, telegram_url: e.target.value }))}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            X / Twitter Link
          </label>
          <input
            type="url"
            value={form.twitter_url}
            onChange={(e) => setForm((p) => ({ ...p, twitter_url: e.target.value }))}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            GitHub Link
          </label>
          <input
            type="url"
            value={form.github_url}
            onChange={(e) => setForm((p) => ({ ...p, github_url: e.target.value }))}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-t border-slate-200 dark:border-slate-800 pt-5">
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            SEO Title
          </label>
          <input
            type="text"
            value={form.seo_title}
            onChange={(e) => setForm((p) => ({ ...p, seo_title: e.target.value }))}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            SEO Description
          </label>
          <input
            type="text"
            value={form.seo_description}
            onChange={(e) => setForm((p) => ({ ...p, seo_description: e.target.value }))}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
          Footer Information
        </label>
        <textarea
          rows={2}
          value={form.footer_text}
          onChange={(e) => setForm((p) => ({ ...p, footer_text: e.target.value }))}
          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
        />
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-[#01875F] hover:bg-[#016E4D] disabled:opacity-50 px-5 py-2.5 text-sm font-semibold text-white"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Website Settings'}</span>
        </button>
      </div>
    </form>
  );
}
