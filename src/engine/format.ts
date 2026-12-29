import type { PriceBreakdown, PriceMode } from './types';

const NBSP = ' ';

/** 13400 -> "13 400" (ze spacją nierozdzielającą, także dla liczb czterocyfrowych). */
export function formatNumber(value: number): string {
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
}

export function formatPln(value: number): string {
  return `${formatNumber(value)}${NBSP}zł`;
}

export function formatRange(low: number, high: number): string {
  return `${formatNumber(low)} - ${formatNumber(high)}${NBSP}zł`;
}

export function formatDecimal(value: number, digits = 1): string {
  return value.toFixed(digits).replace('.', ',');
}

export function formatMeters(value: number, digits = 1): string {
  return `${formatDecimal(value, digits)}${NBSP}m`;
}

/** 6 -> "6", 5.5 -> "5,5" */
export function formatCompact(value: number): string {
  return String(value).replace('.', ',');
}

/** Cena w trybie wybranym przez producenta: kwota, widełki albo sama zapowiedź wyceny. */
export function formatPrice(price: PriceBreakdown, mode: PriceMode): string {
  if (mode === 'hidden') return 'Wycena indywidualna';
  return mode === 'exact' ? formatPln(price.totalGross) : formatRange(price.rangeLow, price.rangeHigh);
}

export const PRICE_CAPTIONS: Record<PriceMode, string> = {
  exact: 'Cena brutto z transportem',
  range: 'Orientacyjna cena brutto z transportem',
  hidden: 'Cenę poda producent',
};
