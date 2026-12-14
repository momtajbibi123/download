# DroidVault — Android APK Repository & Admin Console

A modern, responsive Android APK downloader storefront and administrator console built with Next.js, React, Tailwind CSS, and Supabase (PostgreSQL, Auth, Storage, and Row Level Security), ready for GitHub Pages deployment via GitHub Actions.

## 1. Supabase Setup

1. Create a new project in [Supabase](https://supabase.com).
2. Open the **SQL Editor** and execute the entire script in `supabase/schema.sql`. This provisions:
   - Tables: `profiles`, `categories`, `apps`, `app_screenshots`, `downloads`, `reviews`, `reports`, `site_settings`, `contact_messages`
   - Atomic download counter RPC: `record_app_download` (with 60-second duplicate prevention)
   - Automatic rating recalculation trigger on `reviews`
   - Storage buckets: `app-icons`, `apk-files`, `app-screenshots`, `category-icons`
   - Strict Row Level Security policies for public reads vs admin-only writes
3. Create your administrator user in **Authentication → Users**, then promote that account in SQL Editor:
   ```sql
   UPDATE public.profiles
   SET role = 'admin'
   WHERE email = 'your-admin@example.com';
   ```
4. Copy your **Project URL** and **Anon (public) Key** from **Project Settings → API**. Never expose the `service_role` key in frontend environment variables.

## 2. Local Environment Variables

Copy `.env.example` to `.env.local` and set:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-public-anon-key
NEXT_PUBLIC_SITE_URL=https://your-domain.com
```

## 3. GitHub Pages Deployment

1. Push this repository to GitHub (`main` branch).
2. In your GitHub repository, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Go to **Settings → Secrets and variables → Actions**:
   - Add **Repository Secrets**:
     - `NEXT_PUBLIC_SUPABASE_URL`
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - Optional **Repository Variable**:
     - `NEXT_PUBLIC_SITE_URL` (e.g. `https://<username>.github.io/<repo>`)
4. Every push to `main` automatically runs `.github/workflows/deploy-pages.yml` (`GITHUB_PAGES=true`) and deploys the static `out/` bundle to GitHub Pages.
5. In Supabase **Authentication → URL Configuration**, add your GitHub Pages URL (`https://<username>.github.io/<repo>/admin`) to **Redirect URLs** for password reset links.
