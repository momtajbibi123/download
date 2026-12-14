'use client';

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  ImagePlus,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ApkApp, AppScreenshot, AppStatus, Category } from '@/lib/types';
import {
  addAdminAppScreenshot,
  deleteAdminApp,
  deleteAdminAppScreenshot,
  fetchAdminApps,
  uploadStorageAsset,
  upsertAdminApp,
} from '@/lib/repository';
import { formatBytes, formatCompactNumber, formatDateShort, slugify } from '@/lib/security';
import { AppIcon } from '../AppIcon';

interface AdminAppsManagerProps {
  categories: Category[];
  onChanged: () => void;
}

interface AppFormState {
  id?: string;
  name: string;
  slug: string;
  package_name: string;
  developer_name: string;
  category_id: string;
  version_name: string;
  version_code: number;
  file_size_bytes: number;
  min_android_version: string;
  short_description: string;
  full_description: string;
  whats_new: string;
  permissionsText: string;
  icon_url: string;
  apk_storage_path: string;
  external_download_url: string;
  sha256_checksum: string;
  is_featured: boolean;
  status: AppStatus;
}

const EMPTY_FORM: AppFormState = {
  name: '',
  slug: '',
  package_name: '',
  developer_name: '',
  category_id: '',
  version_name: '1.0.0',
  version_code: 1,
  file_size_bytes: 0,
  min_android_version: '8.0',
  short_description: '',
  full_description: '',
  whats_new: '',
  permissionsText: '',
  icon_url: '',
  apk_storage_path: '',
  external_download_url: '',
  sha256_checksum: '',
  is_featured: false,
  status: 'published',
};

export function AdminAppsManager({ categories, onChanged }: AdminAppsManagerProps) {
  const [apps, setApps] = useState<ApkApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<AppFormState>(EMPTY_FORM);
  const [screenshots, setScreenshots] = useState<AppScreenshot[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadApps = async () => {
    setLoading(true);
    try {
      const list = await fetchAdminApps();
      setApps(list);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to load apps.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetchAdminApps()
      .then((list) => {
        if (active) setApps(list);
      })
      .catch((err) => {
        if (active) {
          setFeedback({
            type: 'err',
            text: err instanceof Error ? err.message : 'Failed to load apps.',
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openNew = () => {
    setForm({
      ...EMPTY_FORM,
      category_id: categories[0]?.id || '',
    });
    setScreenshots([]);
    setEditing(true);
    setFeedback(null);
  };

  const openEdit = (app: ApkApp) => {
    setForm({
      id: app.id,
      name: app.name,
      slug: app.slug,
      package_name: app.package_name,
      developer_name: app.developer_name,
      category_id: app.category_id || categories[0]?.id || '',
      version_name: app.version_name,
      version_code: app.version_code,
      file_size_bytes: app.file_size_bytes,
      min_android_version: app.min_android_version,
      short_description: app.short_description,
      full_description: app.full_description,
      whats_new: app.whats_new,
      permissionsText: (app.permissions || []).join('\n'),
      icon_url: app.icon_url,
      apk_storage_path: app.apk_storage_path,
      external_download_url: app.external_download_url,
      sha256_checksum: app.sha256_checksum || '',
      is_featured: app.is_featured,
      status: app.status,
    });
    setScreenshots(app.screenshots || []);
    setEditing(true);
    setFeedback(null);
  };

  const handleIconUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingField('icon');
    setFeedback(null);
    try {
      const res = await uploadStorageAsset('app-icons', file, form.name || 'app');
      setForm((prev) => ({ ...prev, icon_url: res.publicUrl }));
      setFeedback({ type: 'ok', text: 'App icon uploaded to Supabase Storage.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Icon upload failed.',
      });
    } finally {
      setUploadingField(null);
      e.target.value = '';
    }
  };

  const handleApkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingField('apk');
    setFeedback(null);
    try {
      const res = await uploadStorageAsset('apk-files', file, form.slug || form.name || 'apk');
      setForm((prev) => ({
        ...prev,
        apk_storage_path: res.storagePath,
        file_size_bytes: file.size,
      }));
      setFeedback({
        type: 'ok',
        text: `APK uploaded (${formatBytes(file.size)} automatically calculated).`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'APK upload failed.',
      });
    } finally {
      setUploadingField(null);
      e.target.value = '';
    }
  };

  const handleScreenshotUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !form.id) return;
    setUploadingField('screenshots');
    setFeedback(null);
    try {
      for (let i = 0; i < files.length; i += 1) {
        const res = await uploadStorageAsset(
          'app-screenshots',
          files[i],
          form.slug || form.name || 'app'
        );
        const created = await addAdminAppScreenshot(
          form.id,
          res.publicUrl,
          res.storagePath,
          screenshots.length + i + 1
        );
        setScreenshots((prev) => [...prev, created]);
      }
      setFeedback({ type: 'ok', text: 'Screenshots uploaded and attached.' });
      await loadApps();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Screenshot upload failed.',
      });
    } finally {
      setUploadingField(null);
      e.target.value = '';
    }
  };

  const handleRemoveScreenshot = async (id: string) => {
    try {
      await deleteAdminAppScreenshot(id);
      setScreenshots((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to remove screenshot.',
      });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const saved = await upsertAdminApp({
        id: form.id,
        name: form.name,
        slug: form.slug || slugify(form.name),
        package_name: form.package_name,
        developer_name: form.developer_name,
        category_id: form.category_id || null,
        version_name: form.version_name,
        version_code: form.version_code,
        file_size_bytes: form.file_size_bytes,
        min_android_version: form.min_android_version,
        short_description: form.short_description,
        full_description: form.full_description,
        whats_new: form.whats_new,
        permissions: form.permissionsText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
        icon_url: form.icon_url,
        apk_storage_path: form.apk_storage_path,
        external_download_url: form.external_download_url,
        sha256_checksum: form.sha256_checksum,
        is_featured: form.is_featured,
        status: form.status,
      });
      setForm((prev) => ({ ...prev, id: saved.id, slug: saved.slug }));
      setFeedback({
        type: 'ok',
        text: form.id
          ? 'Application updated successfully.'
          : 'Application created. You can now attach screenshots below.',
      });
      await loadApps();
      onChanged();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Save failed.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (app: ApkApp) => {
    const nextStatus: AppStatus = app.status === 'published' ? 'draft' : 'published';
    try {
      await upsertAdminApp({
        id: app.id,
        name: app.name,
        slug: app.slug,
        package_name: app.package_name,
        developer_name: app.developer_name,
        category_id: app.category_id,
        version_name: app.version_name,
        version_code: app.version_code,
        file_size_bytes: app.file_size_bytes,
        min_android_version: app.min_android_version,
        short_description: app.short_description,
        full_description: app.full_description,
        whats_new: app.whats_new,
        permissions: app.permissions || [],
        icon_url: app.icon_url,
        apk_storage_path: app.apk_storage_path,
        external_download_url: app.external_download_url,
        sha256_checksum: app.sha256_checksum,
        is_featured: app.is_featured,
        status: nextStatus,
      });
      await loadApps();
      onChanged();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to change status.',
      });
    }
  };

  const handleDelete = async (app: ApkApp) => {
    try {
      await deleteAdminApp(app.id);
      await loadApps();
      onChanged();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to delete app.',
      });
    }
  };

  const filtered = apps.filter((a) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      a.name.toLowerCase().includes(q) ||
      a.developer_name.toLowerCase().includes(q) ||
      a.package_name.toLowerCase().includes(q)
    );
  });

  if (editing) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {form.id ? `Edit APK: ${form.name}` : 'Add New APK Release'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Upload binary APK packages, icons, and metadata directly to Supabase.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <X className="w-4 h-4" />
            Back to List
          </button>
        </div>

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

        <form onSubmit={handleSave} className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                App Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    name: e.target.value,
                    slug: p.id ? p.slug : slugify(e.target.value),
                  }))
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                URL Slug *
              </label>
              <input
                type="text"
                required
                value={form.slug}
                onChange={(e) => setForm((p) => ({ ...p, slug: slugify(e.target.value) }))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Package Name *
              </label>
              <input
                type="text"
                required
                placeholder="com.example.app"
                value={form.package_name}
                onChange={(e) => setForm((p) => ({ ...p, package_name: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Developer Name *
              </label>
              <input
                type="text"
                required
                value={form.developer_name}
                onChange={(e) => setForm((p) => ({ ...p, developer_name: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <select
                value={form.category_id}
                onChange={(e) => setForm((p) => ({ ...p, category_id: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="">Uncategorized</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Minimum Android Version
              </label>
              <input
                type="text"
                required
                value={form.min_android_version}
                onChange={(e) =>
                  setForm((p) => ({ ...p, min_android_version: e.target.value }))
                }
                placeholder="8.0"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Version Name *
              </label>
              <input
                type="text"
                required
                value={form.version_name}
                onChange={(e) => setForm((p) => ({ ...p, version_name: e.target.value }))}
                placeholder="2.1.0"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Version Code *
              </label>
              <input
                type="number"
                min={1}
                required
                value={form.version_code}
                onChange={(e) =>
                  setForm((p) => ({ ...p, version_code: Number(e.target.value) || 1 }))
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                File Size (Bytes — auto on APK upload)
              </label>
              <input
                type="number"
                min={0}
                value={form.file_size_bytes}
                onChange={(e) =>
                  setForm((p) => ({ ...p, file_size_bytes: Number(e.target.value) || 0 }))
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular"
              />
              <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
                Display label: {formatBytes(form.file_size_bytes)}
              </p>
            </div>
          </div>

          {/* Storage Uploads: App Icon & APK Binary */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 border-t border-slate-200 dark:border-slate-800 pt-5">
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                App Icon (PNG/JPEG/WebP, max 5 MB)
              </label>
              <div className="flex items-center gap-3">
                <AppIcon src={form.icon_url} name={form.name || 'App'} size="md" />
                <div className="flex-1 space-y-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingField === 'icon' ? 'Uploading...' : 'Upload Icon'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleIconUpload}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="url"
                    value={form.icon_url}
                    onChange={(e) => setForm((p) => ({ ...p, icon_url: e.target.value }))}
                    placeholder="Or paste HTTPS icon URL"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                APK Package Upload (.apk, max 200 MB) or External URL
              </label>
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#01875F] hover:bg-[#016E4D] px-3.5 py-2 text-xs font-semibold text-white">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingField === 'apk' ? 'Uploading APK...' : 'Upload .apk File'}</span>
                    <input
                      type="file"
                      accept=".apk,application/vnd.android.package-archive"
                      onChange={handleApkUpload}
                      className="hidden"
                    />
                  </label>
                  <span className="text-xs text-slate-500 font-mono-tabular truncate">
                    {form.apk_storage_path || 'No stored binary yet'}
                  </span>
                </div>
                <input
                  type="url"
                  value={form.external_download_url}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, external_download_url: e.target.value }))
                  }
                  placeholder="Optional external APK download URL (https://...)"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Short Description *
              </label>
              <input
                type="text"
                required
                value={form.short_description}
                onChange={(e) => setForm((p) => ({ ...p, short_description: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                SHA-256 Checksum (optional)
              </label>
              <input
                type="text"
                value={form.sha256_checksum}
                onChange={(e) => setForm((p) => ({ ...p, sha256_checksum: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Full Description
            </label>
            <textarea
              rows={4}
              value={form.full_description}
              onChange={(e) => setForm((p) => ({ ...p, full_description: e.target.value }))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                What&apos;s New (Changelog)
              </label>
              <textarea
                rows={3}
                value={form.whats_new}
                onChange={(e) => setForm((p) => ({ ...p, whats_new: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                App Permissions (one per line)
              </label>
              <textarea
                rows={3}
                value={form.permissionsText}
                onChange={(e) => setForm((p) => ({ ...p, permissionsText: e.target.value }))}
                placeholder={'INTERNET\nACCESS_NETWORK_STATE'}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 dark:border-slate-800 pt-5">
            <div className="flex flex-wrap items-center gap-6">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={form.is_featured}
                  onChange={(e) => setForm((p) => ({ ...p, is_featured: e.target.checked }))}
                  className="rounded border-slate-300 text-[#01875F]"
                />
                <span>Featured on Homepage</span>
              </label>

              <div className="flex items-center gap-2 text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">Status:</span>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, status: e.target.value as AppStatus }))
                  }
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-medium"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#01875F] hover:bg-[#016E4D] disabled:opacity-50 px-6 py-2.5 text-sm font-semibold text-white transition-colors"
            >
              {saving ? 'Saving...' : form.id ? 'Save Changes' : 'Create APK Entry'}
            </button>
          </div>
        </form>

        {/* Screenshot Upload & Management (Available once app record exists) */}
        <div className="border-t border-slate-200 dark:border-slate-800 pt-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                App Screenshots
              </h3>
              <p className="text-xs text-slate-500">
                {form.id
                  ? 'Upload PNG/JPEG/WebP screenshots to Supabase Storage.'
                  : 'Save the application above first to attach screenshots.'}
              </p>
            </div>
            {form.id && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800">
                <ImagePlus className="w-4 h-4" />
                <span>
                  {uploadingField === 'screenshots' ? 'Uploading...' : 'Upload Screenshots'}
                </span>
                <input
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleScreenshotUpload}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {screenshots.length > 0 && (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {screenshots.map((shot) => (
                <div
                  key={shot.id}
                  className="relative group rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 aspect-video bg-slate-100 dark:bg-slate-900"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={shot.image_url}
                    alt="App screenshot"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveScreenshot(shot.id)}
                    aria-label="Remove screenshot"
                    className="absolute top-2 right-2 rounded-md bg-black/70 p-1.5 text-white opacity-90 hover:bg-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter applications..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#01875F] hover:bg-[#016E4D] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add New APK
        </button>
      </div>

      {feedback && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-700 dark:text-red-300">
          {feedback.text}
        </div>
      )}

      {loading ? (
        <div className="h-48 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No applications found.
          </p>
          <button
            type="button"
            onClick={openNew}
            className="text-xs font-semibold text-[#01875F] hover:underline"
          >
            Upload your first APK
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold">Application</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Version</th>
                <th className="px-4 py-3 font-semibold text-right">Downloads</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Updated</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.map((app) => (
                <tr key={app.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <AppIcon src={app.icon_url} name={app.name} size="sm" />
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-white truncate">
                          {app.name}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono-tabular truncate">
                          {app.package_name}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    {app.category?.name || '—'}
                  </td>
                  <td className="px-4 py-3 font-mono-tabular text-slate-700 dark:text-slate-300">
                    v{app.version_name} ({app.file_size_label})
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                    {formatCompactNumber(app.download_count)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`font-semibold ${
                        app.status === 'published'
                          ? 'text-[#01875F] dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {app.status === 'published' ? 'Published' : 'Draft'}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono-tabular text-slate-500">
                    {formatDateShort(app.updated_at)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <a
                        href={`/app?slug=${encodeURIComponent(app.slug)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open public page"
                        className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(app)}
                        title={app.status === 'published' ? 'Unpublish' : 'Publish'}
                        className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                      >
                        {app.status === 'published' ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(app)}
                        title="Edit APK"
                        className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(app)}
                        title="Delete APK"
                        className="p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-950/50 text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
