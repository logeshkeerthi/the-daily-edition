# Session 2 — Technical Architecture & Implementation Plan

**Status:** Approved Session 2 Technical Architecture — Ready for Session 3 Implementation  
**Design Reference:** [DESIGN_BLUEPRINT.md](./DESIGN_BLUEPRINT.md) (Approved Session 1 Blueprint — *"The Daily Edition"*)

---

## Approved Decisions & Implementation Safeguards

### Approved Decisions
1. **Product image storage:** **Option A** — `src/assets/products/`, Astro `astro:assets`, build-time WebP optimization, responsive image sizes (`srcset`/`sizes`), and CLI-managed image copying.
2. **Editorial indexing:** **Three-tier indexing system**:
   - `indexable: false` by default (accessible deal page, `<meta name="robots" content="noindex, follow">`, excluded from sitemap).
   - `indexable: true` requires **explicit human editorial approval**. Automated validation rules enforce minimum structural checks only — they are **not** proof of editorial quality.
   - `archived: true` excludes permanently retired entries from page generation, grids, and search.
3. **Launch interactions (simplified set):**
   - Plain CSS sticky header (`position: sticky; top: 0;`) — no hide-on-scroll JS.
   - Single-panel opaque category dropdown — no two-pane mega-menu.
   - Direct mobile search link to `/search/` — no full-screen mobile search sheet.
   - Native HTML `<details>` filter panel on mobile — no bottom-sheet modal.
   - Lightweight sticky mobile product CTA on `/deals/[slug]/` only (`IntersectionObserver`).
4. **Fonts:** Self-hosted **Newsreader** and **Inter** variable `.woff2` files in `public/fonts/` (no extra font npm dependencies).
5. **Contact & newsletter:**
   - Direct `mailto:` contact page initially (no backend-less form).
   - Newsletter disabled via `newsletterEnabled: false` until a proper sending service is selected.
6. **Brand configuration:** Clearly documented temporary brand name and placeholder `SITE_URL` stored in `src/config/site.mjs` so both can be replaced from one file.

### Mandatory Implementation Safeguards
- Preserve all approved original URL patterns (`/deals/[slug]/`, `/category/[slug]/`, `/store/[store]/`).
- Never use `updatedAt` as a substitute for `priceCheckedAt`.
- Require a genuine manual retailer price check whenever a price is added or changed.
- Explicitly test CLI image copying, build-time `astro:assets` resolution, responsive WebP output, and missing-image prebuild validation.
- Ensure category filters operate across **every page** of a multi-page category, not only currently rendered cards.
- Preserve filter and sorting consistency when resetting results.
- Never treat word counts or field presence as proof of editorial quality.
- Never generate fake ratings, reviews, stock/availability claims, or unverified savings.
- Keep affiliate disclosures visible above affiliate links and keep sponsorship disclosures strictly separate from editorial badges.
- Keep AdSense disabled by default behind a single configuration flag.
- Do not introduce additional frontend frameworks, databases, backend services, or unnecessary dependencies.

---

## 1. Existing Workspace Inspection

- **Workspace:** `d:\monarch\deals`
- **Verified tooling:** Node.js `v24.18.0`, npm `11.16.0`, Git `2.54.0.windows.1`.
- **Pre-existing files before Session 2 approval:** Only `DESIGN_BLUEPRINT.md`. No Astro project, `package.json`, or `.git` repository existed yet.
- **Reconciliations made against Session 1 wireframe placeholders:**
  - Replaced placeholder relative timestamps (`"checked 40m ago"`) with honest absolute calendar dates from `priceCheckedAt` (`"Price checked: 3 Dec 2026"`).
  - Removed stock claims (`"In stock when checked"`) and `schema.org/InStock` from static pages.
  - Restored exact original URL structure (`/deals/[slug]/`, `/category/[slug]/`, `/store/[store]/`).
  - Separated `sponsored` commercial disclosure from editorial `badge` values.
  - Replaced complex launch interactions with the leaner approved set.

---

## 2. Architecture Overview

- **Framework & Output:** Astro 5.x with `output: 'static'` and `trailingSlash: 'always'`, compiling to a static `dist/` folder for Cloudflare Pages.
- **Zero-Framework Frontend:** Semantic `.astro` templates, plain modular CSS (no Tailwind), and minimal vanilla JS (no React, Vue, Next.js, database, backend, paid services, or live marketplace APIs).
- **Shared Configuration (`src/config/site.mjs`):** Plain ES module JavaScript (`"type": "module"` in `package.json`, optional `src/config/site.d.ts` for editor hints) natively importable with zero custom TS loaders by:
  1. `astro.config.mjs` (Node) — `siteUrl` for `site:` and `@astrojs/sitemap`.
  2. `scripts/products.mjs` & `scripts/validate-data.mjs` (plain Node) — `stalePriceDays`, validation constants.
  3. Astro pages, layouts, `robots.txt.ts`, and `seo.ts` — temporary brand name, placeholder `SITE_URL` (`process.env.SITE_URL || 'https://example.com'`), `contactEmail`, `adsenseEnabled: false`, `adsenseClientId: ''`, `newsletterEnabled: false`, `pageSize: 24`.
- **Plain CSS Layers (`src/styles/`):**
  - `tokens.css` — Session 1 design tokens (`--paper: #FAF8F4`, `--sand: #F1EDE5`, `--card: #FFFFFF`, `--ink: #1C1B18`, `--ink-2: #5F5A50`, `--rule: #E4DED3`, `--indigo: #2E3A87`, `--marigold: #F2B33D`, `--deal: #C2410C`, `--ok: #1E7A4F`, `--muted-state: #8A857B`, typography, spacing, radii).
  - `reset.css` — Modern minimal reset & accessible `:focus-visible` defaults.
  - `typography.css` — `@font-face` for self-hosted Newsreader & Inter WOFF2 files, scale, indigo trailing-dot heading utility, `68ch` reading measure, tabular numerals (`font-variant-numeric: tabular-nums`).
  - `layout.css` — `1240px` container, 12/8/4 grids, alternating bands (`.band--paper`, `.band--sand`, `.band--ink`), `680px` reading column + sticky desktop rail.
  - `components.css` — Buttons, hairline rules, badges, prices, breadcrumbs, `<details>` filters, tables, disclosures, ad slots, pagination.
- **Minimal Vanilla JS (`src/scripts/`):**
  - `nav.js` — Mobile drawer toggle + single-panel Categories dropdown Escape/click-outside handling.
  - `listing-filters.js` — Single-page DOM filter/sort and multi-page full-category JSON filter/sort + exact reset restoration.
  - `search.js` — Static `/search-index.json` querying, tabbing, filtering, sorting, and empty-state rendering on `/search/`.
  - `product-sticky.js` — Lightweight `IntersectionObserver` showing mobile sticky CTA on `/deals/[slug]/` after the primary CTA scrolls out of view.
- **Data Flow:** `src/data/products.json` (products) + `categories.json`, `stores.json`, `budgets.json` (taxonomy metadata & validation allowlists) + `src/content/guides/*.md` & `src/content/comparisons/*.md` (Astro Markdown Content Collections referencing products by `slug` so prices stay synced from one source).

---

## 3. Complete Proposed Folder Structure

```text
d:\monarch\deals\
├── DESIGN_BLUEPRINT.md              # Approved Session 1 design blueprint
├── TECHNICAL_ARCHITECTURE.md        # Approved Session 2 architecture (this document)
├── README.md                        # Setup, daily workflow & Cloudflare Pages handbook
├── package.json                     # "type": "module", minimal deps (astro, @astrojs/sitemap)
├── astro.config.mjs                 # Static output, trailingSlash: 'always', siteUrl, sitemap
├── tsconfig.json                    # Astro strict TS config for data/utility type safety
├── .gitignore                       # dist/, node_modules/, .astro/, .env
│
├── public/                          # Copied verbatim to dist/
│   ├── fonts/                       # Self-hosted Newsreader & Inter variable .woff2 files
│   ├── favicon.svg                  # Site favicon
│   ├── og-default.png               # Default Open Graph image (1200x630)
│   └── _headers                     # Cloudflare Pages cache & security headers
│
├── scripts/                         # Zero-dependency Node.js v24 CLI & validation
│   ├── products.mjs                 # Interactive menu + direct subcommands
│   ├── validate-data.mjs            # Pre-build validator (schema, duplicates, URLs, images)
│   └── lib/
│       └── product-helpers.mjs      # Shared slug, date, JSON, and file-copy utilities
│
└── src/
    ├── config/
    │   ├── site.mjs                 # Single shared ESM config (Node + Astro + CLI)
    │   └── site.d.ts                # Optional TypeScript declarations for IDE hints
    │
    ├── data/
    │   ├── products.json            # Main daily-editable product catalogue
    │   ├── categories.json          # Category definitions, intros, SEO meta & ordering
    │   ├── stores.json              # Store definitions, buying notes & SEO meta
    │   └── budgets.json             # Budget brackets (under-500, under-1000, etc.)
    │
    ├── content.config.ts            # Astro Content Layer Zod schemas (guides, comparisons)
    ├── content/
    │   ├── guides/                  # Buying guides (*.md)
    │   └── comparisons/             # Head-to-head comparisons (*.md)
    │
    ├── assets/                      # Build-time optimized images via astro:assets (sharp)
    │   ├── products/                # Product images named <slug>.<ext>
    │   ├── categories/              # 4:3 lifestyle covers for featured categories
    │   └── editorial/               # 3:2 cover images for guides & comparisons
    │
    ├── styles/
    │   ├── tokens.css
    │   ├── reset.css
    │   ├── typography.css
    │   ├── layout.css
    │   └── components.css
    │
    ├── scripts/
    │   ├── nav.js
    │   ├── listing-filters.js
    │   ├── search.js
    │   └── product-sticky.js
    │
    ├── lib/
    │   ├── catalog.ts               # Normalization, discount calc, filtering, cross-linking
    │   ├── images.ts                # import.meta.glob resolver for src/assets/products/
    │   ├── format.ts                # INR currency (₹2,899) & absolute date (3 Dec 2026)
    │   └── seo.ts                   # Canonicals, meta helpers, truthful JSON-LD builders
    │
    ├── layouts/
    │   ├── BaseLayout.astro
    │   ├── ListingLayout.astro
    │   ├── ProductLayout.astro
    │   ├── ArticleLayout.astro
    │   └── StaticLayout.astro
    │
    ├── components/
    │   ├── layout/
    │   │   ├── Header.astro         # CSS sticky header, single-panel Categories dropdown, search
    │   │   ├── Footer.astro         # Ink footer, 4 columns, affiliate disclosure, build date
    │   │   ├── Breadcrumbs.astro    # Accessible trail + BreadcrumbList JSON-LD
    │   │   └── Pagination.astro     # Static /page/N/ pagination links
    │   ├── commerce/
    │   │   ├── ProductCard.astro    # standard, feature, inline, compact variants
    │   │   ├── PriceDisplay.astro   # Tabular ₹ price, struck MRP, plain-text −% discount
    │   │   ├── AffiliateLink.astro  # Enforces rel="nofollow sponsored noopener" target="_blank"
    │   │   ├── ProductCTA.astro     # Named-store CTA + expired deal fallback state
    │   │   ├── AffiliateDisclosure.astro # Standardized one-line disclosure
    │   │   ├── DealSnapshot.astro   # 2-column factual summary table using priceCheckedAt
    │   │   ├── RelatedProducts.astro # 4 active same-category alternatives
    │   │   └── FilterBar.astro      # Desktop controls + mobile native <details> filter panel
    │   ├── editorial/
    │   │   ├── EditorialCard.astro
    │   │   ├── ComparisonCard.astro
    │   │   ├── EditorialRecommendation.astro # Hydrated from products.json by slug
    │   │   ├── TableOfContents.astro # Auto-generated from Markdown headings
    │   │   └── FaqAccordion.astro   # Semantic <details>/<summary> (zero JS)
    │   └── monetization/
    │       └── AdSlot.astro         # Config-gated AdSense slot (renders nothing when disabled)
    │
    └── pages/
        ├── index.astro              # Homepage (/)
        ├── deals/
        │   ├── index.astro          # All deals page 1 (/deals/)
        │   ├── page/[page].astro    # All deals pagination (/deals/page/2/)
        │   └── [slug].astro         # Product detail pages (/deals/[slug]/)
        ├── category/
        │   └── [slug]/
        │       ├── index.astro      # Category page 1 (/category/[slug]/)
        │       └── page/[page].astro # Category pagination (/category/[slug]/page/2/)
        ├── store/
        │   ├── index.astro          # Stores directory (/store/)
        │   └── [store].astro        # Individual store pages (/store/[store]/)
        ├── budget/
        │   └── [budget].astro       # Budget pages (/budget/[budget]/)
        ├── guides/
        │   ├── index.astro          # Buying guides archive (/guides/)
        │   └── [slug].astro         # Individual buying guide (/guides/[slug]/)
        ├── compare/
        │   ├── index.astro          # Comparisons archive (/compare/)
        │   └── [slug].astro         # Individual comparison (/compare/[slug]/)
        ├── search.astro             # Search page (/search/) — crawlable, noindex, follow
        ├── search-index.json.ts     # Build-time static JSON search & multi-page filter index
        ├── robots.txt.ts            # Allows crawling of /search/, links sitemap-index.xml
        ├── about.astro              # About + editorial methodology (#how-we-work)
        ├── contact.astro            # Direct mailto: contact & corrections info
        ├── privacy-policy.astro
        ├── terms.astro
        ├── affiliate-disclosure.astro
        ├── disclaimer.astro
        └── 404.astro                # Custom 404 page (dist/404.html)
```

---

## 4. Product Data Schema (`src/data/products.json`)

### Core Required Fields (14 Preserved + `priceCheckedAt`)

| Field | Type | Required | Rules |
|---|---|---|---|
| `id` | `string` | Yes | Unique stable ID (e.g. `"prd_0001"`). Never reused. |
| `slug` | `string` | Yes | Unique lowercase kebab-case (`^[a-z0-9]+(?:-[a-z0-9]+)*$`). Cannot be `"page"`. Maps to `/deals/[slug]/`. |
| `title` | `string` | Yes | Clear product title (10–110 chars). No ALL-CAPS promotional spam. |
| `category` | `string` | Yes | Must match a `slug` in `src/data/categories.json`. |
| `store` | `string` | Yes | Must match a `slug` in `src/data/stores.json`. |
| `price` | `number` | Yes | Positive integer in INR (`> 0`). |
| `originalPrice` | `number \| null` | Yes (nullable) | Positive integer strictly `> price`, or `null` if no genuine listed MRP was observed. Discount `%` is computed at build time and omitted when `null`. |
| `image` | `string` | Yes | Filename inside `src/assets/products/` (e.g. `"sony-wh-1000xm5.webp"`). Validated on disk. |
| `link` | `string` | Yes | Valid `https://` retailer/affiliate URL. |
| `badge` | `"editors-pick" \| "price-drop" \| null` | Yes (nullable) | Editorial/price cue only. Never used for sponsorship. |
| `shortNote` | `string` | Yes (may be `""`) | One-line editor's note in Newsreader italic (≤ 95 chars). |
| `updatedAt` | `string` | Yes | ISO date `YYYY-MM-DD` — last time **any field** in this record was modified. |
| `priceCheckedAt` | `string` | Yes | ISO date `YYYY-MM-DD` — last time the editor **manually checked the live retailer price**. Displayed in UI; never auto-bumped on non-price edits. |
| `featured` | `boolean` | Yes | Candidate for homepage hero Editor's Pick / featured slots. |
| `expired` | `boolean` | Yes | `true` marks deal ended; removes from active grids while keeping `/deals/[slug]/` helpful. |

### Optional Editorial, Disclosure & Lifecycle Fields

| Field | Type | Default | Purpose |
|---|---|---|---|
| `sponsored` | `boolean` | `false` | Dedicated commercial sponsorship flag (separate from `badge`). |
| `sponsorName` | `string` | `""` | Required when `sponsored: true` (`"Paid partnership with [Brand]"`). |
| `indexable` | `boolean` | `false` | Explicit human editorial sign-off to emit `index, follow` + include in sitemap (subject to minimum validation checks). |
| `archived` | `boolean` | `false` | Permanently retires product from page generation, grids, and search. |
| `expiredAt` | `string \| null` | `null` | ISO date `YYYY-MM-DD` set automatically by CLI when expiring a deal. |
| `editorialTake` | `string` | `""` | Original buyer assessment for `/deals/[slug]/`. |
| `highlights` | `string[]` | `[]` | 3–5 concise buyer highlights. |
| `whoShouldBuy` | `string[]` | `[]` | Buyer-fit bullets. |
| `whoShouldNotBuy` | `string[]` | `[]` | Honest caveats. |
| `specs` | `Record<string, string>` | `{}` | Compact key-value specification table (4–8 rows). |
| `relatedGuides` | `string[]` | `[]` | Guide slugs validated against `src/content/guides/`. |
| `relatedComparisons` | `string[]` | `[]` | Comparison slugs validated against `src/content/comparisons/`. |
| `imageAlt` | `string` | `""` | Optional alt text override (falls back to `title`). |

### Pre-Build Validation Rules (`scripts/validate-data.mjs`)
Runs via `npm run product:validate` and automatically on `prebuild`:
1. Valid JSON array; unique `id` and `slug`; `slug !== "page"`; strict slug regex.
2. `price` positive integer; `originalPrice === null` or integer `> price`; warn if implied discount `> 85%`.
3. `category` in `categories.json`; `store` in `stores.json`.
4. `src/assets/products/<image>` exists, non-empty, allowed extension (`.jpg`, `.jpeg`, `.png`, `.webp`, `.avif`); warn on `> 500 KB` or unused orphan files.
5. `link` valid `https://` URL with no spaces; warn if domain doesn't match store's expected host(s).
6. `updatedAt`, `priceCheckedAt`, and optional `expiredAt` are valid `YYYY-MM-DD` calendar dates and not in the future.
7. `badge` in `["editors-pick", "price-drop", null]`; if `sponsored: true`, **forbid** `badge: "editors-pick"`, **forbid** `featured: true`, and **require** non-empty `sponsorName`.
8. Forbid `expired: true` AND `featured: true` simultaneously.
9. If `indexable: true`, enforce minimum structural checks (≥ 120 words in `editorialTake`, 3–5 highlights of ≥ 20 chars each, ≥ 2 `whoShouldBuy` + ≥ 1 `whoShouldNotBuy`, and ≥ 1 `relatedGuides`/`relatedComparisons` link OR ≥ 4 `specs` rows) — clearly documented as **minimum checks only**, never proof of editorial quality.
10. Verify `relatedGuides` and `relatedComparisons` slugs exist on disk.
11. Detect duplicate outbound URLs (normalized) and near-duplicate titles within the same store + category.

---

## 5. Product Management CLI Design (`scripts/products.mjs`)

Zero-dependency Node.js v24 hybrid CLI (built-in `node:readline/promises`, `node:fs`, `node:path`, `node:util`):

- `npm run product` — Interactive numbered menu (Add / Edit / Expire / Restore / Validate / Stale check).
- `npm run product:add` — Guided prompts with picklists from `categories.json` & `stores.json`, auto-suggested `id` and `slug`, duplicate detection, **automatic image copy & rename** from any local path into `src/assets/products/<slug>.<ext>`, requires confirming manual retailer price check, sets `updatedAt` and `priceCheckedAt` to today, defaults `indexable: false` and `sponsored: false`.
- `npm run product:edit` (or `-- <slug>`) — Enter to keep existing value; always bumps `updatedAt` to today; updates `priceCheckedAt` **only** when `price`/`originalPrice` changes or user explicitly confirms `"Did you re-check the retailer price today? (y/N)"`.
- `npm run product:expire` (or `-- <slug>`) — Sets `expired: true`, `featured: false`, `expiredAt: today`, `updatedAt: today` (leaves `priceCheckedAt` unchanged unless confirmed).
- `npm run product:restore` (or `-- <slug>`) — Sets `expired: false`, `expiredAt: null`, requires entering freshly checked `price`/`originalPrice`, updates `priceCheckedAt` and `updatedAt` to today.
- `npm run product:validate` — Runs `scripts/validate-data.mjs` (non-zero exit code on errors; wired into `prebuild`).
- `npm run product:stale` — Lists active products where `priceCheckedAt` is older than `siteConfig.stalePriceDays` (default 14 days), prioritizing featured and guide-linked items.

---

## 6. Image Architecture (`src/assets/products/` + `astro:assets`)

1. **CLI Copy:** `scripts/products.mjs` validates source image extension/existence and copies it to `src/assets/products/<slug>.<ext>`, writing `"<slug>.<ext>"` to `products.json`.
2. **Build-Time Resolution (`src/lib/images.ts`):** Uses `import.meta.glob('/src/assets/products/*.{jpg,jpeg,png,webp,avif}', { eager: true })` to resolve JSON image filenames into Astro `ImageMetadata` objects, throwing on missing assets.
3. **WebP & Responsive Output:** Astro's `<Image src={meta} widths={[320, 480, 640]} sizes="(max-width: 700px) 46vw, 280px" format="webp" />` uses bundled `sharp` to generate resized WebP assets in `dist/_astro/` and full `srcset`/`sizes` attributes.
4. **CLS Prevention:** Intrinsic `width` and `height` from `ImageMetadata` are emitted directly on `<img>`, paired with CSS `aspect-ratio: 1 / 1; object-fit: contain;` inside the white product well.
5. **Search & Multi-Page Filter Thumbnails:** `src/pages/search-index.json.ts` calls Astro's `getImage({ src: meta, width: 320, format: 'webp' })` from `astro:assets` so the static JSON index contains the real optimized `dist/_astro/*.webp` thumbnail URLs.
6. **Pre-Build Missing-Image Check:** `scripts/validate-data.mjs` verifies file existence and format before `astro build` starts.

---

## 7. Page-Generation & Three-Tier Indexing Strategy

- **Generated from `products.json` + taxonomy JSON:** `/` (Homepage), `/deals/`, `/deals/page/[page]/`, `/deals/[slug]/`, `/category/[slug]/`, `/category/[slug]/page/[page]/`, `/store/`, `/store/[store]/`, `/budget/[budget]/`, `/search-index.json`.
- **Generated from Markdown Content Collections (`src/content/`):** `/guides/`, `/guides/[slug]/`, `/compare/`, `/compare/[slug]/` (referencing products by `slug` so prices always stay in sync with `products.json`).
- **Static pages:** `/search/`, `/about/`, `/contact/`, `/privacy-policy/`, `/terms/`, `/affiliate-disclosure/`, `/disclaimer/`, `/404`, `/robots.txt`.
- **Three-tier indexing for `/deals/[slug]/`:**
  1. `indexable: true` (explicit human approval + minimum validator checks) → `index, follow` + included in `sitemap-index.xml`.
  2. `indexable: false` (default for quick daily deals) → accessible `/deals/[slug]/` page with `noindex, follow` + excluded from sitemap.
  3. `archived: true` → excluded from generation, grids, and search entirely.

---

## 8. Search & Multi-Page Category Filtering Strategy

- **Build-Time Index (`src/pages/search-index.json.ts`):** Emits compact active deal records (`slug`, `title`, `category`, `store`, `price`, `originalPrice`, `discount`, `badge`, `sponsored`, `shortNote`, `priceCheckedAt`, optimized thumbnail URL) plus guides and comparisons. Zero external search dependencies.
- **Search Page (`/search/` + `search.js`):** Queries `/search-index.json`, supports `?q=`, tabs (`All / Deals / Guides / Comparisons`), category/store filters, price/discount/newest sorting, and a helpful empty state linking to categories & guides.
- **Multi-Page Category Filtering (`listing-filters.js` — Launch Solution):**
  - Static HTML renders crawlable 24-card paginated pages (`/category/[slug]/`, `/category/[slug]/page/2/`).
  - Single-page categories (≤ 24 items) filter/sort rendered DOM directly.
  - Multi-page categories (> 24 items, marked `data-multipage="true"`) fetch `/search-index.json` **once** on first filter/sort interaction (cached in memory), filter and sort **100% of active deals across every page** in that category, render matching cards cleanly, update the live count, and hide pagination.
  - Clicking **Reset filters** restores the exact original server-rendered page HTML, default sort order, and pagination bar cleanly.

---

## 9. SEO, Affiliate, AdSense & Launch Interactions

- **SEO:** Single `SITE_URL` in `src/config/site.mjs`; unique titles/descriptions; canonical URLs (`trailingSlash: 'always'`); OG/Twitter tags; `@astrojs/sitemap` excluding `/search/`, `/404/`, and `noindex` pages; `robots.txt` allowing crawl of `/search/`; truthful JSON-LD (`WebSite` + `Organization`, `BreadcrumbList`, `ItemList`, `Product`/`Offer` without fake stock/ratings, `Article`).
- **Affiliate & Sponsorship:** All outbound links go through `AffiliateLink.astro` (`rel="nofollow sponsored noopener" target="_blank"`); `AffiliateDisclosure.astro` renders above the first affiliate link on every commercial page; `sponsored: true` renders dedicated disclosure banners/tags and blocks editorial badges.
- **AdSense (`AdSlot.astro`):** Controlled solely by `siteConfig.adsenseEnabled` (default `false`). When `false`, renders zero DOM nodes and loads zero external ad scripts. When enabled later, renders `--sand` labeled containers with explicit `min-height` (zero CLS) and never sits adjacent to affiliate CTAs or sticky on mobile.
- **Launch Interactions:**
  - Plain CSS sticky header (`position: sticky; top: 0;`).
  - Single-panel opaque category dropdown (`nav.js` for Escape/click-outside + mobile menu toggle).
  - Mobile search icon links directly to `/search/`.
  - Mobile filters use native HTML `<details>/<summary>` (zero JS).
  - Lightweight sticky mobile product CTA on `/deals/[slug]/` via `IntersectionObserver` (`product-sticky.js`).
- **Fonts:** Two self-hosted variable `.woff2` files in `public/fonts/` (`Newsreader`, `Inter`) with `font-display: swap` and explicit `₹` (`U+20B9`) glyph verification.

---

## 10. Dependencies

Only **2 npm packages**:
1. `astro` (v5.x) — SSG, Markdown Content Collections, `astro:assets` (`sharp`), Vite CSS/JS bundling, `astro/zod`.
2. `@astrojs/sitemap` — Automatic `sitemap-index.xml` / `sitemap-0.xml` with `noindex` filtering.

Zero frontend frameworks, zero CSS frameworks, zero CLI dependencies, zero search libraries, zero backend/database/paid services.

---

## 11. Daily Workflow & Planned `README.md`

### Daily Commands
1. Manually review product & price on retailer site; save product image locally.
2. `npm run product:add` *(or `product:edit` / `product:expire` / `product:restore`)* — CLI copies image to `src/assets/products/` and updates `products.json`.
3. `npm run product:stale` — Periodically check deals with `priceCheckedAt` older than 14 days.
4. `npm run product:validate` — Verify schema, duplicates, URLs, dates, and images.
5. `npm run dev` — Inspect locally on desktop and mobile.
6. `npm run build` & `npm run preview` — Auto-validates via `prebuild`, compiles static `dist/`, previews production output.
7. `git add . && git commit -m "Update deals: YYYY-MM-DD" && git push` — Push to GitHub (triggers Cloudflare Pages deploy once connected).

### Planned `README.md` Sections
Setup & required software (Node ≥ 20 / npm / Git), installation, local dev, build & preview, adding/updating/expiring/restoring products, image management, adding categories/stores/buying guides/comparisons, SEO checklist, affiliate & sponsorship disclosure checklist, AdSense preparation checklist, and Cloudflare Pages deployment instructions (`npm run build` → `dist`, `SITE_URL` env var).
