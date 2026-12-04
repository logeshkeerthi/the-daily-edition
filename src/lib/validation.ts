import { siteConfig } from '../config/site.mjs';
import {
  calculateSavings,
  countWords,
  getDaysSinceDate,
  isValidIsoDate,
} from './format.ts';
import type {
  Category,
  PlacementSlug,
  ProductRecord,
  Store,
  ValidationIssue,
  ValidationResult,
} from './types.ts';

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ALLOWED_IMAGE_EXT_RE = /\.(jpg|jpeg|png|webp|avif)$/i;
const ALLOWED_BADGES = new Set(['editors-pick', 'price-drop', null]);
const ALLOWED_STATUSES = new Set(['draft', 'published']);

export const APPROVED_PLACEMENTS: readonly PlacementSlug[] = [
  'daily-deals',
  'homepage-featured',
  'editors-selection',
] as const;

const APPROVED_PLACEMENT_SET = new Set<string>(APPROVED_PLACEMENTS);
export const EDITORIAL_ONLY_PLACEMENTS = new Set<PlacementSlug>([
  'homepage-featured',
  'editors-selection',
]);
const FORBIDDEN_FAKE_FIELDS = [
  'rating',
  'ratings',
  'reviewCount',
  'reviews',
  'inStock',
  'stock',
  'stockCount',
  'availability',
  'countdownEnd',
  'expiresAt',
];

export interface ValidateOptions {
  categories: Category[];
  stores: Store[];
  availableImages?: string[] | Set<string>;
  guideSlugs?: string[] | Set<string>;
  comparisonSlugs?: string[] | Set<string>;
  referenceDate?: Date;
}

/**
 * Objective minimum structural checks required before a human-approved
 * indexable: true product page passes validation.
 * NOTE: Passing these minimums is NOT proof of editorial quality; human approval
 * (indexable: true) is always required.
 */
export function meetsIndexableMinimumChecks(product: Partial<ProductRecord>): string[] {
  const failures: string[] = [];

  if (countWords(product.editorialTake) < 120) {
    failures.push('editorialTake must be at least 120 words');
  }

  const highlights = Array.isArray(product.highlights) ? product.highlights : [];
  if (highlights.length < 3 || highlights.length > 5) {
    failures.push('highlights must contain 3 to 5 items');
  } else if (highlights.some((h) => typeof h !== 'string' || h.trim().length < 20)) {
    failures.push('each highlight must be at least 20 characters');
  }

  const whoBuy = Array.isArray(product.whoShouldBuy) ? product.whoShouldBuy : [];
  const whoNot = Array.isArray(product.whoShouldNotBuy) ? product.whoShouldNotBuy : [];
  if (whoBuy.length < 2) {
    failures.push('whoShouldBuy must contain at least 2 items');
  }
  if (whoNot.length < 1) {
    failures.push('whoShouldNotBuy must contain at least 1 caveat');
  }

  const guidesCount = Array.isArray(product.relatedGuides) ? product.relatedGuides.length : 0;
  const cmpCount = Array.isArray(product.relatedComparisons) ? product.relatedComparisons.length : 0;
  const specsCount =
    product.specs && typeof product.specs === 'object' ? Object.keys(product.specs).length : 0;

  if (guidesCount + cmpCount < 1 && specsCount < 4) {
    failures.push(
      'must include at least 1 relatedGuides/relatedComparisons link OR at least 4 specs rows'
    );
  }

  return failures;
}

function normalizeUrlForDuplicateCheck(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    return `${parsed.hostname.toLowerCase()}${parsed.pathname.replace(/\/+$/, '')}`;
  } catch {
    return null;
  }
}

/**
 * Validate all product records without silently discarding invalid items.
 */
export function validateCatalogData(
  rawProducts: unknown,
  options: ValidateOptions
): ValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const refDate = options.referenceDate ?? new Date();

  const summary = {
    total: 0,
    published: 0,
    drafts: 0,
    sampleData: 0,
    active: 0,
    expired: 0,
    archived: 0,
    sponsored: 0,
    indexable: 0,
    stale: 0,
  };

  if (!Array.isArray(rawProducts)) {
    errors.push({
      level: 'error',
      code: 'ROOT_NOT_ARRAY',
      message: 'products.json must be a JSON array of product records.',
    });
    return { valid: false, errors, warnings, summary };
  }

  const categoryMap = new Map(options.categories.map((c) => [c.slug, c]));
  const storeMap = new Map(options.stores.map((s) => [s.slug, s]));
  const imageSet = options.availableImages ? new Set(options.availableImages) : null;
  const guideSet = options.guideSlugs ? new Set(options.guideSlugs) : null;
  const comparisonSet = options.comparisonSlugs ? new Set(options.comparisonSlugs) : null;

  const seenIds = new Set<string>();
  const seenSlugs = new Set<string>();
  const seenUrls = new Map<string, string>();
  const seenTitleKeys = new Map<string, string>();

  summary.total = rawProducts.length;

  for (let i = 0; i < rawProducts.length; i++) {
    const item = rawProducts[i] as Record<string, unknown>;
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      errors.push({
        level: 'error',
        code: 'INVALID_RECORD',
        message: `Entry at index ${i} is not a valid object.`,
      });
      continue;
    }

    const id = typeof item.id === 'string' ? item.id.trim() : '';
    const slug = typeof item.slug === 'string' ? item.slug.trim() : '';
    const ctx = { productId: id || `index:${i}`, slug: slug || undefined };

    const addErr = (code: string, field: string, message: string) =>
      errors.push({ level: 'error', code, ...ctx, field, message });
    const addWarn = (code: string, field: string, message: string) =>
      warnings.push({ level: 'warning', code, ...ctx, field, message });

    // Forbidden fake/unverified fields
    for (const forbidden of FORBIDDEN_FAKE_FIELDS) {
      if (forbidden in item && item[forbidden] !== undefined) {
        addErr(
          'FORBIDDEN_FIELD',
          forbidden,
          `Field "${forbidden}" is forbidden—never invent ratings, reviews, stock, or countdowns.`
        );
      }
    }

    // ID & Slug
    if (!id) {
      addErr('MISSING_ID', 'id', 'Required field "id" is missing or empty.');
    } else if (seenIds.has(id)) {
      addErr('DUPLICATE_ID', 'id', `Duplicate product id "${id}".`);
    } else {
      seenIds.add(id);
    }

    if (!slug) {
      addErr('MISSING_SLUG', 'slug', 'Required field "slug" is missing or empty.');
    } else if (!SLUG_RE.test(slug)) {
      addErr('INVALID_SLUG', 'slug', `Slug "${slug}" must be lowercase kebab-case.`);
    } else if (slug === 'page') {
      addErr('RESERVED_SLUG', 'slug', 'Slug "page" is reserved for pagination routes.');
    } else if (seenSlugs.has(slug)) {
      addErr('DUPLICATE_SLUG', 'slug', `Duplicate product slug "${slug}".`);
    } else {
      seenSlugs.add(slug);
    }

    // Title
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    if (title.length < 8) {
      addErr('INVALID_TITLE', 'title', 'Title is missing or shorter than 8 characters.');
    } else if (title.length > 130) {
      addWarn('LONG_TITLE', 'title', 'Title exceeds 130 characters and may truncate heavily.');
    }

    // Category & Subcategory
    const categorySlug = typeof item.category === 'string' ? item.category : '';
    const categoryObj = categoryMap.get(categorySlug);
    if (!categoryObj) {
      addErr(
        'INVALID_CATEGORY',
        'category',
        `Category "${categorySlug}" does not exist in categories.json.`
      );
    } else if (item.subcategory !== undefined && item.subcategory !== null && item.subcategory !== '') {
      const subValid = categoryObj.subcategories.some((s) => s.slug === item.subcategory);
      if (!subValid) {
        addErr(
          'INVALID_SUBCATEGORY',
          'subcategory',
          `Subcategory "${String(item.subcategory)}" is not valid under category "${categorySlug}".`
        );
      }
    }

    // Store
    const storeSlug = typeof item.store === 'string' ? item.store : '';
    const storeObj = storeMap.get(storeSlug);
    if (!storeObj) {
      addErr('INVALID_STORE', 'store', `Store "${storeSlug}" does not exist in stores.json.`);
    }

    // Prices & Savings
    const price = item.price;
    const originalPrice = item.originalPrice;
    const priceValid = typeof price === 'number' && Number.isInteger(price) && price > 0;
    if (!priceValid) {
      addErr('INVALID_PRICE', 'price', 'Price must be a positive integer in INR.');
    }

    if (originalPrice !== null) {
      const origValid =
        typeof originalPrice === 'number' && Number.isInteger(originalPrice) && originalPrice > 0;
      if (!origValid) {
        addErr(
          'INVALID_ORIGINAL_PRICE',
          'originalPrice',
          'originalPrice must be a positive integer or null.'
        );
      } else if (priceValid && originalPrice <= (price as number)) {
        addErr(
          'ORIGINAL_PRICE_NOT_HIGHER',
          'originalPrice',
          `originalPrice (${originalPrice}) must be strictly greater than price (${price}), or null.`
        );
      } else if (priceValid) {
        const savings = calculateSavings(price as number, originalPrice);
        if (savings && savings.percent > 85) {
          addWarn(
            'EXTREME_DISCOUNT',
            'originalPrice',
            `Implied discount is ${savings.percent}%—verify MRP is genuine and not inflated.`
          );
        }
      }
    }

    // Image
    const image = typeof item.image === 'string' ? item.image.trim() : '';
    if (!image) {
      addErr('MISSING_IMAGE_FIELD', 'image', 'Required field "image" is missing.');
    } else if (!ALLOWED_IMAGE_EXT_RE.test(image)) {
      addErr(
        'INVALID_IMAGE_EXT',
        'image',
        `Image "${image}" must use .jpg, .jpeg, .png, .webp, or .avif.`
      );
    } else if (imageSet && !imageSet.has(image)) {
      addErr(
        'MISSING_IMAGE_FILE',
        'image',
        `Image file "src/assets/products/${image}" was not found on disk.`
      );
    }

    // Outbound URL
    const link = typeof item.link === 'string' ? item.link.trim() : '';
    if (!link || /\s/.test(link)) {
      addErr('INVALID_LINK', 'link', 'Required field "link" must be a valid URL without spaces.');
    } else {
      try {
        const parsed = new URL(link);
        if (parsed.protocol !== 'https:') {
          addErr('INSECURE_LINK', 'link', 'Outbound retailer link must use https://.');
        }
        if (storeObj) {
          const host = parsed.hostname.toLowerCase();
          const matchesStore = storeObj.domains.some(
            (d) => host === d || host.endsWith(`.${d}`)
          );
          if (!matchesStore) {
            addWarn(
              'STORE_DOMAIN_MISMATCH',
              'link',
              `URL host "${host}" does not match expected domains for store "${storeObj.slug}".`
            );
          }
        }
        const norm = normalizeUrlForDuplicateCheck(link);
        if (norm) {
          if (seenUrls.has(norm)) {
            addWarn(
              'DUPLICATE_LINK',
              'link',
              `Outbound URL matches another record (${seenUrls.get(norm)}).`
            );
          } else {
            seenUrls.set(norm, id || slug);
          }
        }
      } catch {
        addErr('MALFORMED_LINK', 'link', `Link "${link}" is not a valid URL.`);
      }
    }

    // Duplicate title within same store + category
    if (title && storeSlug && categorySlug) {
      const titleKey = `${storeSlug}::${categorySlug}::${title.toLowerCase()}`;
      if (seenTitleKeys.has(titleKey)) {
        addWarn(
          'DUPLICATE_TITLE',
          'title',
          `Title duplicates another record in the same store & category (${seenTitleKeys.get(titleKey)}).`
        );
      } else {
        seenTitleKeys.set(titleKey, id || slug);
      }
    }

    // Short note
    if (typeof item.shortNote !== 'string') {
      addErr('MISSING_SHORT_NOTE', 'shortNote', 'shortNote must be a string (may be empty "").');
    } else if (item.shortNote.length > 110) {
      addWarn('LONG_SHORT_NOTE', 'shortNote', 'shortNote exceeds 110 characters.');
    }

    // Dates: updatedAt & priceCheckedAt strictly separated
    const updatedAt = item.updatedAt as string | undefined;
    const priceCheckedAt = item.priceCheckedAt as string | undefined;

    if (!isValidIsoDate(updatedAt)) {
      addErr('INVALID_UPDATED_AT', 'updatedAt', 'updatedAt must be a valid YYYY-MM-DD date.');
    } else {
      const days = getDaysSinceDate(updatedAt, refDate);
      if (days !== null && days < 0) {
        addErr('FUTURE_UPDATED_AT', 'updatedAt', `updatedAt "${updatedAt}" cannot be in the future.`);
      }
    }

    if (!isValidIsoDate(priceCheckedAt)) {
      addErr(
        'INVALID_PRICE_CHECKED_AT',
        'priceCheckedAt',
        'priceCheckedAt is required and must be a valid YYYY-MM-DD date (never substitute updatedAt).'
      );
    } else {
      const days = getDaysSinceDate(priceCheckedAt, refDate);
      if (days !== null && days < 0) {
        addErr(
          'FUTURE_PRICE_CHECKED_AT',
          'priceCheckedAt',
          `priceCheckedAt "${priceCheckedAt}" cannot be in the future.`
        );
      } else if (days !== null && days > siteConfig.stalePriceDays && !item.expired && !item.archived) {
        summary.stale++;
        addWarn(
          'STALE_PRICE_CHECK',
          'priceCheckedAt',
          `Price was last checked ${days} days ago (threshold: ${siteConfig.stalePriceDays} days).`
        );
      }
    }

    // Booleans: featured, expired, archived, sponsored, indexable, sampleData
    if (typeof item.featured !== 'boolean') {
      addErr('INVALID_FEATURED', 'featured', 'featured must be a boolean.');
    }
    if (typeof item.expired !== 'boolean') {
      addErr('INVALID_EXPIRED', 'expired', 'expired must be a boolean.');
    }
    if (item.archived !== undefined && typeof item.archived !== 'boolean') {
      addErr('INVALID_ARCHIVED', 'archived', 'archived must be a boolean when provided.');
    }
    if (item.sponsored !== undefined && typeof item.sponsored !== 'boolean') {
      addErr('INVALID_SPONSORED', 'sponsored', 'sponsored must be a boolean when provided.');
    }
    if (item.indexable !== undefined && typeof item.indexable !== 'boolean') {
      addErr('INVALID_INDEXABLE', 'indexable', 'indexable must be a boolean when provided.');
    }
    if (item.sampleData !== undefined && typeof item.sampleData !== 'boolean') {
      addErr('INVALID_SAMPLE_DATA', 'sampleData', 'sampleData must be a boolean when provided.');
    }

    const isArchived = item.archived === true;
    const isExpired = item.expired === true;
    const isFeatured = item.featured === true;
    const isSponsored = item.sponsored === true;
    const isIndexable = item.indexable === true;
    const isSampleData = item.sampleData === true;

    // Publishing status: draft | published
    const status = item.status;
    if (typeof status !== 'string' || !ALLOWED_STATUSES.has(status)) {
      addErr(
        'INVALID_STATUS',
        'status',
        'Required field "status" must be "draft" or "published".'
      );
    } else if (status === 'published') {
      summary.published++;
    } else {
      summary.drafts++;
    }

    const isPublished = status === 'published';
    const isDraft = status === 'draft';

    // Demonstration product protection (sampleData: true)
    if (isSampleData) {
      summary.sampleData++;
      if (isPublished) {
        addErr(
          'SAMPLE_DATA_PUBLISHED',
          'status',
          'Demonstration products (sampleData: true) cannot be published; status must remain "draft".'
        );
      }
      if (isIndexable) {
        addErr(
          'SAMPLE_DATA_INDEXABLE',
          'indexable',
          'Demonstration products (sampleData: true) can never be marked indexable: true.'
        );
      }
    }

    // Draft restrictions
    if (isDraft) {
      if (isIndexable) {
        addErr('DRAFT_INDEXABLE', 'indexable', 'Draft products cannot be marked indexable: true.');
      }
      if (isFeatured) {
        addWarn(
          'DRAFT_FEATURED',
          'featured',
          'Draft product has featured: true and will remain hidden from public pages until published.'
        );
      }
    }

    // Placements validation (separate from category & featured)
    const rawPlacements = item.placements;
    const validPlacements: PlacementSlug[] = [];
    if (rawPlacements !== undefined) {
      if (!Array.isArray(rawPlacements)) {
        addErr('INVALID_PLACEMENT', 'placements', 'placements must be an array of approved placement slugs.');
      } else {
        const seenPlacements = new Set<string>();
        for (const p of rawPlacements) {
          if (typeof p !== 'string' || !APPROVED_PLACEMENT_SET.has(p)) {
            addErr(
              'INVALID_PLACEMENT',
              'placements',
              `Placement "${String(p)}" is not in the approved list (${APPROVED_PLACEMENTS.join(', ')}).`
            );
          } else if (seenPlacements.has(p)) {
            addErr(
              'DUPLICATE_PLACEMENT',
              'placements',
              `Duplicate placement "${p}" in placements array.`
            );
          } else {
            seenPlacements.add(p);
            validPlacements.push(p as PlacementSlug);
          }
        }
      }
    }

    if (isSponsored && validPlacements.some((p) => EDITORIAL_ONLY_PLACEMENTS.has(p))) {
      addErr(
        'SPONSORED_EDITORIAL_PLACEMENT',
        'placements',
        'Sponsored products cannot appear in editorial-only placements (homepage-featured, editors-selection).'
      );
    }
    if (isExpired && validPlacements.length > 0) {
      addErr(
        'EXPIRED_ACTIVE_PLACEMENT',
        'placements',
        'Expired products must have an empty placements array.'
      );
    }
    if (isArchived && validPlacements.length > 0) {
      addErr(
        'ARCHIVED_ACTIVE_PLACEMENT',
        'placements',
        'Archived products must have an empty placements array.'
      );
    }

    // Badges & Sponsored separation
    const badge = item.badge;
    if (badge === 'sponsored') {
      addErr(
        'SPONSORED_IN_BADGE',
        'badge',
        'Do not put "sponsored" in badge—use the separate sponsored: true field.'
      );
    } else if (badge !== null && !ALLOWED_BADGES.has(badge as string)) {
      addErr('INVALID_BADGE', 'badge', 'badge must be "editors-pick", "price-drop", or null.');
    }

    if (badge === 'price-drop' && originalPrice === null) {
      addWarn(
        'PRICE_DROP_WITHOUT_MRP',
        'badge',
        'badge is "price-drop" while originalPrice is null.'
      );
    }

    if (isSponsored) {
      summary.sponsored++;
      if (badge === 'editors-pick') {
        addErr(
          'SPONSORED_EDITORS_PICK',
          'badge',
          'Sponsored products cannot carry the "editors-pick" badge.'
        );
      }
      if (isFeatured) {
        addErr(
          'SPONSORED_FEATURED',
          'featured',
          'Sponsored products cannot be marked featured: true.'
        );
      }
      if (typeof item.sponsorName !== 'string' || item.sponsorName.trim().length < 2) {
        addErr(
          'MISSING_SPONSOR_NAME',
          'sponsorName',
          'Sponsored products must specify sponsorName for clear disclosure.'
        );
      }
    }

    // Expired & Archived rules
    if (isExpired && isFeatured) {
      addErr('EXPIRED_FEATURED', 'featured', 'Expired products cannot be featured: true.');
    }
    if (isArchived && isFeatured) {
      addErr('ARCHIVED_FEATURED', 'featured', 'Archived products cannot be featured: true.');
    }
    if (isArchived && isIndexable) {
      addErr('ARCHIVED_INDEXABLE', 'indexable', 'Archived products cannot be indexable: true.');
    }
    if (isExpired) {
      if (!isArchived) summary.expired++;
      if (!item.expiredAt) {
        addWarn('MISSING_EXPIRED_AT', 'expiredAt', 'Expired product should record expiredAt date.');
      } else if (!isValidIsoDate(item.expiredAt as string)) {
        addErr('INVALID_EXPIRED_AT', 'expiredAt', 'expiredAt must be a valid YYYY-MM-DD date.');
      }
    }

    if (isArchived) {
      summary.archived++;
    } else if (isPublished && !isSampleData && !isExpired) {
      summary.active++;
    }

    // Explicit human-approved indexability minimum checks
    if (isIndexable) {
      summary.indexable++;
      const minFailures = meetsIndexableMinimumChecks(item as Partial<ProductRecord>);
      for (const reason of minFailures) {
        addErr(
          'INDEXABLE_MINIMUM_NOT_MET',
          'indexable',
          `Product marked indexable: true fails minimum check: ${reason}.`
        );
      }
    }

    // Related guide / comparison references
    if (guideSet && Array.isArray(item.relatedGuides)) {
      for (const gSlug of item.relatedGuides) {
        if (typeof gSlug !== 'string' || !guideSet.has(gSlug)) {
          addErr(
            'INVALID_RELATED_GUIDE',
            'relatedGuides',
            `Referenced guide slug "${String(gSlug)}" does not exist.`
          );
        }
      }
    }

    if (comparisonSet && Array.isArray(item.relatedComparisons)) {
      for (const cSlug of item.relatedComparisons) {
        if (typeof cSlug !== 'string' || !comparisonSet.has(cSlug)) {
          addErr(
            'INVALID_RELATED_COMPARISON',
            'relatedComparisons',
            `Referenced comparison slug "${String(cSlug)}" does not exist.`
          );
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    summary,
  };
}
