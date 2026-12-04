import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import yaml from 'js-yaml';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(SCRIPT_DIR, '..');
const ALLOWED_IMAGE_EXT_RE = /\.(jpg|jpeg|png|webp|avif)$/i;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Load the shared TypeScript validation modules.
 * Runs natively on Node 22.18+/24+ via built-in type stripping, with an automatic
 * Vite SSR fallback if invoked on an older Node 20 environment.
 */
async function loadValidators() {
  const validationPath = path.resolve(DEFAULT_ROOT, 'src/lib/validation.ts');
  const editorialPath = path.resolve(DEFAULT_ROOT, 'src/lib/editorial-schema.ts');
  const taxonomyPath = path.resolve(DEFAULT_ROOT, 'src/lib/taxonomy-validation.ts');

  try {
    const [validationMod, editorialMod, taxonomyMod] = await Promise.all([
      import(pathToFileURL(validationPath).href),
      import(pathToFileURL(editorialPath).href),
      import(pathToFileURL(taxonomyPath).href),
    ]);
    return {
      validateCatalogData: validationMod.validateCatalogData,
      validateEditorialData: editorialMod.validateEditorialData,
      validateTaxonomyArrays: taxonomyMod.validateTaxonomyArrays,
      cleanup: async () => {},
    };
  } catch (err) {
    if (err?.code !== 'ERR_UNKNOWN_FILE_EXTENSION') throw err;
    const { createServer } = await import('vite');
    const server = await createServer({
      root: DEFAULT_ROOT,
      server: { middlewareMode: true },
      appType: 'custom',
      logLevel: 'silent',
    });
    const [validationMod, editorialMod, taxonomyMod] = await Promise.all([
      server.ssrLoadModule('/src/lib/validation.ts'),
      server.ssrLoadModule('/src/lib/editorial-schema.ts'),
      server.ssrLoadModule('/src/lib/taxonomy-validation.ts'),
    ]);
    return {
      validateCatalogData: validationMod.validateCatalogData,
      validateEditorialData: editorialMod.validateEditorialData,
      validateTaxonomyArrays: taxonomyMod.validateTaxonomyArrays,
      cleanup: () => server.close(),
    };
  }
}

function readJsonFile(filePath, label, errors) {
  if (!fs.existsSync(filePath)) {
    errors.push({
      level: 'error',
      code: 'MISSING_DATA_FILE',
      productId: label,
      message: `Required file "${label}" was not found.`,
    });
    return null;
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    errors.push({
      level: 'error',
      code: 'INVALID_JSON',
      productId: label,
      message: `Failed to parse "${label}": ${err.message}`,
    });
    return null;
  }
}

function listProductImages(rootDir) {
  const dir = path.join(rootDir, 'src/assets/products');
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && ALLOWED_IMAGE_EXT_RE.test(entry.name))
    .map((entry) => entry.name)
    .sort();
}

function readMarkdownCollection(rootDir, relDir) {
  const absDir = path.join(rootDir, relDir);
  if (!fs.existsSync(absDir)) return [];

  const entries = [];
  for (const dirent of fs.readdirSync(absDir, { withFileTypes: true })) {
    if (!dirent.isFile() || !dirent.name.endsWith('.md')) continue;
    const absPath = path.join(absDir, dirent.name);
    const relPath = path.join(relDir, dirent.name).replace(/\\/g, '/');
    const slug = dirent.name.replace(/\.md$/, '');
    const raw = fs.readFileSync(absPath, 'utf8');

    const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(raw);
    if (!match) {
      entries.push({
        slug,
        filePath: relPath,
        frontmatter: null,
        parseError: 'Missing YAML frontmatter block delimited by ---.',
      });
      continue;
    }

    try {
      const parsed = yaml.load(match[1], { schema: yaml.JSON_SCHEMA });
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        entries.push({
          slug,
          filePath: relPath,
          frontmatter: null,
          parseError: 'Frontmatter must be a YAML mapping/object.',
        });
      } else {
        entries.push({ slug, filePath: relPath, frontmatter: parsed });
      }
    } catch (err) {
      entries.push({
        slug,
        filePath: relPath,
        frontmatter: null,
        parseError: `Invalid YAML frontmatter: ${err.message}`,
      });
    }
  }

  return entries.sort((a, b) => a.slug.localeCompare(b.slug));
}

export async function validateRepository(rootDir = DEFAULT_ROOT, { referenceDate } = {}) {
  const { validateCatalogData, validateEditorialData, validateTaxonomyArrays, cleanup } =
    await loadValidators();
  try {
    const errors = [];
    const warnings = [];

    const categories = readJsonFile(
      path.join(rootDir, 'src/data/categories.json'),
      'src/data/categories.json',
      errors
    );
    const stores = readJsonFile(
      path.join(rootDir, 'src/data/stores.json'),
      'src/data/stores.json',
      errors
    );
    const budgets = readJsonFile(
      path.join(rootDir, 'src/data/budgets.json'),
      'src/data/budgets.json',
      errors
    );
    const products = readJsonFile(
      path.join(rootDir, 'src/data/products.json'),
      'src/data/products.json',
      errors
    );

    errors.push(...validateTaxonomyArrays(categories, stores, budgets));

    const availableImages = listProductImages(rootDir);
    const guides = readMarkdownCollection(rootDir, 'src/content/guides');
    const comparisons = readMarkdownCollection(rootDir, 'src/content/comparisons');

    const guideSlugs = guides.map((g) => g.slug);
    const comparisonSlugs = comparisons.map((c) => c.slug);

    const safeCategories = Array.isArray(categories) ? categories : [];
    const safeStores = Array.isArray(stores) ? stores : [];

    const catalogResult = validateCatalogData(products, {
      categories: safeCategories,
      stores: safeStores,
      availableImages,
      guideSlugs,
      comparisonSlugs,
      referenceDate,
    });

    errors.push(...catalogResult.errors);
    warnings.push(...catalogResult.warnings);

    const safeProducts = Array.isArray(products) ? products : [];
    const editorialResult = validateEditorialData({
      guides,
      comparisons,
      products: safeProducts,
      categories: safeCategories,
      referenceDate,
    });

    errors.push(...editorialResult.errors);
    warnings.push(...editorialResult.warnings);

    // Warn when a published product explicitly links a draft/sample guide or comparison
    const guideStatusMap = new Map(
      guides.map((g) => [
        g.slug,
        {
          published: g.frontmatter?.status === 'published' && g.frontmatter?.sampleData !== true,
        },
      ])
    );
    const comparisonStatusMap = new Map(
      comparisons.map((c) => [
        c.slug,
        {
          published: c.frontmatter?.status === 'published' && c.frontmatter?.sampleData !== true,
        },
      ])
    );

    for (const p of safeProducts) {
      if (!p || p.status !== 'published' || p.sampleData === true || p.archived === true) continue;
      if (Array.isArray(p.relatedGuides)) {
        for (const gSlug of p.relatedGuides) {
          const info = guideStatusMap.get(gSlug);
          if (info && !info.published) {
            warnings.push({
              level: 'warning',
              code: 'PUBLISHED_PRODUCT_NONPUBLIC_GUIDE',
              productId: p.id,
              slug: p.slug,
              field: 'relatedGuides',
              message: `Published product references non-public guide "${gSlug}" (will be hidden on public pages).`,
            });
          }
        }
      }
      if (Array.isArray(p.relatedComparisons)) {
        for (const cSlug of p.relatedComparisons) {
          const info = comparisonStatusMap.get(cSlug);
          if (info && !info.published) {
            warnings.push({
              level: 'warning',
              code: 'PUBLISHED_PRODUCT_NONPUBLIC_COMPARISON',
              productId: p.id,
              slug: p.slug,
              field: 'relatedComparisons',
              message: `Published product references non-public comparison "${cSlug}" (will be hidden on public pages).`,
            });
          }
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      summary: {
        products: catalogResult.summary,
        editorial: editorialResult.summary,
        imagesOnDisk: availableImages.length,
        categories: safeCategories.length,
        stores: safeStores.length,
        budgets: Array.isArray(budgets) ? budgets.length : 0,
      },
    };
  } finally {
    await cleanup();
  }
}

function formatIssue(issue) {
  const target = [issue.productId, issue.field].filter(Boolean).join(' · ');
  return `  [${issue.code}]${target ? ` (${target})` : ''} ${issue.message}`;
}

async function runCli() {
  const args = process.argv.slice(2);
  let targetRoot = DEFAULT_ROOT;
  const rootIdx = args.indexOf('--root');
  if (rootIdx !== -1 && args[rootIdx + 1]) {
    targetRoot = path.resolve(args[rootIdx + 1]);
  }

  const result = await validateRepository(targetRoot);
  const { products: p, editorial: e } = result.summary;

  console.log('The Daily Edition — Repository Validation');
  console.log(
    `  Products:    ${p.total} total (${p.published} published, ${p.drafts} draft, ${p.sampleData} sample, ${p.active} active, ${p.expired} expired, ${p.archived} archived, ${p.indexable} indexable, ${p.stale} stale)`
  );
  console.log(
    `  Guides:      ${e.guidesTotal} total (${e.guidesPublished} published, ${e.guidesDraft} draft, ${e.guidesSample} sample)`
  );
  console.log(
    `  Comparisons: ${e.comparisonsTotal} total (${e.comparisonsPublished} published, ${e.comparisonsDraft} draft, ${e.comparisonsSample} sample)`
  );
  console.log(
    `  Taxonomy:    ${result.summary.categories} categories, ${result.summary.stores} stores, ${result.summary.budgets} budgets, ${result.summary.imagesOnDisk} product images`
  );

  if (result.warnings.length > 0) {
    console.log(`\nWarnings (${result.warnings.length}):`);
    for (const w of result.warnings) console.log(formatIssue(w));
  }

  if (result.errors.length > 0) {
    console.error(`\nErrors (${result.errors.length}):`);
    for (const err of result.errors) console.error(formatIssue(err));
    console.error('\nValidation FAILED. Fix the error(s) above before building or publishing.');
    process.exit(1);
  }

  console.log('\nValidation PASSED (0 errors).');
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  runCli().catch((err) => {
    console.error('Validation crashed with an unexpected error:', err);
    process.exit(1);
  });
}
