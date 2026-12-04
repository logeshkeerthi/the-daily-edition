import { siteConfig } from '../config/site.mjs';
import {
  createCatalog,
  getActiveProducts,
  getAllProducts,
  getCategoryDealCounts,
  getExpiredProducts,
  getFeaturedProducts,
  getProductById,
  getProductBySlug,
  getProductsByBudget,
  getProductsByCategory,
  getProductsByPlacement,
  getProductsByStore,
  getRelatedProducts,
  getSponsoredProducts,
  getStoreDealCounts,
  getVisibleProducts,
} from './catalog';
import type { ProductRecord } from './types';

/**
 * Explicit temporary public demonstration catalogue switch (Session 3I).
 * Controlled from a single place (`siteConfig.publicDemoCatalogue.enabled` / `PUBLIC_DEMO_CATALOGUE`).
 *
 * Flip `siteConfig.publicDemoCatalogue.enabled` to `false` (or set `PUBLIC_DEMO_CATALOGUE=false`)
 * as soon as genuine published products are ready.
 */
export function isPublicDemoCatalogueEnabled(): boolean {
  return siteConfig.publicDemoCatalogue?.enabled === true;
}

/**
 * Local development-only preview override (`PREVIEW_SAMPLE_DATA=true` during `astro dev`).
 * Never activates in production builds on its own.
 */
export function isDevSamplePreviewEnabled(): boolean {
  return (
    import.meta.env.DEV === true &&
    typeof process !== 'undefined' &&
    process.env?.PREVIEW_SAMPLE_DATA === 'true'
  );
}

/**
 * True whenever the active build/request is serving the demonstration catalogue
 * (either via the explicit temporary public switch or via local dev preview).
 */
export function isDemoCatalogueActive(): boolean {
  return isPublicDemoCatalogueEnabled() || isDevSamplePreviewEnabled();
}

/**
 * Public catalog view used by all Astro pages and /search-index.json.
 *
 * - When `isDemoCatalogueActive()` is false (normal genuine-content production mode):
 *   delegates strictly to `src/lib/catalog.ts`, returning ONLY `status === 'published'`,
 *   `sampleData !== true`, and `archived !== true` products.
 * - When `isDemoCatalogueActive()` is true (explicit temporary demonstration mode):
 *   serves non-archived demonstration records in memory WITHOUT mutating `products.json`
 *   and keeps `indexable: false` on sample items so demonstration prices are never emitted
 *   as verified live retailer `Offer` schema or indexed as live offers.
 */
export function getPublicCatalogView() {
  if (isDemoCatalogueActive()) {
    const demoRecords: ProductRecord[] = getAllProducts().map((p) => ({
      ...p,
      status: 'published',
      sampleData: false,
      // Demonstration items stay non-indexable so search engines never treat sample prices as live offers
      indexable: p.sampleData ? false : p.indexable,
    }));
    const demoCatalog = createCatalog(demoRecords);
    return {
      isPreviewMode: isDevSamplePreviewEnabled(),
      isDemoCatalogue: true,
      getVisibleProducts: demoCatalog.getVisibleProducts,
      getActiveProducts: demoCatalog.getActiveProducts,
      getExpiredProducts: demoCatalog.getExpiredProducts,
      getFeaturedProducts: demoCatalog.getFeaturedProducts,
      getProductsByPlacement: demoCatalog.getProductsByPlacement,
      getProductsByCategory: demoCatalog.getProductsByCategory,
      getProductsByStore: demoCatalog.getProductsByStore,
      getProductsByBudget: demoCatalog.getProductsByBudget,
      getSponsoredProducts: demoCatalog.getSponsoredProducts,
      getCategoryDealCounts: demoCatalog.getCategoryDealCounts,
      getStoreDealCounts: demoCatalog.getStoreDealCounts,
      getProductBySlug: demoCatalog.getProductBySlug,
      getProductById: demoCatalog.getProductById,
      getRelatedProducts: demoCatalog.getRelatedProducts,
    };
  }

  return {
    isPreviewMode: false,
    isDemoCatalogue: false,
    getVisibleProducts,
    getActiveProducts,
    getExpiredProducts,
    getFeaturedProducts,
    getProductsByPlacement,
    getProductsByCategory,
    getProductsByStore,
    getProductsByBudget,
    getSponsoredProducts,
    getCategoryDealCounts,
    getStoreDealCounts,
    getProductBySlug,
    getProductById,
    getRelatedProducts,
  };
}
