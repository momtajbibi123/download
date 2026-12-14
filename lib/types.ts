export type AppStatus = 'published' | 'draft';
export type UserRole = 'user' | 'admin';
export type ReportReason =
  | 'broken_link'
  | 'corrupted_apk'
  | 'outdated_version'
  | 'malware_concern'
  | 'other';
export type ReportStatus = 'pending' | 'reviewed' | 'resolved' | 'dismissed';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon_url: string;
  icon_name: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface AppScreenshot {
  id: string;
  app_id: string;
  image_url: string;
  storage_path: string;
  sort_order: number;
  created_at: string;
}

export interface ApkApp {
  id: string;
  name: string;
  slug: string;
  package_name: string;
  developer_name: string;
  category_id: string | null;
  category?: Category | null;
  version_name: string;
  version_code: number;
  file_size_bytes: number;
  file_size_label: string;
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
  download_count: number;
  rating_avg: number;
  rating_count: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  screenshots?: AppScreenshot[];
}

export interface DownloadRecord {
  id: string;
  app_id: string;
  user_id: string | null;
  client_fingerprint: string;
  version_name: string;
  user_agent: string;
  downloaded_at: string;
  app?: Pick<ApkApp, 'id' | 'name' | 'slug' | 'icon_url' | 'version_name'>;
}

export interface AppReview {
  id: string;
  app_id: string;
  user_id: string | null;
  author_name: string;
  rating: number;
  comment: string;
  is_approved: boolean;
  created_at: string;
  updated_at: string;
  app?: Pick<ApkApp, 'id' | 'name' | 'slug'>;
}

export interface BrokenLinkReport {
  id: string;
  app_id: string;
  reporter_email: string;
  reason: ReportReason;
  details: string;
  status: ReportStatus;
  admin_notes: string;
  created_at: string;
  updated_at: string;
  app?: Pick<ApkApp, 'id' | 'name' | 'slug' | 'version_name'>;
}

export interface SiteSettings {
  id: number;
  site_name: string;
  site_tagline: string;
  site_description: string;
  logo_url: string;
  favicon_url: string;
  contact_email: string;
  telegram_url: string;
  twitter_url: string;
  github_url: string;
  youtube_url: string;
  hero_title: string;
  hero_subtitle: string;
  hero_banner_url: string;
  hero_cta_label: string;
  seo_title: string;
  seo_description: string;
  footer_text: string;
  updated_at: string;
}
