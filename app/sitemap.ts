import type { MetadataRoute } from 'next';
import { PREVIEW_APPS } from '@/lib/preview-data';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.APP_URL ||
    'https://droidvault.org'
  ).replace(/\/$/, '');

  const staticRoutes = [
    '',
    '/apps',
    '/categories',
    '/history',
    '/contact',
    '/privacy',
    '/terms',
    '/disclaimer',
  ];

  const entries: MetadataRoute.Sitemap = staticRoutes.map((route) => ({
    url: `${baseUrl}${route || '/'}`,
    lastModified: new Date('2026-12-14T00:00:00Z'),
    changeFrequency: route === '' || route === '/apps' ? 'daily' : 'monthly',
    priority: route === '' ? 1 : 0.8,
  }));

  for (const app of PREVIEW_APPS) {
    entries.push({
      url: `${baseUrl}/app?slug=${encodeURIComponent(app.slug)}`,
      lastModified: new Date(app.updated_at),
      changeFrequency: 'weekly',
      priority: 0.7,
    });
  }

  return entries;
}
