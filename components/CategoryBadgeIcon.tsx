'use client';

import React, { useState } from 'react';
import {
  BookOpen,
  Briefcase,
  Film,
  Gamepad2,
  Grid,
  Settings,
  Smartphone,
  Wrench,
} from 'lucide-react';
import { sanitizeHttpUrl } from '@/lib/security';

interface CategoryIconProps {
  iconUrl?: string | null;
  iconName?: string | null;
  className?: string;
}

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Gamepad2,
  Wrench,
  BookOpen,
  Briefcase,
  Film,
  Settings,
  Smartphone,
  Grid,
};

export function CategoryBadgeIcon({
  iconUrl,
  iconName = 'Grid',
  className = 'w-5 h-5',
}: CategoryIconProps) {
  const [failed, setFailed] = useState(false);
  const safeUrl = sanitizeHttpUrl(iconUrl);

  if (safeUrl && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={safeUrl}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${className} rounded object-cover`}
      />
    );
  }

  const IconComponent = ICON_MAP[iconName || 'Grid'] || Grid;
  return <IconComponent className={className} />;
}
