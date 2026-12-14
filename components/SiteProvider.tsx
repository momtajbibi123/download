'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Category, SiteSettings } from '@/lib/types';
import { DEFAULT_SITE_SETTINGS, PREVIEW_CATEGORIES } from '@/lib/preview-data';
import { fetchCategories, fetchSiteSettings } from '@/lib/repository';

interface SiteContextValue {
  settings: SiteSettings;
  categories: Category[];
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  refreshSiteData: () => Promise<void>;
}

const SiteContext = createContext<SiteContextValue>({
  settings: DEFAULT_SITE_SETTINGS,
  categories: PREVIEW_CATEGORIES,
  theme: 'light',
  toggleTheme: () => {},
  refreshSiteData: async () => {},
});

export function SiteProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [categories, setCategories] = useState<Category[]>(PREVIEW_CATEGORIES);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  const refreshSiteData = useCallback(async () => {
    try {
      const [loadedSettings, loadedCategories] = await Promise.all([
        fetchSiteSettings(),
        fetchCategories(false),
      ]);
      setSettings(loadedSettings);
      if (loadedCategories.length > 0) {
        setCategories(loadedCategories);
      }
    } catch {
      // Fall back cleanly to default settings when database is not yet initialized
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([fetchSiteSettings(), fetchCategories(false)])
      .then(([loadedSettings, loadedCategories]) => {
        if (!active) return;
        setSettings(loadedSettings);
        if (loadedCategories.length > 0) {
          setCategories(loadedCategories);
        }
      })
      .catch(() => {
        // Fall back cleanly to default settings when database is not yet initialized
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      try {
        const stored = window.localStorage.getItem('dv_theme');
        const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
        const initial: 'light' | 'dark' =
          stored === 'dark' || (!stored && prefersDark) ? 'dark' : 'light';
        setTheme(initial);
        document.documentElement.classList.toggle('dark', initial === 'dark');
      } catch {
        // Ignore storage access restrictions
      }
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      document.documentElement.classList.toggle('dark', next === 'dark');
      try {
        window.localStorage.setItem('dv_theme', next);
      } catch {
        // Ignore storage access restrictions
      }
      return next;
    });
  }, []);

  return (
    <SiteContext.Provider
      value={{
        settings,
        categories,
        theme,
        toggleTheme,
        refreshSiteData,
      }}
    >
      {children}
    </SiteContext.Provider>
  );
}

export function useSite() {
  return useContext(SiteContext);
}
