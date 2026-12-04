export interface NavItem {
  label: string;
  href: string;
  enabled?: boolean;
}

export interface SlugNavItem extends NavItem {
  slug: string;
}

export interface SiteFeatures {
  searchEnabled: boolean;
  affiliateDisclosurePageEnabled: boolean;
}

export interface LaunchGates {
  contactEmailConfirmed: boolean;
  legalPagesReviewed: boolean;
}

export interface PublicDemoCatalogueConfig {
  enabled: boolean;
  disclosureText: string;
}

export interface SiteConfig {
  brandName: string;
  brandTagline: string;
  isTemporaryBrand: boolean;
  siteUrl: string;
  contactEmail: string;
  lang: string;
  locale: string;
  currency: string;
  currencySymbol: string;
  adsenseEnabled: boolean;
  adsenseClientId: string;
  newsletterEnabled: boolean;
  features: SiteFeatures;
  publicDemoCatalogue: PublicDemoCatalogueConfig;
  launch: LaunchGates;
  pageSize: number;
  stalePriceDays: number;
  affiliateDisclosureShort: string;
  navLinks: NavItem[];
  navCategories: SlugNavItem[];
  footerStores: SlugNavItem[];
  footerEditorial: NavItem[];
  footerLegal: NavItem[];
}

export declare const siteConfig: SiteConfig;
