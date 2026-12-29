import type { CSSProperties } from 'react';
import type { TenantConfig } from '../engine/tenantConfig';

/** Kolor firmowy producenta jako zmienne CSS. Bez niego zostaje kolor domyślny. */
export function accentStyle({ accentColor }: TenantConfig): CSSProperties | undefined {
  if (!accentColor) return undefined;
  return {
    '--accent': accentColor,
    '--accent-dark': `color-mix(in srgb, ${accentColor} 82%, black)`,
  } as CSSProperties;
}
