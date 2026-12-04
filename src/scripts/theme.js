/**
 * Dual-theme controller: Dark Mode default + optional Light Mode toggle.
 *
 * Behaviour:
 *  - Dark mode is always the default for first-time visitors (never overridden by OS light mode).
 *  - User selection is persisted in localStorage under `tde-theme` and restored synchronously
 *    in BaseLayout <head> before first paint to prevent theme flash.
 *  - Syncs all `[data-theme-toggle]` buttons (header + mobile navigation drawer).
 */

const STORAGE_KEY = 'tde-theme';

const getEffectiveTheme = () => {
  const attr = document.documentElement.getAttribute('data-theme');
  return attr === 'light' ? 'light' : 'dark';
};

const applyTheme = (theme, persist = false) => {
  const normalized = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', normalized);

  if (persist) {
    try {
      localStorage.setItem(STORAGE_KEY, normalized);
    } catch {
      // Ignore storage errors in restricted browsing contexts
    }
  }

  const isDark = normalized === 'dark';
  const actionLabel = isDark ? 'Switch to light theme' : 'Switch to dark theme';
  const buttons = document.querySelectorAll('[data-theme-toggle]');
  for (const btn of buttons) {
    btn.setAttribute('aria-pressed', String(!isDark));
    btn.setAttribute('aria-label', actionLabel);
    btn.setAttribute('title', actionLabel);

    const statusText = btn.querySelector('[data-theme-label]');
    if (statusText) {
      statusText.textContent = isDark ? 'Dark mode · Switch to Light' : 'Light mode · Switch to Dark';
    }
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
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initTheme);
} else {
  initTheme();
}
