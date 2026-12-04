import { getCollection, type CollectionEntry } from 'astro:content';
import { getPublicCatalogView, isDemoCatalogueActive } from './catalog-view';
import { formatCalendarDate, formatInr } from './format';
import type {
  ComparisonTableRow,
  EditorialStoryCardData,
  EnrichedProduct,
  QuickPickItem,
} from './types';

export type GuideEntry = CollectionEntry<'guides'>;
export type ComparisonEntry = CollectionEntry<'comparisons'>;

/**
 * Production publication rule for editorial content:
 * only `status: "published"` AND not `sampleData`. Drafts/samples are visible solely through the
 * dev-only preview gate (PREVIEW_SAMPLE_DATA=true in `astro dev`).
 */
const isEntryPublic = (data: { status: string; sampleData: boolean }) =>
  data.status === 'published' && data.sampleData !== true;

const byUpdatedDesc = (a: { data: { updatedAt: string } }, b: { data: { updatedAt: string } }) =>
  b.data.updatedAt.localeCompare(a.data.updatedAt);

export function estimateReadTime(body: string | undefined): string {
  const words = (body ?? '').trim().split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.ceil(words / 200))} min read`;
}

export async function getPublishedGuides(): Promise<GuideEntry[]> {
  const all = await getCollection('guides');
  const demoMode = isDemoCatalogueActive();
  return all.filter((e) => demoMode || isEntryPublic(e.data)).sort(byUpdatedDesc);
}

export async function getGuideBySlug(slug: string): Promise<GuideEntry | undefined> {
  return (await getPublishedGuides()).find((g) => g.id === slug);
}

export interface ResolvedPick {
  product: EnrichedProduct;
  rankLabel: string;
  rationale: string;
  bestFor?: string;
}

/**
 * Resolve guide product references against the PUBLIC catalog view.
 * Missing / unpublished / sample products are omitted (never exposed) and reported at build time.
 */
export function resolveGuideProducts(entry: GuideEntry) {
  const catalog = getPublicCatalogView();
  const warn = (slug: string, where: string) =>
    console.warn(
      `[editorial] Guide "${entry.id}" ${where} references "${slug}", which is not a public product. Omitted.`
    );

  const picks: ResolvedPick[] = [];
  for (const p of entry.data.picks) {
    const product = catalog.getProductBySlug(p.product);
    if (!product) {
      warn(p.product, 'picks');
      continue;
    }
    picks.push({ product, rankLabel: p.rankLabel, rationale: p.rationale, bestFor: p.bestFor });
  }

  const pickSlugs = new Set(picks.map((p) => p.product.slug));
  const quickPicks: QuickPickItem[] = [];
  for (const q of entry.data.quickPicks) {
    const product = catalog.getProductBySlug(q.product);
    if (!product) {
      warn(q.product, 'quickPicks');
      continue;
    }
    quickPicks.push({
      award: q.award,
      product,
      summary: q.summary,
      anchorId: pickSlugs.has(product.slug) ? `pick-${product.slug}` : undefined,
    });
  }

  return { picks, quickPicks };
}

export interface ResolvedComparison {
  entry: ComparisonEntry;
  productA: EnrichedProduct;
  productB: EnrichedProduct;
}

/** Comparisons are only exposed when BOTH referenced products are public. */
export async function getResolvedComparisons(): Promise<ResolvedComparison[]> {
  const all = await getCollection('comparisons');
  const demoMode = isDemoCatalogueActive();
  const catalog = getPublicCatalogView();
  const out: ResolvedComparison[] = [];

  for (const entry of all.sort(byUpdatedDesc)) {
    if (!demoMode && !isEntryPublic(entry.data)) continue;
    const productA = catalog.getProductBySlug(entry.data.productA);
    const productB = catalog.getProductBySlug(entry.data.productB);
    if (!productA || !productB || productA.id === productB.id) {
      console.warn(
        `[editorial] Comparison "${entry.id}" references a missing/non-public product or the same product twice. Omitted.`
      );
      continue;
    }
    out.push({ entry, productA, productB });
  }
  return out;
}

export async function getGuidesForProduct(productSlug: string, declared: string[] = []) {
  const guides = await getPublishedGuides();
  return guides.filter(
    (g) =>
      declared.includes(g.id) ||
      g.data.picks.some((p) => p.product === productSlug) ||
      g.data.quickPicks.some((q) => q.product === productSlug)
  );
}

export async function getComparisonsForProduct(productSlug: string, declared: string[] = []) {
  const all = await getResolvedComparisons();
  return all.filter(
    (c) =>
      declared.includes(c.entry.id) ||
      c.productA.slug === productSlug ||
      c.productB.slug === productSlug
  );
}

export function toGuideCard(entry: GuideEntry, categoryName?: string): EditorialStoryCardData {
  return {
    slug: entry.id,
    href: `/guides/${entry.id}/`,
    kicker: 'Buying guide',
    title: entry.data.title,
    deck: entry.data.deck,
    author: entry.data.author,
    readTime: estimateReadTime(entry.body),
    updatedAt: entry.data.updatedAt,
    categoryName,
  };
}

export function toComparisonCard(entry: ComparisonEntry): EditorialStoryCardData {
  return {
    slug: entry.id,
    href: `/compare/${entry.id}/`,
    kicker: 'Comparison',
    title: entry.data.title,
    deck: entry.data.deck,
    author: entry.data.author,
    readTime: estimateReadTime(entry.body),
    updatedAt: entry.data.updatedAt,
  };
}

/**
 * Build the at-a-glance table from the two product records only.
 * Rows are emitted solely from fields that exist; a missing spec on one side reads "Not listed".
 * The only "edge" marker is the lower noted price (a factual comparison of the two stored prices).
 */
export function buildComparisonRows(a: EnrichedProduct, b: EnrichedProduct): ComparisonTableRow[] {
  const rows: ComparisonTableRow[] = [];

  rows.push({
    label: 'Noted price',
    valueA: formatInr(a.price),
    valueB: formatInr(b.price),
    winner: a.price === b.price ? 'tie' : a.price < b.price ? 'a' : 'b',
  });

  if (a.savings || b.savings) {
    rows.push({
      label: 'Listed MRP',
      valueA: a.savings && a.originalPrice ? formatInr(a.originalPrice) : 'Not listed',
      valueB: b.savings && b.originalPrice ? formatInr(b.originalPrice) : 'Not listed',
    });
    rows.push({
      label: 'Calculated saving',
      valueA: a.savings ? `${a.savings.percent}% (${formatInr(a.savings.amount)})` : 'Not available',
      valueB: b.savings ? `${b.savings.percent}% (${formatInr(b.savings.amount)})` : 'Not available',
    });
  }

  rows.push({ label: 'Retailer', valueA: a.storeName, valueB: b.storeName });
  rows.push({
    label: 'Price checked',
    valueA: formatCalendarDate(a.priceCheckedAt),
    valueB: formatCalendarDate(b.priceCheckedAt),
  });

  const specKeys: string[] = [];
  for (const key of [...Object.keys(a.specs ?? {}), ...Object.keys(b.specs ?? {})]) {
    if (!specKeys.includes(key)) specKeys.push(key);
  }
  for (const key of specKeys) {
    rows.push({
      label: key,
      valueA: a.specs?.[key] ?? 'Not listed',
      valueB: b.specs?.[key] ?? 'Not listed',
    });
  }

  return rows;
}
