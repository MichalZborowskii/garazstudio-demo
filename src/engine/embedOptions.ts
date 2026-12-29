import { parsePriceMode } from './tenantConfig';
import type { TenantConfig } from './tenantConfig';

/** Ustawienia w obiekcie `window` albo w pliku JSON. Kształt sprawdza dopiero `resolveTenantConfig`. */
export type RawTenantConfig = Partial<TenantConfig>;

export interface MountOptions {
  /** Identyfikator producenta. Wybiera wpis z `window.GarazStudioConfigs`. */
  tenant?: string | undefined;
  /** Ustawienia podane wprost w kodzie strony. */
  config?: RawTenantConfig | undefined;
  /** Adres pliku JSON z ustawieniami. */
  configUrl?: string | undefined;
  /** `exact`, `range`, `hidden` albo po polsku: `dokladna`, `widelki`, `ukryta`. */
  priceMode?: string | undefined;
  leadEndpoint?: string | undefined;
  nonce?: string | undefined;
  assetsBase?: string | undefined;
  showLeadPreview?: boolean | undefined;
}

/** Czyta atrybuty `data-*`. Puste atrybuty pomija, żeby nie kasowały ustawień z JSON. */
export function readDataset(dataset: Readonly<Record<string, string | undefined>>): MountOptions {
  const read = (key: string): string | undefined => dataset[key]?.trim() || undefined;
  return {
    tenant: read('tenant') ?? read('garazstudio'),
    configUrl: read('configUrl'),
    priceMode: read('priceMode'),
    leadEndpoint: read('leadEndpoint'),
    nonce: read('nonce'),
    assetsBase: read('assetsBase'),
    showLeadPreview: read('showLeadPreview') === undefined ? undefined : read('showLeadPreview') === 'true',
  };
}

const withoutEmpty = <T extends object>(value: T): Partial<T> =>
  Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as Partial<T>;

/** Łączy źródła od najsłabszego do najsilniejszego. Atrybuty elementu wygrywają ze wszystkim. */
export function mergeTenantSources(
  sources: readonly (RawTenantConfig | undefined)[],
  { tenant, priceMode, leadEndpoint, nonce, assetsBase }: MountOptions,
  pageUrl: string,
): RawTenantConfig {
  const merged: RawTenantConfig = Object.assign({}, ...sources);
  Object.assign(
    merged,
    withoutEmpty({ id: tenant, priceMode: parsePriceMode(priceMode), leadEndpoint, nonce, assetsBase }),
  );
  // Adres względny, np. "/api/zapytanie", liczymy od strony, na której stoi widget.
  if (typeof merged.leadEndpoint === 'string' && merged.leadEndpoint.trim()) {
    merged.leadEndpoint = URL.canParse(merged.leadEndpoint, pageUrl)
      ? new URL(merged.leadEndpoint, pageUrl).href
      : undefined;
  }
  return withoutEmpty(merged);
}
