import type { APIRoute } from 'astro';
import { getCategories, getStores } from '../lib/catalog';
import { getPublicCatalogView } from '../lib/catalog-view';
import { getPublishedGuides, getResolvedComparisons } from '../lib/editorial';
import { formatCalendarDate, formatInr } from '../lib/format';

export const prerender = true;

interface SearchIndexItem {
  type: 'deal' | 'guide' | 'comparison' | 'category' | 'store';
  slug: string;
  url: string;
  title: string;
  subtitle: string;
  meta: string;
  keywords: string;
  price?: string;
  originalPrice?: string;
  discountPercent?: number;
  storeName?: string;
  categoryName?: string;
  priceChecked?: string;
}

/**
 * Static search index generated at build time.
 *
 * Security & publication guarantee:
 * - Reads ONLY from getPublicCatalogView(), getCategories(), getStores(),
 *   getPublishedGuides(), and getResolvedComparisons().
 * - In production builds (`astro build`), draft products, `sampleData: true` items,
 *   archived products, expired deals, draft/sample guides, and draft/sample comparisons
 *   are strictly excluded.
 * - Never exposes affiliate URLs or internal admin/publication metadata.
 */
export const GET: APIRoute = async () => {
  const catalog = getPublicCatalogView();
  const activeDeals = catalog.getActiveProducts();
  const categories = getCategories();
  const stores = getStores();
  const categoryCounts = catalog.getCategoryDealCounts();
  const storeCounts = catalog.getStoreDealCounts();
  const guides = await getPublishedGuides();
  const comparisons = await getResolvedComparisons();

  const items: SearchIndexItem[] = [];

  for (const p of activeDeals) {
    items.push({
      type: 'deal',
      slug: p.slug,
      url: `/deals/${p.slug}/`,
      title: p.title,
      subtitle: p.shortNote,
      meta: `${p.categoryName} · ${p.storeName}`,
      keywords: [
        p.title,
        p.shortNote,
        p.categoryName,
        p.subcategoryName ?? '',
        p.storeName,
        p.badge ?? '',
        ...Object.values(p.specs ?? {}),
      ]
        .filter(Boolean)
        .join(' '),
      price: formatInr(p.price),
      originalPrice: p.savings && p.originalPrice ? formatInr(p.originalPrice) : undefined,
      discountPercent: p.savings?.percent,
      storeName: p.storeName,
      categoryName: p.categoryName,
      priceChecked: formatCalendarDate(p.priceCheckedAt),
    });
  }

  for (const g of guides) {
    const cat = categories.find((c) => c.slug === g.data.category);
    items.push({
      type: 'guide',
      slug: g.id,
      url: `/guides/${g.id}/`,
      title: g.data.title,
      subtitle: g.data.deck,
      meta: `Buying guide${cat ? ` · ${cat.name}` : ''}`,
      keywords: [g.data.title, g.data.deck, cat?.name ?? '', g.data.category].filter(Boolean).join(' '),
    });
  }

  for (const c of comparisons) {
    items.push({
      type: 'comparison',
      slug: c.entry.id,
      url: `/compare/${c.entry.id}/`,
      title: c.entry.data.title,
      subtitle: c.entry.data.deck,
      meta: 'Comparison',
      keywords: [
        c.entry.data.title,
        c.entry.data.deck,
        c.entry.data.verdict,
        c.productA.title,
        c.productB.title,
      ]
        .filter(Boolean)
        .join(' '),
    });
  }

  for (const cat of categories) {
    const count = categoryCounts[cat.slug] ?? 0;
    items.push({
      type: 'category',
      slug: cat.slug,
      url: `/category/${cat.slug}/`,
      title: cat.name,
      subtitle: cat.description,
      meta: `Category · ${count} active ${count === 1 ? 'deal' : 'deals'}`,
      keywords: [
        cat.name,
        cat.description,
        ...(cat.subcategories ?? []).map((s) => s.name),
      ]
        .filter(Boolean)
        .join(' '),
    });
  }

  for (const store of stores) {
    const count = storeCounts[store.slug] ?? 0;
    items.push({
      type: 'store',
      slug: store.slug,
      url: `/store/${store.slug}/`,
      title: store.name,
      subtitle: store.description,
      meta: `Store · ${count} active ${count === 1 ? 'deal' : 'deals'}`,
      keywords: [store.name, store.description, store.slug].filter(Boolean).join(' '),
    });
  }

  const payload = {
    counts: {
      total: items.length,
      deal: activeDeals.length,
      guide: guides.length,
      comparison: comparisons.length,
      category: categories.length,
      store: stores.length,
    },
    items,
  };

  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
};
