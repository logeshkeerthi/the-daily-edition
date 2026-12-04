/**
 * Light / dark theme toggle with localStorage persistence and system preference fallback.
 * Initial theme attribute is applied synchronously in BaseLayout <head> to prevent FOUC.
 */

const STORAGE_KEY = 'tde-theme';

const getEffectiveTheme = () => {
  const attr = document.documentElement.getAttribute('data-theme');
  return attr === 'dark' ? 'dark' : 'light';
};

const applyTheme = (theme, persist = false) => {
  const normalized = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', normalized);

  if (persist) {
    try {
      localStorage.setItem(STORAGE_KEY, normalized);
    } catch {
      // Ignore storage errors in restricted browsing contexts
    }
  }

  const buttons = document.querySelectorAll('[data-theme-toggle]');
  for (const btn of buttons) {
    const isDark = normalized === 'dark';
    btn.setAttribute('aria-pressed', String(isDark));
    btn.setAttribute(
      'aria-label',
      isDark ? 'Switch to light theme' : 'Switch to dark theme'
    );
    btn.setAttribute('title', isDark ? 'Switch to light theme' : 'Switch to dark theme');
  }
};

const initTheme = () => {
  applyTheme(getEffectiveTheme(), false);

  const buttons = document.querySelectorAll('[data-theme-toggle]');
  for (const btn of buttons) {
    btn.addEventListener('click', () => {
      const next = getEffectiveTheme() === 'dark' ? 'light' : 'dark';
      applyTheme(next, true);
    });
  }

  if (window.matchMedia) {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', (event) => {
      let stored = null;
      try {
        stored = localStorage.getItem(STORAGE_KEY);
      } catch {
        stored = null;
      }
      if (stored !== 'light' && stored !== 'dark') {
        applyTheme(event.matches ? 'dark' : 'light', false);
      }
    });
  }
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initTheme);
} else {
  initTheme();
}
