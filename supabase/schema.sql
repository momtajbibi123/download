-- ============================================================================
-- DroidVault APK Repository — Complete Supabase PostgreSQL Schema, RLS & Storage
-- Run this script once in your Supabase SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. PROFILES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT DEFAULT '',
  avatar_url TEXT DEFAULT '',
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);

-- Helper function to verify admin role securely inside RLS policies
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

-- Automatically create a non-privileged 'user' profile on auth signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    'user'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. CATEGORIES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT DEFAULT '',
  icon_url TEXT DEFAULT '',
  icon_name TEXT DEFAULT 'Grid',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_categories_slug ON public.categories(slug);
CREATE INDEX IF NOT EXISTS idx_categories_active ON public.categories(is_active, sort_order);

-- ----------------------------------------------------------------------------
-- 3. APPS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.apps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  package_name TEXT NOT NULL,
  developer_name TEXT NOT NULL,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  version_name TEXT NOT NULL,
  version_code INT NOT NULL DEFAULT 1 CHECK (version_code >= 1),
  file_size_bytes BIGINT NOT NULL DEFAULT 0 CHECK (file_size_bytes >= 0),
  file_size_label TEXT NOT NULL DEFAULT '0 MB',
  min_android_version TEXT NOT NULL DEFAULT '8.0',
  short_description TEXT NOT NULL DEFAULT '',
  full_description TEXT NOT NULL DEFAULT '',
  whats_new TEXT DEFAULT '',
  permissions TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  icon_url TEXT DEFAULT '',
  apk_storage_path TEXT DEFAULT '',
  external_download_url TEXT DEFAULT '',
  sha256_checksum TEXT DEFAULT '',
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('published', 'draft')),
  download_count BIGINT NOT NULL DEFAULT 0 CHECK (download_count >= 0),
  rating_avg NUMERIC(3, 2) NOT NULL DEFAULT 0.00 CHECK (rating_avg >= 0 AND rating_avg <= 5),
  rating_count INT NOT NULL DEFAULT 0 CHECK (rating_count >= 0),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_apps_slug ON public.apps(slug);
CREATE INDEX IF NOT EXISTS idx_apps_status ON public.apps(status);
CREATE INDEX IF NOT EXISTS idx_apps_category ON public.apps(category_id);
CREATE INDEX IF NOT EXISTS idx_apps_featured ON public.apps(is_featured) WHERE status = 'published';
CREATE INDEX IF NOT EXISTS idx_apps_downloads ON public.apps(download_count DESC);
CREATE INDEX IF NOT EXISTS idx_apps_updated ON public.apps(updated_at DESC);

-- ----------------------------------------------------------------------------
-- 4. APP SCREENSHOTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.app_screenshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  app_id UUID NOT NULL REFERENCES public.apps(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  storage_path TEXT DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_screenshots_app ON public.app_screenshots(app_id, sort_order);

-- ----------------------------------------------------------------------------
-- 5. DOWNLOADS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.downloads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  app_id UUID NOT NULL REFERENCES public.apps(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  client_fingerprint TEXT NOT NULL DEFAULT 'anonymous',
  version_name TEXT NOT NULL DEFAULT '',
  user_agent TEXT DEFAULT '',
  downloaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_downloads_app ON public.downloads(app_id, downloaded_at DESC);
CREATE INDEX IF NOT EXISTS idx_downloads_user ON public.downloads(user_id, downloaded_at DESC);
CREATE INDEX IF NOT EXISTS idx_downloads_date ON public.downloads(downloaded_at DESC);
CREATE INDEX IF NOT EXISTS idx_downloads_dedupe ON public.downloads(app_id, client_fingerprint, downloaded_at DESC);

-- ----------------------------------------------------------------------------
-- 6. REVIEWS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  app_id UUID NOT NULL REFERENCES public.apps(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL CHECK (char_length(trim(author_name)) >= 2),
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL CHECK (char_length(trim(comment)) >= 3),
  is_approved BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reviews_app ON public.reviews(app_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.recalculate_app_rating()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_app_id UUID;
BEGIN
  target_app_id := COALESCE(NEW.app_id, OLD.app_id);

  UPDATE public.apps
  SET
    rating_avg = COALESCE((
      SELECT ROUND(AVG(rating)::numeric, 2)
      FROM public.reviews
      WHERE app_id = target_app_id AND is_approved = TRUE
    ), 0.00),
    rating_count = (
      SELECT COUNT(*)
      FROM public.reviews
      WHERE app_id = target_app_id AND is_approved = TRUE
    )
  WHERE id = target_app_id;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_recalculate_app_rating ON public.reviews;
CREATE TRIGGER trg_recalculate_app_rating
  AFTER INSERT OR UPDATE OR DELETE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.recalculate_app_rating();

-- ----------------------------------------------------------------------------
-- 7. REPORTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  app_id UUID NOT NULL REFERENCES public.apps(id) ON DELETE CASCADE,
  reporter_email TEXT DEFAULT '',
  reason TEXT NOT NULL CHECK (reason IN ('broken_link', 'corrupted_apk', 'outdated_version', 'malware_concern', 'other')),
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'resolved', 'dismissed')),
  admin_notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_status ON public.reports(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_app ON public.reports(app_id);

-- ----------------------------------------------------------------------------
-- 8. SITE SETTINGS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.site_settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  site_name TEXT NOT NULL DEFAULT 'DroidVault',
  site_tagline TEXT NOT NULL DEFAULT 'Verified Android APK Repository',
  site_description TEXT NOT NULL DEFAULT 'Download clean, verified Android APK packages with direct version archives and security checksums.',
  logo_url TEXT DEFAULT '',
  favicon_url TEXT DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT 'support@droidvault.example',
  telegram_url TEXT DEFAULT '',
  twitter_url TEXT DEFAULT '',
  github_url TEXT DEFAULT '',
  youtube_url TEXT DEFAULT '',
  hero_title TEXT NOT NULL DEFAULT 'Clean Android APKs, Verified & Ready',
  hero_subtitle TEXT NOT NULL DEFAULT 'Direct package downloads with version history, permission transparency, and SHA-256 verification.',
  hero_banner_url TEXT DEFAULT '',
  hero_cta_label TEXT NOT NULL DEFAULT 'Explore Latest Releases',
  seo_title TEXT NOT NULL DEFAULT 'DroidVault — Verified Android APK Downloader',
  seo_description TEXT NOT NULL DEFAULT 'Browse and download verified Android APK apps and games with detailed permissions, changelogs, and version history.',
  footer_text TEXT NOT NULL DEFAULT 'All APK files are verified for integrity before publishing. DroidVault is an independent Android software repository.',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Supplemental contact support messages table
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  email TEXT NOT NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL CHECK (char_length(trim(message)) >= 5),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'replied', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Updated_at trigger helper
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated ON public.profiles;
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_categories_updated ON public.categories;
CREATE TRIGGER trg_categories_updated BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_apps_updated ON public.apps;
CREATE TRIGGER trg_apps_updated BEFORE UPDATE ON public.apps FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_reviews_updated ON public.reviews;
CREATE TRIGGER trg_reviews_updated BEFORE UPDATE ON public.reviews FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_reports_updated ON public.reports;
CREATE TRIGGER trg_reports_updated BEFORE UPDATE ON public.reports FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_settings_updated ON public.site_settings;
CREATE TRIGGER trg_settings_updated BEFORE UPDATE ON public.site_settings FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ----------------------------------------------------------------------------
-- ATOMIC DOWNLOAD COUNTER RPC (Prevents Duplicate Accidental Counting)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_app_download(
  p_app_id UUID,
  p_fingerprint TEXT DEFAULT 'anonymous',
  p_user_agent TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_app RECORD;
  v_recent_exists BOOLEAN;
BEGIN
  SELECT id, status, version_name, download_count
  INTO v_app
  FROM public.apps
  WHERE id = p_app_id;

  IF NOT FOUND OR v_app.status <> 'published' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Application not found or unpublished');
  END IF;

  -- Prevent duplicate accidental double-clicks within 60 seconds per fingerprint
  SELECT EXISTS (
    SELECT 1
    FROM public.downloads
    WHERE app_id = p_app_id
      AND client_fingerprint = COALESCE(NULLIF(trim(p_fingerprint), ''), 'anonymous')
      AND downloaded_at > NOW() - INTERVAL '60 seconds'
  ) INTO v_recent_exists;

  IF NOT v_recent_exists THEN
    INSERT INTO public.downloads (app_id, user_id, client_fingerprint, version_name, user_agent)
    VALUES (
      p_app_id,
      auth.uid(),
      COALESCE(NULLIF(trim(p_fingerprint), ''), 'anonymous'),
      v_app.version_name,
      LEFT(COALESCE(p_user_agent, ''), 300)
    );

    UPDATE public.apps
    SET download_count = download_count + 1
    WHERE id = p_app_id
    RETURNING download_count INTO v_app.download_count;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'counted', NOT v_recent_exists,
    'download_count', v_app.download_count
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_app_download(UUID, TEXT, TEXT) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.apps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_screenshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.downloads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

-- PROFILES
CREATE POLICY "Users can view own profile or admins view all"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "Users can update own non-role profile fields"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id AND role = (SELECT role FROM public.profiles WHERE id = auth.uid()));

CREATE POLICY "Admins can manage profiles"
  ON public.profiles FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- CATEGORIES
CREATE POLICY "Public can read active categories"
  ON public.categories FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Admins can manage categories"
  ON public.categories FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- APPS
CREATE POLICY "Public can read published apps"
  ON public.apps FOR SELECT
  USING (status = 'published' OR public.is_admin());

CREATE POLICY "Admins can insert apps"
  ON public.apps FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update apps"
  ON public.apps FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete apps"
  ON public.apps FOR DELETE
  USING (public.is_admin());

-- APP SCREENSHOTS
CREATE POLICY "Public can read screenshots of published apps"
  ON public.app_screenshots FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.apps
      WHERE apps.id = app_screenshots.app_id AND apps.status = 'published'
    )
  );

CREATE POLICY "Admins can manage screenshots"
  ON public.app_screenshots FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- DOWNLOADS
CREATE POLICY "Users can read own download history or admins read all"
  ON public.downloads FOR SELECT
  USING (public.is_admin() OR (auth.uid() IS NOT NULL AND auth.uid() = user_id));

CREATE POLICY "Admins can manage downloads"
  ON public.downloads FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- REVIEWS
CREATE POLICY "Public can read approved reviews"
  ON public.reviews FOR SELECT
  USING (is_approved = TRUE OR public.is_admin());

CREATE POLICY "Public can submit reviews for published apps"
  ON public.reviews FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.apps
      WHERE apps.id = reviews.app_id AND apps.status = 'published'
    )
  );

CREATE POLICY "Admins can update or delete reviews"
  ON public.reviews FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete reviews"
  ON public.reviews FOR DELETE
  USING (public.is_admin());

-- REPORTS
CREATE POLICY "Public can submit broken link reports for published apps"
  ON public.reports FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.apps
      WHERE apps.id = reports.app_id AND apps.status = 'published'
    )
  );

CREATE POLICY "Admins can read and manage reports"
  ON public.reports FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- SITE SETTINGS
CREATE POLICY "Public can read site settings"
  ON public.site_settings FOR SELECT
  USING (TRUE);

CREATE POLICY "Admins can update site settings"
  ON public.site_settings FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- CONTACT MESSAGES
CREATE POLICY "Public can submit contact messages"
  ON public.contact_messages FOR INSERT
  WITH CHECK (TRUE);

CREATE POLICY "Admins can read and manage contact messages"
  ON public.contact_messages FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- STORAGE BUCKETS & STORAGE RLS
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('app-icons', 'app-icons', TRUE, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp']),
  ('apk-files', 'apk-files', TRUE, 209715200, ARRAY['application/vnd.android.package-archive', 'application/octet-stream']),
  ('app-screenshots', 'app-screenshots', TRUE, 10485760, ARRAY['image/png', 'image/jpeg', 'image/webp']),
  ('category-icons', 'category-icons', TRUE, 2097152, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "Public read access for APK repository buckets"
  ON storage.objects FOR SELECT
  USING (bucket_id IN ('app-icons', 'apk-files', 'app-screenshots', 'category-icons'));

CREATE POLICY "Admins can upload to repository buckets"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id IN ('app-icons', 'apk-files', 'app-screenshots', 'category-icons')
    AND public.is_admin()
  );

CREATE POLICY "Admins can update repository buckets"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id IN ('app-icons', 'apk-files', 'app-screenshots', 'category-icons')
    AND public.is_admin()
  );

CREATE POLICY "Admins can delete from repository buckets"
  ON storage.objects FOR DELETE
  USING (
    bucket_id IN ('app-icons', 'apk-files', 'app-screenshots', 'category-icons')
    AND public.is_admin()
  );

-- ----------------------------------------------------------------------------
-- INITIAL SEED DATA
-- ----------------------------------------------------------------------------
INSERT INTO public.site_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.categories (name, slug, description, icon_name, sort_order)
VALUES
  ('Games', 'games', 'Action, racing, puzzle, and offline mobile games.', 'Gamepad2', 1),
  ('Utility', 'utility', 'File managers, battery monitors, and daily system helpers.', 'Wrench', 2),
  ('Education', 'education', 'Language learning, offline encyclopedias, and study tools.', 'BookOpen', 3),
  ('Business', 'business', 'Document scanners, team messaging, and workflow suites.', 'Briefcase', 4),
  ('Entertainment', 'entertainment', 'Podcasts, media players, and music creation tools.', 'Film', 5),
  ('Tools', 'tools', 'Network diagnostics, developer utilities, and productivity suites.', 'Settings', 6)
ON CONFLICT (slug) DO NOTHING;

-- Promote your first admin account after registering via Supabase Auth:
-- UPDATE public.profiles SET role = 'admin' WHERE email = 'your-admin@example.com';
