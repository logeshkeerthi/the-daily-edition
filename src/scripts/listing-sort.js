/**
 * Lightweight static-page product sort controller for ListingControls.
 * Reorders currently rendered cards by data-* attributes and restores exact initial order on reset.
 */

const initListingSort = () => {
  const containers = document.querySelectorAll('[data-listing-controls]');

  for (const controls of containers) {
    const gridId = controls.getAttribute('data-grid-target');
    const grid = gridId ? document.getElementById(gridId) : null;
    if (!grid) continue;

    const initialOrder = Array.from(grid.children);
    const selects = controls.querySelectorAll('[data-sort-select]');
    const resetButtons = controls.querySelectorAll('[data-sort-reset]');

    const applySort = (mode) => {
      for (const sel of selects) {
        if (sel instanceof HTMLSelectElement && sel.value !== mode) {
          sel.value = mode;
        }
      }

      const items = [...initialOrder];
      if (mode !== 'default') {
        items.sort((a, b) => {
          const aPrice = Number(a.getAttribute('data-price') || 0);
          const bPrice = Number(b.getAttribute('data-price') || 0);
          const aDisc = Number(a.getAttribute('data-discount') || 0);
          const bDisc = Number(b.getAttribute('data-discount') || 0);
          const aChecked = a.getAttribute('data-checked') || '';
          const bChecked = b.getAttribute('data-checked') || '';
          const aUpdated = a.getAttribute('data-updated') || '';
          const bUpdated = b.getAttribute('data-updated') || '';

          switch (mode) {
            case 'price-asc':
              return aPrice - bPrice;
            case 'price-desc':
              return bPrice - aPrice;
            case 'discount-desc':
              return bDisc - aDisc;
            case 'checked-desc':
              return bChecked.localeCompare(aChecked);
            case 'newest':
              return bUpdated.localeCompare(aUpdated);
            default:
              return 0;
          }
        });
      }

      const frag = document.createDocumentFragment();
      for (const el of items) frag.appendChild(el);
      grid.appendChild(frag);

      for (const btn of resetButtons) {
        if (btn instanceof HTMLButtonElement) {
          btn.hidden = mode === 'default';
        }
      }
    };

    for (const sel of selects) {
      sel.addEventListener('change', (e) => {
        if (e.target instanceof HTMLSelectElement) {
          applySort(e.target.value);
        }
      });
    }

    for (const btn of resetButtons) {
      btn.addEventListener('click', () => applySort('default'));
    }
  }
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initListingSort);
} else {
  initListingSort();
}
