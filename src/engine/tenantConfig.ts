import { DEFAULT_RATES } from './pricing';
import type { PriceRates } from './pricing';
import type { GarageConfig, PriceMode } from './types';

export type { PriceMode } from './types';

/** Części konfiguratora, które producent może wyłączyć. */
export interface TenantFeatures {
  carport: boolean;
  standingSeam: boolean;
  yardMatch: boolean;
  floorPlan2d: boolean;
  shareLink: boolean;
  doorsAndWindows: boolean;
}

export interface TenantPricing {
  /** `formula` liczy bazę ze stawek, `matrix` bierze ją z tabeli rozmiarów producenta. */
  mode: 'formula' | 'matrix';
  /** Cena bazowa brutto dla rozmiaru, np. `{ "6x5": 9800 }` (szerokość x długość w metrach). */
  matrix?: Record<string, number>;
  /** Stawki producenta. Brakujące pozycje bierzemy z `DEFAULT_RATES`. */
  rates?: Partial<PriceRates>;
}

/** Ustawienia jednego producenta. Ten sam kształt ma plik `public/tenants/<id>.json`. */
export interface TenantConfig {
  id: string;
  brandName: string;
  logoUrl?: string;
  /** Kolor akcentu w zapisie #RRGGBB. */
  accentColor?: string;
  priceMode: PriceMode;
  /** Adres, na który trafi zapytanie. Bez niego konfigurator działa pokazowo. */
  leadEndpoint?: string;
  /** Token WordPressa. Trafia do nagłówka `X-WP-Nonce`. */
  nonce?: string;
  /** Adres, który oddaje świeży token, gdy strona z pamięci podręcznej ma już nieważny. */
  nonceUrl?: string;
  /** Folder z podfolderem `samples/`. Bez niego zdjęcia bierzemy z adresu strony demo. */
  assetsBase?: string;
  /** Pokazuje krok z kodem 1234 także wtedy, gdy zapytanie idzie na prawdziwy adres. */
  requireDemoSms?: boolean;
  /** Nazwa firmy w zgodzie na kontakt i na karcie do druku. */
  recipientLabel: string;
  features: TenantFeatures;
  pricing: TenantPricing;
}

export const DEFAULT_TENANT: TenantConfig = {
  id: 'demo',
  brandName: 'GarażStudio',
  accentColor: '#1D4ED8',
  priceMode: 'range',
  recipientLabel: 'Przykładowy Producent',
  features: {
    carport: true,
    standingSeam: true,
    yardMatch: true,
    floorPlan2d: true,
    shareLink: true,
    doorsAndWindows: true,
  },
  pricing: { mode: 'formula' },
};

/** Nazwy z pliku JSON, z atrybutu HTML i z shortcode WordPressa. */
const PRICE_MODES: Readonly<Record<string, PriceMode>> = {
  exact: 'exact',
  dokladna: 'exact',
  dokładna: 'exact',
  range: 'range',
  widelki: 'range',
  widełki: 'range',
  hidden: 'hidden',
  ukryta: 'hidden',
};

/** Nieznana nazwa daje undefined, więc literówka nie zmienia trybu z ustawień producenta. */
export function parsePriceMode(value: unknown): PriceMode | undefined {
  if (typeof value !== 'string') return undefined;
  const key = value.trim().toLowerCase();
  return Object.hasOwn(PRICE_MODES, key) ? PRICE_MODES[key] : undefined;
}

const text = (value: unknown, fallback: string): string =>
  typeof value === 'string' && value.trim() ? value.trim() : fallback;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Przepuszcza adresy http(s) i ścieżki względne. Odrzuca np. `javascript:`. */
function safeUrl(value: unknown, isAbsoluteOnly = false): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  const url = value.trim();
  if (/^https?:\/\//i.test(url)) return url;
  return isAbsoluteOnly || /^[a-z][a-z0-9+.-]*:/i.test(url) ? undefined : url;
}

function pickAmounts(source: unknown, isAllowed: (key: string) => boolean): Record<string, number> {
  if (!isRecord(source)) return {};
  return Object.fromEntries(
    Object.entries(source).filter(
      (entry): entry is [string, number] =>
        isAllowed(entry[0]) && typeof entry[1] === 'number' && Number.isFinite(entry[1]) && entry[1] >= 0,
    ),
  );
}

/** Uzupełnia ustawienia producenta wartościami domyślnymi i odrzuca błędne pola z pliku JSON. */
export function resolveTenantConfig(raw: Partial<TenantConfig> = {}): TenantConfig {
  const base = DEFAULT_TENANT;
  const features = { ...base.features };
  if (isRecord(raw.features)) {
    for (const key of Object.keys(features) as (keyof TenantFeatures)[]) {
      const value = (raw.features as Partial<TenantFeatures>)[key];
      if (typeof value === 'boolean') features[key] = value;
    }
  }

  const rawPricing: Partial<TenantPricing> = isRecord(raw.pricing) ? raw.pricing : {};
  const matrix = pickAmounts(rawPricing.matrix, () => true);
  const rates = pickAmounts(rawPricing.rates, (key) => Object.hasOwn(DEFAULT_RATES, key)) as Partial<PriceRates>;
  const pricing: TenantPricing = { mode: rawPricing.mode === 'matrix' ? 'matrix' : 'formula' };
  if (Object.keys(matrix).length > 0) pricing.matrix = matrix;
  if (Object.keys(rates).length > 0) pricing.rates = rates;

  const tenant: TenantConfig = {
    id: text(raw.id, base.id),
    brandName: text(raw.brandName, base.brandName),
    priceMode: parsePriceMode(raw.priceMode) ?? base.priceMode,
    recipientLabel: text(raw.recipientLabel, base.recipientLabel),
    features,
    pricing,
  };
  const logoUrl = safeUrl(raw.logoUrl);
  const leadEndpoint = safeUrl(raw.leadEndpoint, true);
  if (logoUrl) tenant.logoUrl = logoUrl;
  if (leadEndpoint) tenant.leadEndpoint = leadEndpoint;
  const nonceUrl = safeUrl(raw.nonceUrl, true);
  const assetsBase = safeUrl(raw.assetsBase);
  if (nonceUrl) tenant.nonceUrl = nonceUrl;
  if (assetsBase) tenant.assetsBase = assetsBase;
  if (typeof raw.nonce === 'string' && /^[\w-]{1,128}$/.test(raw.nonce)) tenant.nonce = raw.nonce;
  if (typeof raw.requireDemoSms === 'boolean') tenant.requireDemoSms = raw.requireDemoSms;
  if (typeof raw.accentColor === 'string' && /^#[0-9a-f]{6}$/i.test(raw.accentColor)) {
    tenant.accentColor = raw.accentColor;
  } else if (base.accentColor) {
    tenant.accentColor = base.accentColor;
  }
  return tenant;
}

/** Usuwa z konfiguracji elementy, których producent nie oferuje, np. gdy przyszły w linku. */
export function applyTenantFeatures(config: GarageConfig, { features }: TenantConfig): GarageConfig {
  const next = { ...config };
  if (!features.carport) next.carportSide = 'none';
  if (!features.standingSeam && next.roofCover === 'standingSeam') next.roofCover = 'trapez';
  if (!features.doorsAndWindows && next.openings.length > 0) next.openings = [];
  return next;
}
