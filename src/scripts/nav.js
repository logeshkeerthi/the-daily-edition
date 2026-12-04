/**
 * Minimal navigation interactions (Session 3A):
 * 1. Single-panel Categories dropdown toggle, Escape, and outside-click close.
 * 2. Simple accessible mobile navigation drawer toggle and Escape close.
 */

const initNavigation = () => {
  // 1. Desktop single-panel Categories dropdown
  const catBtn = document.querySelector('[data-categories-toggle]');
  const catMenu = document.getElementById('categories-dropdown');

  const closeCategories = (returnFocus = false) => {
    if (!catBtn || !catMenu || catMenu.hidden) return;
    catMenu.hidden = true;
    catBtn.setAttribute('aria-expanded', 'false');
    if (returnFocus && catBtn instanceof HTMLElement) {
      catBtn.focus();
    }
  };

  if (catBtn && catMenu) {
    catBtn.addEventListener('click', () => {
      const isOpen = catBtn.getAttribute('aria-expanded') === 'true';
      catBtn.setAttribute('aria-expanded', String(!isOpen));
      catMenu.hidden = isOpen;
    });

    document.addEventListener('click', (event) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (!catMenu.hidden && !catMenu.contains(target) && !catBtn.contains(target)) {
        closeCategories(false);
      }
    });

    catMenu.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        closeCategories(true);
      }
    });

    catBtn.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        closeCategories(true);
      }
    });
  }

  // 2. Simple mobile navigation drawer
  const menuBtn = document.querySelector('[data-mobile-menu-toggle]');
  const drawer = document.getElementById('mobile-nav-drawer');
  const closeBtn = document.querySelector('[data-mobile-menu-close]');

  const setDrawerOpen = (open, returnFocus = false) => {
    if (!menuBtn || !drawer) return;
    drawer.hidden = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('drawer-open', open);
    if (open) {
      closeCategories(false);
      const firstFocusable = drawer.querySelector('a, button, summary');
      if (firstFocusable instanceof HTMLElement) {
        firstFocusable.focus();
      }
    } else if (returnFocus && menuBtn instanceof HTMLElement) {
      menuBtn.focus();
    }
  };

  if (menuBtn && drawer) {
    menuBtn.addEventListener('click', () => {
      const isOpen = menuBtn.getAttribute('aria-expanded') === 'true';
      setDrawerOpen(!isOpen, false);
    });

    if (closeBtn) {
      closeBtn.addEventListener('click', () => setDrawerOpen(false, true));
    }

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !drawer.hidden) {
        setDrawerOpen(false, true);
      }
    });

    const desktopMedia = window.matchMedia('(min-width: 1024px)');
    const handleResize = (e) => {
      if (e.matches && !drawer.hidden) {
        setDrawerOpen(false, false);
      }
    };
    desktopMedia.addEventListener('change', handleResize);
  }
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initNavigation);
} else {
  initNavigation();
}
