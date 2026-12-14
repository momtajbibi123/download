'use client';

import React, { useEffect, useState } from 'react';
import { Edit3, Plus, Trash2, Upload } from 'lucide-react';
import { Category } from '@/lib/types';
import {
  deleteAdminCategory,
  fetchCategories,
  uploadStorageAsset,
  upsertAdminCategory,
} from '@/lib/repository';
import { slugify } from '@/lib/security';
import { CategoryBadgeIcon } from '../CategoryBadgeIcon';

interface AdminCategoriesManagerProps {
  onChanged: () => void;
}

export function AdminCategoriesManager({ onChanged }: AdminCategoriesManagerProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [iconUrl, setIconUrl] = useState('');
  const [iconName, setIconName] = useState('Grid');
  const [isActive, setIsActive] = useState(true);
  const [sortOrder, setSortOrder] = useState(1);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await fetchCategories(true);
      setCategories(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetchCategories(true)
      .then((data) => {
        if (active) setCategories(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const resetForm = () => {
    setEditingId(undefined);
    setName('');
    setSlug('');
    setDescription('');
    setIconUrl('');
    setIconName('Grid');
    setIsActive(true);
    setSortOrder(categories.length + 1);
  };

  const handleEdit = (cat: Category) => {
    setEditingId(cat.id);
    setName(cat.name);
    setSlug(cat.slug);
    setDescription(cat.description || '');
    setIconUrl(cat.icon_url || '');
    setIconName(cat.icon_name || 'Grid');
    setIsActive(cat.is_active);
    setSortOrder(cat.sort_order);
    setFeedback(null);
  };

  const handleIconUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadStorageAsset('category-icons', file, name || 'category');
      setIconUrl(res.publicUrl);
      setFeedback('Category icon uploaded.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await upsertAdminCategory({
        id: editingId,
        name,
        slug: slug || slugify(name),
        description,
        icon_url: iconUrl,
        icon_name: iconName,
        is_active: isActive,
        sort_order: sortOrder,
      });
      resetForm();
      await load();
      onChanged();
      setFeedback('Category saved.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to save category.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (cat: Category) => {
    try {
      await upsertAdminCategory({
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        icon_url: cat.icon_url,
        icon_name: cat.icon_name,
        is_active: !cat.is_active,
        sort_order: cat.sort_order,
      });
      await load();
      onChanged();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to update status.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteAdminCategory(id);
      await load();
      onChanged();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to delete category.');
    }
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 self-start"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {editingId ? 'Edit Category' : 'Add New Category'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-slate-500 hover:text-slate-800"
            >
              Cancel edit
            </button>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Category Name *
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!editingId) setSlug(slugify(e.target.value));
            }}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Slug
            </label>
            <input
              type="text"
              required
              value={slug}
              onChange={(e) => setSlug(slugify(e.target.value))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Sort Order
            </label>
            <input
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Description
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Category Icon (Upload or Built-in Symbol)
          </label>
          <div className="flex items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? 'Uploading...' : 'Upload Icon'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleIconUpload}
                className="hidden"
              />
            </label>
            <select
              value={iconName}
              onChange={(e) => setIconName(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
            >
              <option value="Gamepad2">Gamepad</option>
              <option value="Wrench">Wrench</option>
              <option value="BookOpen">Book</option>
              <option value="Briefcase">Briefcase</option>
              <option value="Film">Media</option>
              <option value="Settings">Tools</option>
              <option value="Smartphone">Smartphone</option>
              <option value="Grid">Grid</option>
            </select>
          </div>
          {iconUrl && (
            <input
              type="url"
              value={iconUrl}
              onChange={(e) => setIconUrl(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
            />
          )}
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
          />
          <span>Active (visible on storefront)</span>
        </label>

        {feedback && (
          <p className="text-xs font-medium text-[#01875F] dark:text-emerald-400">
            {feedback}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#01875F] hover:bg-[#016E4D] disabled:opacity-50 px-4 py-2.5 text-xs font-semibold text-white"
        >
          <Plus className="w-4 h-4" />
          <span>{saving ? 'Saving...' : editingId ? 'Update Category' : 'Add Category'}</span>
        </button>
      </form>

      <div className="lg:col-span-7 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        {loading ? (
          <div className="h-48 animate-pulse bg-slate-50 dark:bg-slate-900" />
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Slug</th>
                <th className="px-4 py-3 font-semibold">Order</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {categories.map((cat) => (
                <tr key={cat.id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-[#01875F] dark:text-emerald-400">
                        <CategoryBadgeIcon
                          iconUrl={cat.icon_url}
                          iconName={cat.icon_name}
                          className="w-4 h-4"
                        />
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {cat.name}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono-tabular text-slate-500">{cat.slug}</td>
                  <td className="px-4 py-3 font-mono-tabular text-slate-600 dark:text-slate-300">
                    {cat.sort_order}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(cat)}
                      className={`font-semibold ${
                        cat.is_active
                          ? 'text-[#01875F] dark:text-emerald-400'
                          : 'text-slate-400'
                      }`}
                    >
                      {cat.is_active ? 'Active' : 'Hidden'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleEdit(cat)}
                        aria-label={`Edit ${cat.name}`}
                        className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(cat.id)}
                        aria-label={`Delete ${cat.name}`}
                        className="p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
