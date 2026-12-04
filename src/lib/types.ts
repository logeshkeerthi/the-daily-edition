export type EditorialBadgeValue = 'editors-pick' | 'price-drop' | null;

export type PublishStatus = 'draft' | 'published';

export type PlacementSlug =
  | 'daily-deals'
  | 'homepage-featured'
  | 'editors-selection';

export interface Subcategory {
  slug: string;
  name: string;
}

export interface Category {
  slug: string;
  name: string;
  description: string;
  editorialIntro: string;
  featured: boolean;
  subcategories: Subcategory[];
}

export interface Store {
  slug: string;
  name: string;
  domains: string[];
  description: string;
  buyingNotes: string;
  notesReviewedAt: string;
}

export interface BudgetBracket {
  slug: string;
  label: string;
  maxPrice: number;
  description: string;
}

export interface ProductRecord {
  id: string;
  slug: string;
  title: string;
  category: string;
  subcategory?: string;
  store: string;
  price: number;
  originalPrice: number | null;
  image: string;
  imageAlt?: string;
  link: string;
  status: PublishStatus;
  placements?: PlacementSlug[];
  badge: EditorialBadgeValue;
  shortNote: string;
  updatedAt: string;
  priceCheckedAt: string;
  featured: boolean;
  expired: boolean;
  expiredAt?: string | null;
  archived?: boolean;
  sponsored?: boolean;
  sponsorName?: string;
  indexable?: boolean;
  sampleData?: boolean;
  editorialTake?: string;
  highlights?: string[];
  whoShouldBuy?: string[];
  whoShouldNotBuy?: string[];
  specs?: Record<string, string>;
  relatedGuides?: string[];
  relatedComparisons?: string[];
}

export interface SavingsInfo {
  amount: number;
  percent: number;
}

export interface EnrichedProduct extends ProductRecord {
  status: PublishStatus;
  placements: PlacementSlug[];
  archived: boolean;
  sponsored: boolean;
  sponsorName: string;
  indexable: boolean;
  sampleData: boolean;
  expiredAt: string | null;
  savings: SavingsInfo | null;
  isStale: boolean;
  storeName: string;
  categoryName: string;
  url: string;
}

export type ProductSortOption =
  | 'newest'
  | 'checked-desc'
  | 'price-asc'
  | 'price-desc'
  | 'discount-desc';

export interface ValidationIssue {
  level: 'error' | 'warning';
  code: string;
  productId?: string;
  slug?: string;
  field?: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  summary: {
    total: number;
    published: number;
    drafts: number;
    sampleData: number;
    active: number;
    expired: number;
    archived: number;
    sponsored: number;
    indexable: number;
    stale: number;
  };
}

/* Editorial Component Types */
export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface TocHeading {
  depth: number;
  slug: string;
  text: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface EditorialStoryCardData {
  slug: string;
  href: string;
  kicker?: string;
  title: string;
  deck: string;
  author?: string;
  readTime?: string;
  updatedAt: string;
  categoryName?: string;
}

export interface ComparisonTableRow {
  label: string;
  valueA: string;
  valueB: string;
  winner?: 'a' | 'b' | 'tie';
}

export interface QuickPickItem {
  award: string;
  product: EnrichedProduct;
  summary: string;
  anchorId?: string;
}
