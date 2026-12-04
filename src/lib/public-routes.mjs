import fs from 'node:fs';
import { siteConfig } from '../config/site.mjs';

/**
 * Sitemap exclusion rules shared by astro.config.mjs.
 * Plain Node ESM (no Astro/Vite imports) so the config can load it directly.
 *
 * Rule of thumb: a URL is in the sitemap ONLY if its page emits `index, follow`.
 * Mirrors `src/lib/catalog-view.ts` and `src/lib/editorial.ts` in both
 * `publicDemoCatalogue.enabled: true` and `false` modes.
 */

const readJson = (rel) =>
  JSON.parse(fs.readFileSync(new URL(rel, import.meta.url), 'utf8'));

function readFrontmatter(fileUrl) {
  const text = fs.readFileSync(fileUrl, 'utf8');
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  const block = match ? match[1] : '';
  const scalar = (key) => {
    const m = new RegExp(`^${key}:\\s*["']?([^"'\\r\\n]+?)["']?\\s*$`, 'm').exec(block);
    return m ? m[1] : undefined;
  };
  return {
    status: scalar('status') ?? 'draft',
    sampleData: scalar('sampleData') === 'true',
    productA: scalar('productA'),
    productB: scalar('productB'),
  };
}

function listEntries(dirRel) {
  const dir = new URL(dirRel, import.meta.url);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => ({ id: f.replace(/\.md$/, ''), ...readFrontmatter(new URL(f, dir)) }));
}

const isPublicEntry = (e) => e.status === 'published' && !e.sampleData;

export function getSitemapExcludedPaths() {
  const excluded = new Set(['/search/', '/404/']);
  const demoMode = siteConfig.publicDemoCatalogue?.enabled === true;

  const products = readJson('../data/products.json');
  const budgets = readJson('../data/budgets.json');

  const visibleProducts = demoMode
    ? products.filter((p) => p.archived !== true)
    : products.filter(
        (p) => p.status === 'published' && p.sampleData !== true && p.archived !== true
      );
  const activePublic = visibleProducts.filter((p) => p.expired !== true);

  // Thin budget pages (< 8 active deals) are noindex.
  for (const b of budgets) {
    const count = activePublic.filter((p) => typeof p.price === 'number' && p.price <= b.maxPrice).length;
    if (count < 8) excluded.add(`/budget/${b.slug}/`);
  }

  // Product pages are indexable ONLY when genuine (`!sampleData`) and explicitly approved (`indexable: true`).
  for (const p of visibleProducts) {
    if (p.sampleData === true || p.indexable !== true) {
      excluded.add(`/deals/${p.slug}/`);
    }
  }

  // Guides & comparisons: sample/draft editorial detail pages remain noindex even in demo mode.
  const visibleSlugs = new Set(visibleProducts.map((p) => p.slug));
  const allGuides = listEntries('../content/guides/');
  const visibleGuides = demoMode ? allGuides : allGuides.filter(isPublicEntry);

  const allComparisons = listEntries('../content/comparisons/');
  const visibleComparisons = (demoMode ? allComparisons : allComparisons.filter(isPublicEntry)).filter(
    (c) => visibleSlugs.has(c.productA) && visibleSlugs.has(c.productB)
  );

  for (const g of visibleGuides) {
    if (!isPublicEntry(g)) excluded.add(`/guides/${g.id}/`);
  }
  for (const c of visibleComparisons) {
    if (!isPublicEntry(c)) excluded.add(`/compare/${c.id}/`);
  }

  if (visibleGuides.length === 0) excluded.add('/guides/');
  if (visibleComparisons.length === 0) excluded.add('/compare/');

  // Pre-launch gates (see siteConfig.launch).
  if (!siteConfig.launch.contactEmailConfirmed) excluded.add('/contact/');
  if (!siteConfig.launch.legalPagesReviewed) {
    for (const p of ['/privacy-policy/', '/terms/', '/disclaimer/', '/affiliate-disclosure/']) {
      excluded.add(p);
    }
  }

  return excluded;
}
