/**
 * Mobile-only sticky product CTA. Shows the bar once the primary CTA has scrolled above the
 * viewport, hides it again when the CTA is visible. IntersectionObserver only (no scroll listeners).
 */
const initStickyBar = () => {
  const bar = document.querySelector('[data-sticky-bar]');
  const target = document.querySelector('[data-primary-cta]');
  if (!bar || !target || !('IntersectionObserver' in window)) return;

  const observer = new IntersectionObserver(([entry]) => {
    const scrolledPast = !entry.isIntersecting && entry.boundingClientRect.top < 0;
    bar.hidden = !scrolledPast;
  });
  observer.observe(target);
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initStickyBar);
} else {
  initStickyBar();
}
