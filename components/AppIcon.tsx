'use client';

import React, { useState } from 'react';
import { Smartphone } from 'lucide-react';
import { sanitizeHttpUrl } from '@/lib/security';

interface AppIconProps {
  src?: string | null;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'w-10 h-10 rounded-xl text-sm',
  md: 'w-14 h-14 rounded-2xl text-base',
  lg: 'w-20 h-20 rounded-[22px] text-xl',
  xl: 'w-24 h-24 rounded-[26px] text-2xl',
};

const FALLBACK_PALETTES = [
  'bg-emerald-700 text-white',
  'bg-slate-800 text-white',
  'bg-teal-700 text-white',
  'bg-zinc-800 text-white',
];

export function AppIcon({ src, name, size = 'md', className = '' }: AppIconProps) {
  const [failed, setFailed] = useState(false);
  const safeSrc = sanitizeHttpUrl(src);
  const sizeClass = SIZE_CLASSES[size];

  const paletteIndex =
    name.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % FALLBACK_PALETTES.length;
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  if (!safeSrc || failed) {
    return (
      <div
        aria-label={`${name} icon`}
        className={`${sizeClass} ${FALLBACK_PALETTES[paletteIndex]} flex items-center justify-center font-semibold tracking-tight shrink-0 select-none border border-black/5 dark:border-white/10 ${className}`}
      >
        {initials || <Smartphone className="w-5 h-5" />}
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} relative overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={safeSrc}
        alt={`${name} icon`}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
}
