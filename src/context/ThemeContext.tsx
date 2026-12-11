'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

type ThemeMode = 'day' | 'night';

interface ThemeContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>('day');

  useEffect(() => {
    const saved = localStorage.getItem('raj_residency_theme') as ThemeMode | null;
    if (saved === 'night' || saved === 'day') {
      setTheme(saved);
      document.documentElement.classList.toggle('theme-night', saved === 'night');
    }
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'day' ? 'night' : 'day';
      localStorage.setItem('raj_residency_theme', next);
      document.documentElement.classList.toggle('theme-night', next === 'night');
      return next;
    });
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
