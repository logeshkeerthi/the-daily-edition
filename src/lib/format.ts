import { siteConfig } from '../config/site.mjs';
import type { SavingsInfo } from './types.ts';

const inrFormatter = new Intl.NumberFormat(siteConfig.lang, {
  style: 'currency',
  currency: siteConfig.currency,
  maximumFractionDigits: 0,
});

const dateFormatter = new Intl.DateTimeFormat(siteConfig.lang, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Format a positive integer INR amount using Indian grouping (e.g. ₹2,899 or ₹1,14,900).
 * Returns an empty string for invalid or non-positive values rather than NaN.
 */
export function formatInr(amount: number | null | undefined): string {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
    return '';
  }
  return inrFormatter.format(Math.round(amount));
}

/**
 * Safely compute savings amount and discount percentage.
 * Returns null if originalPrice is missing, invalid, or not strictly greater than price.
 */
export function calculateSavings(
  price: number | null | undefined,
  originalPrice: number | null | undefined
): SavingsInfo | null {
  if (
    typeof price !== 'number' ||
    typeof originalPrice !== 'number' ||
    !Number.isFinite(price) ||
    !Number.isFinite(originalPrice) ||
    price <= 0 ||
    originalPrice <= 0 ||
    originalPrice <= price
  ) {
    return null;
  }

  const amount = Math.round(originalPrice - price);
  const percent = Math.round(((originalPrice - price) / originalPrice) * 100);
  if (percent <= 0 || amount <= 0) {
    return null;
  }
  return { amount, percent };
}

/**
 * Strictly validate YYYY-MM-DD format and verify it represents a real calendar date.
 */
export function isValidIsoDate(dateStr: string | null | undefined): boolean {
  if (typeof dateStr !== 'string') return false;
  const match = ISO_DATE_RE.exec(dateStr);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;

  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function parseIsoDateUtc(dateStr: string): Date | null {
  if (!isValidIsoDate(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/**
 * Format a validated YYYY-MM-DD date as an absolute calendar date (e.g. "3 Dec 2026").
 * Never fabricates relative "minutes ago" strings on a static site.
 */
export function formatCalendarDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '';
  const dt = parseIsoDateUtc(dateStr);
  if (!dt) return '';
  return dateFormatter.format(dt);
}

/**
 * Compute whole UTC days elapsed between an ISO date and referenceDate (defaults to today UTC).
 */
export function getDaysSinceDate(
  dateStr: string | null | undefined,
  referenceDate: Date = new Date()
): number | null {
  if (!dateStr) return null;
  const target = parseIsoDateUtc(dateStr);
  if (!target) return null;

  const refUtc = Date.UTC(
    referenceDate.getUTCFullYear(),
    referenceDate.getUTCMonth(),
    referenceDate.getUTCDate()
  );
  const diffMs = refUtc - target.getTime();
  return Math.floor(diffMs / 86_400_000);
}

/**
 * Determine whether a product's manual price check is stale using siteConfig.stalePriceDays.
 * Strictly evaluates priceCheckedAt — never substitutes updatedAt.
 */
export function isPriceStale(
  priceCheckedAt: string | null | undefined,
  referenceDate: Date = new Date()
): boolean {
  const days = getDaysSinceDate(priceCheckedAt, referenceDate);
  if (days === null) return true;
  return days > siteConfig.stalePriceDays;
}

export function countWords(text: string | undefined | null): number {
  if (typeof text !== 'string') return 0;
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}
