/**
 * Shared site configuration (plain ES module).
 * Imported directly by astro.config.mjs (Node), CLI scripts (Node), and Astro pages/components.
 *
 * Replace the temporary brand values below before public launch.
 */

const rawSiteUrl =
  (typeof process !== 'undefined' && process.env && process.env.SITE_URL) || 'https://example.com';
const siteUrl = rawSiteUrl.replace(/\/+$/, '');

export const siteConfig = {
  /** Temporary brand name — replace once final brand identity is chosen */
  brandName: 'The Daily Edition',
  brandTagline: 'Editorial Deals & Buying Guides for India',
  isTemporaryBrand: true,

  /** Single source of truth for canonical URLs, sitemap, and robots.txt */
  siteUrl,

  /** Temporary placeholder email — NOT displayed publicly until launch.contactEmailConfirmed is true */
  contactEmail: 'editorial@example.com',

  /** Locale & currency */
  lang: 'en-IN',
  locale: 'en_IN',
  currency: 'INR',
  currencySymbol: '₹',

  /** Monetization & optional features (disabled by default) */
  adsenseEnabled: false,
  adsenseClientId: '',
  newsletterEnabled: false,

  /** Routes that exist and are therefore linked from navigation and disclosures. */
  features: {
    searchEnabled: true,
    affiliateDisclosurePageEnabled: true,
  },

  /**
   * TEMPORARY PUBLIC DEMONSTRATION CATALOGUE SWITCH (Session 3I).
   *
   * While `enabled` is true, public production builds serve the 36 local demonstration
   * products (32 active + 2 expired; 2 archived excluded) and 3 sample editorial entries
   * alongside a site-wide demonstration disclosure banner — without modifying
   * `sampleData: true` or `status: "draft"` in `src/data/products.json` or `src/content/`.
   *
   * TO DISABLE ONCE GENUINE PUBLISHED CONTENT IS READY (one-line switch):
   *   1. Change the default below from `true` to `false`, OR
   *   2. Set `PUBLIC_DEMO_CATALOGUE=false` in the build/deployment environment.
   *
   * When disabled, only `status: "published"` && `sampleData !== true` && `archived !== true`
   * records appear on public pages, search-index.json, and sitemap.
   */
  publicDemoCatalogue: {
    enabled:
      typeof process !== 'undefined' && process.env && process.env.PUBLIC_DEMO_CATALOGUE !== undefined
        ? process.env.PUBLIC_DEMO_CATALOGUE === 'true'
        : true,
    disclosureText:
      'Demonstration catalogue: Products, prices and offers are illustrative sample content and have not been verified as current retailer offers.',
  },

  /**
   * Pre-launch review gates. While false:
   *  - /contact/ shows a placeholder (no invented email) and is noindex/excluded from the sitemap.
   *  - Legal pages are informational drafts: noindex and excluded from the sitemap.
   * Flip each flag to true only after the operator has supplied/reviewed the real information.
   */
  launch: {
    contactEmailConfirmed: false,
    legalPagesReviewed: false,
  },

  /** Listing & editorial freshness defaults */
  pageSize: 24,
  stalePriceDays: 14,

  /** Standardized disclosures */
  affiliateDisclosureShort:
    'We may earn a commission when you buy through links on this page. It does not affect our picks.',

  /** Primary navigation structure (enabled: false items are hidden) */
  navLinks: [
    { label: 'Deals', href: '/deals/', enabled: true },
    { label: 'Guides', href: '/guides/', enabled: true },
    { label: 'Compare', href: '/compare/', enabled: true },
    { label: 'Stores', href: '/store/', enabled: true },
  ],

  /** Navigation categories for the header dropdown & footer (aligned with src/data/categories.json). */
  navCategories: [
    { slug: 'electronics', label: 'Electronics', href: '/category/electronics/' },
    { slug: 'home-kitchen', label: 'Home & Kitchen', href: '/category/home-kitchen/' },
    { slug: 'fashion', label: 'Fashion', href: '/category/fashion/' },
    { slug: 'beauty', label: 'Beauty', href: '/category/beauty/' },
    { slug: 'appliances', label: 'Appliances', href: '/category/appliances/' },
    { slug: 'gaming', label: 'Gaming', href: '/category/gaming/' },
    { slug: 'accessories', label: 'Accessories', href: '/category/accessories/' },
  ],

  /** Default store links for the editorial footer */
  footerStores: [
    { slug: 'amazon', label: 'Amazon', href: '/store/amazon/' },
    { slug: 'flipkart', label: 'Flipkart', href: '/store/flipkart/' },
    { slug: 'croma', label: 'Croma', href: '/store/croma/' },
    { slug: 'myntra', label: 'Myntra', href: '/store/myntra/' },
  ],

  /** Editorial & discovery footer links */
  footerEditorial: [
    { label: 'All deals', href: '/deals/', enabled: true },
    { label: 'Deals under ₹500', href: '/budget/under-500/', enabled: true },
    { label: 'Deals under ₹1,000', href: '/budget/under-1000/', enabled: true },
    { label: 'Deals under ₹2,500', href: '/budget/under-2500/', enabled: true },
    { label: 'Deals under ₹5,000', href: '/budget/under-5000/', enabled: true },
    { label: 'Buying guides', href: '/guides/', enabled: true },
    { label: 'Product comparisons', href: '/compare/', enabled: true },
    { label: 'Search catalogue', href: '/search/', enabled: true },
  ],

  /** Legal & company links */
  footerLegal: [
    { label: 'About & How We Work', href: '/about/', enabled: true },
    { label: 'Contact', href: '/contact/', enabled: true },
    { label: 'Affiliate Disclosure', href: '/affiliate-disclosure/', enabled: true },
    { label: 'Privacy Policy', href: '/privacy-policy/', enabled: true },
    { label: 'Terms & Conditions', href: '/terms/', enabled: true },
    { label: 'Disclaimer', href: '/disclaimer/', enabled: true },
  ],
};
