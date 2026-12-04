/**
 * Lightweight client-side static search for /search/.
 * Fetches /search-index.json on demand, matches case-insensitive multi-token queries,
 * supports type filters and URL ?q=&type= sync, and builds all DOM nodes via textContent.
 */

const TYPE_LABELS = {
  deal: 'Deal',
  guide: 'Buying guide',
  comparison: 'Comparison',
  category: 'Category',
  store: 'Store',
};

const VALID_TYPES = new Set(['all', 'deal', 'guide', 'comparison', 'category', 'store']);

function normalize(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/₹/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreItem(item, tokens, rawQuery) {
  const title = normalize(item.title);
  const subtitle = normalize(item.subtitle);
  const keywords = normalize(item.keywords);
  const haystack = `${title} ${subtitle} ${keywords}`;

  for (const tok of tokens) {
    if (!haystack.includes(tok)) return 0;
  }

  let score = 1;
  if (title === rawQuery) score += 20;
  else if (title.startsWith(rawQuery)) score += 12;
  else if (title.includes(rawQuery)) score += 8;

  for (const tok of tokens) {
    if (title.includes(tok)) score += 4;
    else if (subtitle.includes(tok)) score += 2;
  }

  // Prefer deals & guides slightly when scores tie
  if (item.type === 'deal') score += 1.5;
  else if (item.type === 'guide' || item.type === 'comparison') score += 1;

  return score;
}

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = text;
  return el;
}

function renderResultCard(item) {
  const li = createEl('li', 'search-result');
  const link = createEl('a', 'search-result__card surface-card');
  link.href = item.url;

  const top = createEl('div', 'search-result__top');
  const badge = createEl('span', `search-result__type search-result__type--${item.type}`, TYPE_LABELS[item.type] || item.type);
  top.appendChild(badge);

  if (item.meta) {
    top.appendChild(createEl('span', 'search-result__meta', item.meta));
  }
  link.appendChild(top);

  link.appendChild(createEl('h2', 'search-result__title', item.title));

  if (item.subtitle) {
    link.appendChild(createEl('p', 'search-result__subtitle', item.subtitle));
  }

  if (item.type === 'deal' && item.price) {
    const priceRow = createEl('div', 'search-result__price-row');
    priceRow.appendChild(createEl('span', 'search-result__price price-numerals', item.price));

    if (item.originalPrice) {
      priceRow.appendChild(createEl('span', 'search-result__mrp price-numerals', item.originalPrice));
    }
    if (typeof item.discountPercent === 'number' && item.discountPercent > 0) {
      priceRow.appendChild(createEl('span', 'badge badge--discount', `${item.discountPercent}% off`));
    }
    if (item.priceChecked) {
      priceRow.appendChild(createEl('span', 'search-result__checked', `Checked ${item.priceChecked}`));
    }
    link.appendChild(priceRow);
  }

  li.appendChild(link);
  return li;
}

function initSearch() {
  const root = document.querySelector('[data-search-root]');
  if (!root) return;

  const form = root.querySelector('[data-search-form]');
  const input = root.querySelector('[data-search-input]');
  const clearBtn = root.querySelector('[data-search-clear]');
  const statusEl = root.querySelector('[data-search-status]');
  const listEl = root.querySelector('[data-search-results]');
  const initialEl = root.querySelector('[data-search-initial]');
  const emptyEl = root.querySelector('[data-search-empty]');
  const emptyTermEl = root.querySelector('[data-search-empty-term]');
  const errorEl = root.querySelector('[data-search-error]');
  const typeButtons = Array.from(root.querySelectorAll('[data-search-type]'));

  if (!input || !statusEl || !listEl) return;

  let indexData = null;
  let loadPromise = null;
  let activeType = 'all';

  function loadIndex() {
    if (indexData) return Promise.resolve(indexData);
    if (!loadPromise) {
      loadPromise = fetch('/search-index.json', { headers: { Accept: 'application/json' } })
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then((data) => {
          indexData = Array.isArray(data?.items) ? data : { counts: {}, items: [] };
          return indexData;
        });
    }
    return loadPromise;
  }

  function syncUrl(query, type) {
    const url = new URL(window.location.href);
    if (query) url.searchParams.set('q', query);
    else url.searchParams.delete('q');

    if (type && type !== 'all') url.searchParams.set('type', type);
    else url.searchParams.delete('type');

    window.history.replaceState(null, '', url.pathname + url.search);
  }

  function updateTypeButtons() {
    for (const btn of typeButtons) {
      const isSelected = btn.getAttribute('data-search-type') === activeType;
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      btn.classList.toggle('is-active', isSelected);
    }
  }

  function clearResults() {
    while (listEl.firstChild) listEl.removeChild(listEl.firstChild);
  }

  async function runSearch({ updateUrl = true } = {}) {
    const raw = input.value.trim();
    const norm = normalize(raw);

    if (clearBtn) clearBtn.hidden = raw.length === 0;
    if (errorEl) errorEl.hidden = true;

    if (updateUrl) syncUrl(raw, activeType);

    if (!norm && activeType === 'all') {
      clearResults();
      statusEl.textContent = '';
      if (emptyEl) emptyEl.hidden = true;
      if (initialEl) initialEl.hidden = false;
      return;
    }

    if (initialEl) initialEl.hidden = true;
    statusEl.textContent = 'Searching catalogue…';

    let data;
    try {
      data = await loadIndex();
    } catch {
      clearResults();
      statusEl.textContent = 'Unable to load search index.';
      if (emptyEl) emptyEl.hidden = true;
      if (errorEl) errorEl.hidden = false;
      return;
    }

    const tokens = norm ? norm.split(' ').filter(Boolean) : [];
    const pool = activeType === 'all'
      ? data.items
      : data.items.filter((item) => item.type === activeType);

    let matches;
    if (tokens.length === 0) {
      matches = pool;
    } else {
      matches = pool
        .map((item) => ({ item, score: scoreItem(item, tokens, norm) }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((x) => x.item);
    }

    clearResults();

    if (matches.length === 0) {
      const scopeLabel = activeType === 'all' ? '' : ` in ${TYPE_LABELS[activeType] || activeType}s`;
      statusEl.textContent = raw
        ? `0 results for “${raw}”${scopeLabel}.`
        : `No published ${activeType === 'all' ? 'items' : `${activeType}s`} currently available.`;
      if (emptyTermEl) emptyTermEl.textContent = raw || (TYPE_LABELS[activeType] || activeType);
      if (emptyEl) emptyEl.hidden = false;
      return;
    }

    if (emptyEl) emptyEl.hidden = true;

    const fragment = document.createDocumentFragment();
    for (const item of matches) {
      fragment.appendChild(renderResultCard(item));
    }
    listEl.appendChild(fragment);

    const countText = `${matches.length} ${matches.length === 1 ? 'result' : 'results'}`;
    if (raw) {
      statusEl.textContent = `${countText} for “${raw}”${activeType === 'all' ? '' : ` (${TYPE_LABELS[activeType]})`}.`;
    } else {
      statusEl.textContent = `Showing ${countText} in ${TYPE_LABELS[activeType] || activeType}s.`;
    }
  }

  // Hydrate initial state from URL parameters
  const params = new URLSearchParams(window.location.search);
  const initialQuery = params.get('q') || '';
  const initialType = params.get('type') || 'all';
  if (VALID_TYPES.has(initialType)) activeType = initialType;
  input.value = initialQuery;
  updateTypeButtons();

  // Warm the index when input is focused
  input.addEventListener('focus', () => {
    loadIndex().catch(() => {});
  }, { once: true });

  let debounceTimer = null;
  input.addEventListener('input', () => {
    if (clearBtn) clearBtn.hidden = input.value.trim().length === 0;
    window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => runSearch(), 120);
  });

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      window.clearTimeout(debounceTimer);
      runSearch();
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      input.value = '';
      input.focus();
      runSearch();
    });
  }

  for (const btn of typeButtons) {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-search-type') || 'all';
      if (!VALID_TYPES.has(next)) return;
      activeType = next;
      updateTypeButtons();
      runSearch();
    });
  }

  if (initialQuery || activeType !== 'all') {
    runSearch({ updateUrl: false });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initSearch, { once: true });
} else {
  initSearch();
}
