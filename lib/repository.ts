import { getSupabaseClient, isSupabaseConfigured } from './supabase';
import {
  DEFAULT_SITE_SETTINGS,
  PREVIEW_APPS,
  PREVIEW_CATEGORIES,
  PREVIEW_REVIEWS,
} from './preview-data';
import {
  ApkApp,
  AppReview,
  AppScreenshot,
  AppStatus,
  BrokenLinkReport,
  Category,
  DownloadRecord,
  Profile,
  ReportReason,
  ReportStatus,
  SiteSettings,
} from './types';
import {
  formatBytes,
  getClientFingerprint,
  sanitizeHttpUrl,
  slugify,
  validateApkFile,
  validateImageFile,
} from './security';

export interface AppQueryOptions {
  categorySlug?: string;
  query?: string;
  sort?: 'latest' | 'popular' | 'rating' | 'updated';
  featuredOnly?: boolean;
  limit?: number;
}

export async function fetchSiteSettings(): Promise<SiteSettings> {
  const supabase = getSupabaseClient();
  if (!supabase) return DEFAULT_SITE_SETTINGS;

  const { data, error } = await supabase
    .from('site_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle();

  if (error || !data) {
    return DEFAULT_SITE_SETTINGS;
  }

  return {
    ...DEFAULT_SITE_SETTINGS,
    ...data,
  };
}

export async function fetchCategories(includeInactive = false): Promise<Category[]> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return includeInactive
      ? PREVIEW_CATEGORIES
      : PREVIEW_CATEGORIES.filter((c) => c.is_active);
  }

  let query = supabase
    .from('categories')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });

  if (!includeInactive) {
    query = query.eq('is_active', true);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data || []) as Category[];
}

export async function fetchPublishedApps(options: AppQueryOptions = {}): Promise<ApkApp[]> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    let items = [...PREVIEW_APPS].filter((a) => a.status === 'published');
    if (options.categorySlug && options.categorySlug !== 'all') {
      items = items.filter((a) => a.category?.slug === options.categorySlug);
    }
    if (options.featuredOnly) {
      items = items.filter((a) => a.is_featured);
    }
    if (options.query) {
      const q = options.query.toLowerCase().trim();
      items = items.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          a.developer_name.toLowerCase().includes(q) ||
          a.package_name.toLowerCase().includes(q) ||
          a.short_description.toLowerCase().includes(q)
      );
    }
    if (options.sort === 'popular') {
      items.sort((a, b) => b.download_count - a.download_count);
    } else if (options.sort === 'rating') {
      items.sort((a, b) => b.rating_avg - a.rating_avg);
    } else if (options.sort === 'updated') {
      items.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
    } else {
      items.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }
    return options.limit ? items.slice(0, options.limit) : items;
  }

  let query = supabase
    .from('apps')
    .select('*, category:categories(*), screenshots:app_screenshots(*)')
    .eq('status', 'published');

  if (options.featuredOnly) {
    query = query.eq('is_featured', true);
  }

  if (options.query && options.query.trim()) {
    const safeQ = options.query.trim().replace(/[%_,()]/g, '');
    if (safeQ) {
      query = query.or(
        `name.ilike.%${safeQ}%,developer_name.ilike.%${safeQ}%,package_name.ilike.%${safeQ}%`
      );
    }
  }

  if (options.sort === 'popular') {
    query = query.order('download_count', { ascending: false });
  } else if (options.sort === 'rating') {
    query = query.order('rating_avg', { ascending: false });
  } else if (options.sort === 'updated') {
    query = query.order('updated_at', { ascending: false });
  } else {
    query = query.order('created_at', { ascending: false });
  }

  if (options.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  let apps = (data || []) as ApkApp[];
  if (options.categorySlug && options.categorySlug !== 'all') {
    apps = apps.filter((a) => a.category?.slug === options.categorySlug);
  }
  return apps;
}

export async function fetchAppBySlug(slug: string): Promise<{
  app: ApkApp | null;
  reviews: AppReview[];
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const app = PREVIEW_APPS.find((a) => a.slug === slug && a.status === 'published') || null;
    const reviews = app ? PREVIEW_REVIEWS.filter((r) => r.app_id === app.id) : [];
    return { app, reviews };
  }

  const { data: appData, error: appError } = await supabase
    .from('apps')
    .select('*, category:categories(*), screenshots:app_screenshots(*)')
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();

  if (appError) throw new Error(appError.message);
  if (!appData) return { app: null, reviews: [] };

  const { data: reviewsData, error: revError } = await supabase
    .from('reviews')
    .select('*')
    .eq('app_id', appData.id)
    .eq('is_approved', true)
    .order('created_at', { ascending: false });

  if (revError) throw new Error(revError.message);

  const sortedScreenshots = ((appData.screenshots || []) as AppScreenshot[]).sort(
    (a, b) => a.sort_order - b.sort_order
  );

  return {
    app: { ...(appData as ApkApp), screenshots: sortedScreenshots },
    reviews: (reviewsData || []) as AppReview[],
  };
}

export function resolveApkDownloadUrl(app: ApkApp): string {
  const supabase = getSupabaseClient();
  if (app.apk_storage_path && supabase) {
    const { data } = supabase.storage.from('apk-files').getPublicUrl(app.apk_storage_path);
    return sanitizeHttpUrl(data?.publicUrl);
  }
  return sanitizeHttpUrl(app.external_download_url);
}

export async function recordAppDownload(appId: string): Promise<{
  ok: boolean;
  downloadCount?: number;
  error?: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, error: 'Supabase is not configured yet.' };
  }

  const fingerprint = getClientFingerprint();
  const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '';

  const { data, error } = await supabase.rpc('record_app_download', {
    p_app_id: appId,
    p_fingerprint: fingerprint,
    p_user_agent: userAgent,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  const result = data as { ok?: boolean; download_count?: number; error?: string } | null;
  return {
    ok: Boolean(result?.ok),
    downloadCount: result?.download_count,
    error: result?.error,
  };
}

export async function submitAppReview(input: {
  appId: string;
  authorName: string;
  rating: number;
  comment: string;
}): Promise<AppReview> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Connect Supabase in your environment settings to save reviews.');
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data, error } = await supabase
    .from('reviews')
    .insert({
      app_id: input.appId,
      user_id: user?.id ?? null,
      author_name: input.authorName.trim(),
      rating: Math.min(5, Math.max(1, Math.round(input.rating))),
      comment: input.comment.trim(),
      is_approved: true,
    })
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return data as AppReview;
}

export async function submitBrokenReport(input: {
  appId: string;
  reporterEmail: string;
  reason: ReportReason;
  details: string;
}): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Connect Supabase in your environment settings to submit broken link reports.');
  }

  const { error } = await supabase.from('reports').insert({
    app_id: input.appId,
    reporter_email: input.reporterEmail.trim(),
    reason: input.reason,
    details: input.details.trim(),
  });

  if (error) throw new Error(error.message);
}

export async function submitContactMessage(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Connect Supabase in your environment settings to send support messages.');
  }

  const { error } = await supabase.from('contact_messages').insert({
    name: input.name.trim(),
    email: input.email.trim(),
    subject: input.subject.trim(),
    message: input.message.trim(),
  });

  if (error) throw new Error(error.message);
}

export async function fetchUserDownloadHistory(userId: string): Promise<DownloadRecord[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('downloads')
    .select('*, app:apps(id, name, slug, icon_url, version_name)')
    .eq('user_id', userId)
    .order('downloaded_at', { ascending: false })
    .limit(50);

  if (error) throw new Error(error.message);
  return (data || []) as DownloadRecord[];
}

// ============================================================================
// ADMIN DATA OPERATIONS (Protected by Supabase Auth + RLS)
// ============================================================================

export async function fetchCurrentAdminProfile(): Promise<Profile | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.user) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', session.user.id)
    .maybeSingle();

  if (error || !data) return null;
  return data as Profile;
}

export async function fetchAdminOverview(): Promise<{
  totalApps: number;
  publishedApps: number;
  totalDownloads: number;
  totalCategories: number;
  totalUsers: number;
  pendingReports: number;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const [appsRes, catsRes, usersRes, reportsRes] = await Promise.all([
    supabase.from('apps').select('id, status, download_count'),
    supabase.from('categories').select('id', { count: 'exact', head: true }),
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase
      .from('reports')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending'),
  ]);

  if (appsRes.error) throw new Error(appsRes.error.message);

  const appsList = (appsRes.data || []) as Array<{
    id: string;
    status: AppStatus;
    download_count: number;
  }>;

  const totalDownloads = appsList.reduce((sum, a) => sum + Number(a.download_count || 0), 0);
  const publishedApps = appsList.filter((a) => a.status === 'published').length;

  return {
    totalApps: appsList.length,
    publishedApps,
    totalDownloads,
    totalCategories: catsRes.count || 0,
    totalUsers: usersRes.count || 0,
    pendingReports: reportsRes.count || 0,
  };
}

export async function fetchAdminApps(): Promise<ApkApp[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('apps')
    .select('*, category:categories(*), screenshots:app_screenshots(*)')
    .order('updated_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data || []) as ApkApp[];
}

export async function uploadStorageAsset(
  bucket: 'app-icons' | 'apk-files' | 'app-screenshots' | 'category-icons',
  file: File,
  folderPrefix: string
): Promise<{ storagePath: string; publicUrl: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  if (bucket === 'apk-files') {
    const check = validateApkFile(file);
    if (!check.valid) throw new Error(check.error);
  } else {
    const maxBytes = bucket === 'category-icons' ? 2 * 1024 * 1024 : 10 * 1024 * 1024;
    const check = validateImageFile(file, maxBytes);
    if (!check.valid) throw new Error(check.error);
  }

  const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${slugify(folderPrefix) || 'asset'}/${Date.now()}-${cleanName}`;

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert: true,
      contentType: file.type || (bucket === 'apk-files' ? 'application/vnd.android.package-archive' : undefined),
    });

  if (uploadError) throw new Error(uploadError.message);

  const { data } = supabase.storage.from(bucket).getPublicUrl(storagePath);
  return {
    storagePath,
    publicUrl: data.publicUrl,
  };
}

export interface UpsertAppPayload {
  id?: string;
  name: string;
  slug?: string;
  package_name: string;
  developer_name: string;
  category_id: string | null;
  version_name: string;
  version_code: number;
  file_size_bytes: number;
  min_android_version: string;
  short_description: string;
  full_description: string;
  whats_new: string;
  permissions: string[];
  icon_url: string;
  apk_storage_path: string;
  external_download_url: string;
  sha256_checksum: string;
  is_featured: boolean;
  status: AppStatus;
}

export async function upsertAdminApp(payload: UpsertAppPayload): Promise<ApkApp> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const computedSlug = payload.slug ? slugify(payload.slug) : slugify(payload.name);
  const safeExternalUrl = sanitizeHttpUrl(payload.external_download_url);
  const safeIconUrl = sanitizeHttpUrl(payload.icon_url);

  const row = {
    name: payload.name.trim(),
    slug: computedSlug,
    package_name: payload.package_name.trim(),
    developer_name: payload.developer_name.trim(),
    category_id: payload.category_id || null,
    version_name: payload.version_name.trim(),
    version_code: Number(payload.version_code) || 1,
    file_size_bytes: Math.max(0, Number(payload.file_size_bytes) || 0),
    file_size_label: formatBytes(Math.max(0, Number(payload.file_size_bytes) || 0)),
    min_android_version: payload.min_android_version.trim() || '8.0',
    short_description: payload.short_description.trim(),
    full_description: payload.full_description.trim(),
    whats_new: payload.whats_new.trim(),
    permissions: payload.permissions.filter((p) => p.trim().length > 0),
    icon_url: safeIconUrl,
    apk_storage_path: payload.apk_storage_path.trim(),
    external_download_url: safeExternalUrl,
    sha256_checksum: payload.sha256_checksum.trim(),
    is_featured: payload.is_featured,
    status: payload.status,
  };

  if (payload.id) {
    const { data, error } = await supabase
      .from('apps')
      .update(row)
      .eq('id', payload.id)
      .select('*, category:categories(*), screenshots:app_screenshots(*)')
      .single();

    if (error) throw new Error(error.message);
    return data as ApkApp;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data, error } = await supabase
    .from('apps')
    .insert({ ...row, created_by: user?.id ?? null })
    .select('*, category:categories(*), screenshots:app_screenshots(*)')
    .single();

  if (error) throw new Error(error.message);
  return data as ApkApp;
}

export async function deleteAdminApp(appId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const { error } = await supabase.from('apps').delete().eq('id', appId);
  if (error) throw new Error(error.message);
}

export async function addAdminAppScreenshot(
  appId: string,
  imageUrl: string,
  storagePath: string,
  sortOrder: number
): Promise<AppScreenshot> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const { data, error } = await supabase
    .from('app_screenshots')
    .insert({
      app_id: appId,
      image_url: sanitizeHttpUrl(imageUrl),
      storage_path: storagePath,
      sort_order: sortOrder,
    })
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return data as AppScreenshot;
}

export async function deleteAdminAppScreenshot(screenshotId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const { error } = await supabase.from('app_screenshots').delete().eq('id', screenshotId);
  if (error) throw new Error(error.message);
}

export async function upsertAdminCategory(payload: {
  id?: string;
  name: string;
  slug?: string;
  description: string;
  icon_url: string;
  icon_name: string;
  is_active: boolean;
  sort_order: number;
}): Promise<Category> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const row = {
    name: payload.name.trim(),
    slug: payload.slug ? slugify(payload.slug) : slugify(payload.name),
    description: payload.description.trim(),
    icon_url: sanitizeHttpUrl(payload.icon_url),
    icon_name: payload.icon_name.trim() || 'Grid',
    is_active: payload.is_active,
    sort_order: Number(payload.sort_order) || 0,
  };

  if (payload.id) {
    const { data, error } = await supabase
      .from('categories')
      .update(row)
      .eq('id', payload.id)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as Category;
  }

  const { data, error } = await supabase.from('categories').insert(row).select('*').single();
  if (error) throw new Error(error.message);
  return data as Category;
}

export async function deleteAdminCategory(categoryId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const { error } = await supabase.from('categories').delete().eq('id', categoryId);
  if (error) throw new Error(error.message);
}

export async function fetchAdminDownloadsAnalytics(): Promise<{
  recentDownloads: DownloadRecord[];
  dailyCounts: Array<{ label: string; count: number }>;
  monthlyCounts: Array<{ label: string; count: number }>;
  topApps: ApkApp[];
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { recentDownloads: [], dailyCounts: [], monthlyCounts: [], topApps: [] };
  }

  const [dlRes, topRes] = await Promise.all([
    supabase
      .from('downloads')
      .select('*, app:apps(id, name, slug, icon_url, version_name)')
      .order('downloaded_at', { ascending: false })
      .limit(500),
    supabase
      .from('apps')
      .select('*, category:categories(*)')
      .order('download_count', { ascending: false })
      .limit(10),
  ]);

  if (dlRes.error) throw new Error(dlRes.error.message);
  if (topRes.error) throw new Error(topRes.error.message);

  const records = (dlRes.data || []) as DownloadRecord[];

  const dailyMap = new Map<string, number>();
  const now = new Date();
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    dailyMap.set(key, 0);
  }

  const monthlyMap = new Map<string, number>();
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    monthlyMap.set(key, 0);
  }

  for (const r of records) {
    const dayKey = r.downloaded_at.slice(0, 10);
    if (dailyMap.has(dayKey)) {
      dailyMap.set(dayKey, (dailyMap.get(dayKey) || 0) + 1);
    }
    const monthKey = r.downloaded_at.slice(0, 7);
    if (monthlyMap.has(monthKey)) {
      monthlyMap.set(monthKey, (monthlyMap.get(monthKey) || 0) + 1);
    }
  }

  const dailyCounts = Array.from(dailyMap.entries()).map(([k, count]) => ({
    label: k.slice(5),
    count,
  }));

  const monthlyCounts = Array.from(monthlyMap.entries()).map(([k, count]) => ({
    label: k,
    count,
  }));

  return {
    recentDownloads: records.slice(0, 40),
    dailyCounts,
    monthlyCounts,
    topApps: (topRes.data || []) as ApkApp[],
  };
}

export async function fetchAdminReviews(): Promise<AppReview[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('reviews')
    .select('*, app:apps(id, name, slug)')
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data || []) as AppReview[];
}

export async function updateAdminReviewApproval(reviewId: string, isApproved: boolean): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const { error } = await supabase
    .from('reviews')
    .update({ is_approved: isApproved })
    .eq('id', reviewId);

  if (error) throw new Error(error.message);
}

export async function deleteAdminReview(reviewId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const { error } = await supabase.from('reviews').delete().eq('id', reviewId);
  if (error) throw new Error(error.message);
}

export async function fetchAdminReports(): Promise<BrokenLinkReport[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('reports')
    .select('*, app:apps(id, name, slug, version_name)')
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data || []) as BrokenLinkReport[];
}

export async function updateAdminReportStatus(
  reportId: string,
  status: ReportStatus,
  adminNotes: string
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const { error } = await supabase
    .from('reports')
    .update({ status, admin_notes: adminNotes.trim() })
    .eq('id', reportId);

  if (error) throw new Error(error.message);
}

export async function updateAdminSiteSettings(payload: Partial<SiteSettings>): Promise<SiteSettings> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const cleanPayload = {
    id: 1,
    site_name: payload.site_name?.trim() || DEFAULT_SITE_SETTINGS.site_name,
    site_tagline: payload.site_tagline?.trim() || DEFAULT_SITE_SETTINGS.site_tagline,
    site_description: payload.site_description?.trim() || DEFAULT_SITE_SETTINGS.site_description,
    logo_url: sanitizeHttpUrl(payload.logo_url),
    favicon_url: sanitizeHttpUrl(payload.favicon_url),
    contact_email: payload.contact_email?.trim() || DEFAULT_SITE_SETTINGS.contact_email,
    telegram_url: sanitizeHttpUrl(payload.telegram_url),
    twitter_url: sanitizeHttpUrl(payload.twitter_url),
    github_url: sanitizeHttpUrl(payload.github_url),
    youtube_url: sanitizeHttpUrl(payload.youtube_url),
    hero_title: payload.hero_title?.trim() || DEFAULT_SITE_SETTINGS.hero_title,
    hero_subtitle: payload.hero_subtitle?.trim() || DEFAULT_SITE_SETTINGS.hero_subtitle,
    hero_banner_url: sanitizeHttpUrl(payload.hero_banner_url),
    hero_cta_label: payload.hero_cta_label?.trim() || DEFAULT_SITE_SETTINGS.hero_cta_label,
    seo_title: payload.seo_title?.trim() || DEFAULT_SITE_SETTINGS.seo_title,
    seo_description: payload.seo_description?.trim() || DEFAULT_SITE_SETTINGS.seo_description,
    footer_text: payload.footer_text?.trim() || DEFAULT_SITE_SETTINGS.footer_text,
  };

  const { data, error } = await supabase
    .from('site_settings')
    .upsert(cleanPayload, { onConflict: 'id' })
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return data as SiteSettings;
}

export { isSupabaseConfigured };
