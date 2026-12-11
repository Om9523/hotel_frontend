'use client';

import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

export function ThemeToggle({
  compact = false,
  onDarkHeader = false,
}: {
  compact?: boolean;
  onDarkHeader?: boolean;
}) {
  const { theme, toggleTheme } = useTheme();
  const isNight = theme === 'night';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isNight ? 'Switch to Royal Light Mode' : 'Switch to Night Slate Mode'}
      aria-label="Toggle color theme"
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition duration-200 ${
        onDarkHeader
          ? 'border-white/20 bg-white/10 text-slate-100 hover:bg-white/15'
          : 'border-borderWarm bg-surface text-inkMuted hover:bg-mutedSurface hover:text-ink'
      }`}
    >
      {isNight ? (
        <Sun className="h-4 w-4 text-amber-400" />
      ) : (
        <Moon
          className={`h-4 w-4 ${onDarkHeader ? 'text-white' : 'text-navy'}`}
        />
      )}
      {!compact && (
        <span className="hidden sm:inline">
          {isNight ? 'Light' : 'Night'}
        </span>
      )}
    </button>
  );
}
