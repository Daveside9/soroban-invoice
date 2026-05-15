import React, { useEffect, useState } from 'react';

type ThemeMode = 'dark' | 'light';

const THEME_STORAGE_KEY = 'soroban-invoice-theme';

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark';

  const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (storedTheme === 'dark' || storedTheme === 'light') {
    return storedTheme;
  }

  return window.matchMedia('(prefers-color-scheme: light)').matches
    ? 'light'
    : 'dark';
}

export const ThemeToggle: React.FC = () => {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const isLight = theme === 'light';

  useEffect(() => {
    document.documentElement.classList.toggle('theme-light', isLight);
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [isLight, theme]);

  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={() => setTheme(isLight ? 'dark' : 'light')}
      aria-label={isLight ? 'Switch to dark theme' : 'Switch to light theme'}
      aria-pressed={isLight}
      title={isLight ? 'Switch to dark theme' : 'Switch to light theme'}
    >
      <span aria-hidden="true">{isLight ? '☀' : '☾'}</span>
    </button>
  );
};
