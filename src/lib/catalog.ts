import rawProducts from '../data/products.json';
import rawCategories from '../data/categories.json';
import rawStores from '../data/stores.json';
import rawBudgets from '../data/budgets.json';

import { calculateSavings, isPriceStale } from './format';
import { listAvailableProductImages } from './images';
import {
  EDITORIAL_ONLY_PLACEMENTS,
  meetsIndexableMinimumChecks,
  validateCatalogData,
} from './validation';
import type {
  BudgetBracket,
  Category,
  EnrichedProduct,
  PlacementSlug,
  ProductRecord,
  ProductSortOption,
  Store,
  ValidationResult,
} from './types';

const categories: Category[] = rawCategories as Category[];
const stores: Store[] = rawStores as Store[];
const budgets: BudgetBracket[] = rawBudgets as BudgetBracket[];

const categoryBySlug = new Map(categories.map((c) => [c.slug, c]));
const storeBySlug = new Map(stores.map((s) => [s.slug, s]));

export function enrichProduct(record: ProductRecord): EnrichedProduct {
  const status = record.status === 'published' ? 'published' : 'draft';
  const placements: PlacementSlug[] = Array.isArray(record.placements)
    ? [...record.placements]
    : [];
  const archived = record.archived === true;
  const sponsored = record.sponsored === true;
  const sponsorName = typeof record.sponsorName === 'string' ? record.sponsorName.trim() : '';
  const indexable = record.indexable === true;
  const sampleData = record.sampleData === true;
  const expiredAt = record.expiredAt ?? null;

  return {
    ...record,
    status,
    placements,
    archived,
    sponsored,
    sponsorName,
    indexable,
    sampleData,
    expiredAt,
    savings: calculateSavings(record.price, record.originalPrice),
    isStale: isPriceStale(record.priceCheckedAt),
    storeName: storeBySlug.get(record.store)?.name ?? record.store,
    categoryName: categoryBySlug.get(record.category)?.name ?? record.category,
    url: `/deals/${record.slug}/`,
  };
}

/**
 * Public visibility gate: ONLY explicitly published, non-sample, non-archived products
 * may appear on public routes, listings, search indexes, or recommendations.
 */
export function isPublicProduct(product: ProductRecord | EnrichedProduct): boolean {
  return (
    product.status === 'published' &&
    product.sampleData !== true &&
    product.archived !== true
  );
}

/* Sorting */
export function sortProducts(
  products: EnrichedProduct[],
  sortBy: ProductSortOption = 'newest'
): EnrichedProduct[] {
  const copy = [...products];
  switch (sortBy) {
    case 'price-asc':
      return copy.sort((a, b) => a.price - b.price);
    case 'price-desc':
      return copy.sort((a, b) => b.price - a.price);
    case 'discount-desc':
      return copy.sort((a, b) => (b.savings?.percent ?? -1) - (a.savings?.percent ?? -1));
    case 'checked-desc':
      return copy.sort((a, b) => b.priceCheckedAt.localeCompare(a.priceCheckedAt));
    case 'newest':
    default:
      return copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
}

/* Indexability (Three-Tier Rule + Publishing & Sample Protection) */
export function isProductIndexable(product: ProductRecord | EnrichedProduct): boolean {
  if (product.status !== 'published') return false;
  if (product.sampleData === true) return false;
  if (product.archived === true) return false;
  if (product.indexable !== true) return false;
  return meetsIndexableMinimumChecks(product).length === 0;
}

/**
 * Pure catalog query factory — operates on any ProductRecord list.
 * Default module exports bind this directly to src/data/products.json.
 */
export function createCatalog(records: ProductRecord[]) {
  const allEnriched: EnrichedProduct[] = records.map(enrichProduct);

  /** All raw records (admin / internal inspection only). */
  const getAllProducts = (): EnrichedProduct[] => [...allEnriched];

  /** Unpublished draft records (admin / internal inspection only). */
  const getDraftProducts = (): EnrichedProduct[] =>
    allEnriched.filter((p) => p.status === 'draft' && !p.archived);

  /** Demonstration records (local development preview only; excluded from public APIs). */
  const getSampleProducts = (): EnrichedProduct[] =>
    allEnriched.filter((p) => p.sampleData);

  /** Publicly visible published non-sample products (active + expired) for /deals/[slug]/. */
  const getVisibleProducts = (): EnrichedProduct[] =>
    allEnriched.filter((p) => isPublicProduct(p));

  /** Active public deals only (published, non-sample, non-expired, non-archived). */
  const getActiveProducts = (): EnrichedProduct[] =>
    allEnriched.filter((p) => isPublicProduct(p) && !p.expired);

  /** Published non-sample expired deals (kept accessible at /deals/[slug]/ with alternatives). */
  const getExpiredProducts = (): EnrichedProduct[] =>
    allEnriched.filter((p) => isPublicProduct(p) && p.expired);

  /** Archived records (internal / admin only). */
  const getArchivedProducts = (): EnrichedProduct[] =>
    allEnriched.filter((p) => p.archived);

  const getProductBySlug = (
    slug: string,
    options: { includeUnpublished?: boolean } = {}
  ): EnrichedProduct | undefined => {
    const pool = options.includeUnpublished ? allEnriched : getVisibleProducts();
    return pool.find((p) => p.slug === slug);
  };

  const getProductById = (
    id: string,
    options: { includeUnpublished?: boolean } = {}
  ): EnrichedProduct | undefined => {
    const pool = options.includeUnpublished ? allEnriched : getVisibleProducts();
    return pool.find((p) => p.id === id);
  };

  const getProductsByCategory = (
    categorySlug: string,
    options: { subcategory?: string; includeExpired?: boolean } = {}
  ): EnrichedProduct[] => {
    const pool = options.includeExpired ? getVisibleProducts() : getActiveProducts();
    return pool.filter((p) => {
      if (p.category !== categorySlug) return false;
      if (options.subcategory && p.subcategory !== options.subcategory) return false;
      return true;
    });
  };

  const getProductsByStore = (
    storeSlug: string,
    options: { includeExpired?: boolean } = {}
  ): EnrichedProduct[] => {
    const pool = options.includeExpired ? getVisibleProducts() : getActiveProducts();
    return pool.filter((p) => p.store === storeSlug);
  };

  const getProductsByBudget = (maxPrice: number): EnrichedProduct[] =>
    getActiveProducts().filter((p) => p.price <= maxPrice);

  /** Active, published, non-sample, non-sponsored featured editorial picks. */
  const getFeaturedProducts = (limit?: number): EnrichedProduct[] => {
    const list = getActiveProducts().filter((p) => p.featured && !p.sponsored);
    const sorted = sortProducts(list, 'checked-desc');
    return typeof limit === 'number' ? sorted.slice(0, limit) : sorted;
  };

  /** Active, published, non-sample products assigned to a specific merchandising placement. */
  const getProductsByPlacement = (
    placement: PlacementSlug,
    limit?: number
  ): EnrichedProduct[] => {
    const isEditorialOnly = EDITORIAL_ONLY_PLACEMENTS.has(placement);
    const list = getActiveProducts().filter((p) => {
      if (!p.placements.includes(placement)) return false;
      if (isEditorialOnly && p.sponsored) return false;
      return true;
    });
    const sorted = [...list].sort((a, b) => {
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      const checkedDiff = b.priceCheckedAt.localeCompare(a.priceCheckedAt);
      if (checkedDiff !== 0) return checkedDiff;
      const updatedDiff = b.updatedAt.localeCompare(a.updatedAt);
      if (updatedDiff !== 0) return updatedDiff;
      return a.id.localeCompare(b.id);
    });
    return typeof limit === 'number' ? sorted.slice(0, limit) : sorted;
  };

  /** Active, published, non-sample sponsored placements. */
  const getSponsoredProducts = (): EnrichedProduct[] =>
    getActiveProducts().filter((p) => p.sponsored);

  /** Active, published, non-sample related alternatives in the same category. */
  const getRelatedProducts = (target: EnrichedProduct, limit = 4): EnrichedProduct[] => {
    const candidates = getActiveProducts().filter(
      (p) => p.id !== target.id && p.category === target.category && !p.sponsored
    );

    candidates.sort((a, b) => {
      const aSameSub = target.subcategory && a.subcategory === target.subcategory ? 1 : 0;
      const bSameSub = target.subcategory && b.subcategory === target.subcategory ? 1 : 0;
      if (aSameSub !== bSameSub) return bSameSub - aSameSub;

      const aDiff = Math.abs(a.price - target.price);
      const bDiff = Math.abs(b.price - target.price);
      return aDiff - bDiff;
    });

    return candidates.slice(0, limit);
  };

  const getCategoryDealCounts = (): Record<string, number> => {
    const counts: Record<string, number> = {};
    for (const cat of categories) counts[cat.slug] = 0;
    for (const p of getActiveProducts()) {
      counts[p.category] = (counts[p.category] ?? 0) + 1;
    }
    return counts;
  };

  const getStoreDealCounts = (): Record<string, number> => {
    const counts: Record<string, number> = {};
    for (const s of stores) counts[s.slug] = 0;
    for (const p of getActiveProducts()) {
      counts[p.store] = (counts[p.store] ?? 0) + 1;
    }
    return counts;
  };

  return {
    getAllProducts,
    getDraftProducts,
    getSampleProducts,
    getVisibleProducts,
    getActiveProducts,
    getExpiredProducts,
    getArchivedProducts,
    getProductBySlug,
    getProductById,
    getProductsByCategory,
    getProductsByStore,
    getProductsByBudget,
    getFeaturedProducts,
    getProductsByPlacement,
    getSponsoredProducts,
    getRelatedProducts,
    getCategoryDealCounts,
    getStoreDealCounts,
  };
}

const defaultCatalog = createCatalog(rawProducts as ProductRecord[]);

/* Taxonomy Getters */
export function getCategories(): Category[] {
  return categories;
}

export function getCategoryBySlug(slug: string): Category | undefined {
  return categoryBySlug.get(slug);
}

export function getStores(): Store[] {
  return stores;
}

export function getStoreBySlug(slug: string): Store | undefined {
  return storeBySlug.get(slug);
}

export function getBudgets(): BudgetBracket[] {
  return budgets;
}

/* Bound Default Catalog Exports */
export const {
  getAllProducts,
  getDraftProducts,
  getSampleProducts,
  getVisibleProducts,
  getActiveProducts,
  getExpiredProducts,
  getArchivedProducts,
  getProductBySlug,
  getProductById,
  getProductsByCategory,
  getProductsByStore,
  getProductsByBudget,
  getFeaturedProducts,
  getProductsByPlacement,
  getSponsoredProducts,
  getRelatedProducts,
  getCategoryDealCounts,
  getStoreDealCounts,
} = defaultCatalog;

/* Full Local Catalog Validation Helper */
export function validateLocalCatalog(options?: {
  guideSlugs?: string[];
  comparisonSlugs?: string[];
}): ValidationResult {
  return validateCatalogData(rawProducts, {
    categories,
    stores,
    availableImages: listAvailableProductImages(),
    guideSlugs: options?.guideSlugs,
    comparisonSlugs: options?.comparisonSlugs,
  });
}
