import type { CSSProperties } from 'react';
import { DEFAULT_TENANT } from '../engine/tenantConfig';
import type { TenantConfig } from '../engine/tenantConfig';

/** Jasność względna WCAG. Powyżej progu biały tekst na kolorze jest za słabo widoczny. */
function isLight(hex: string): boolean {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.19;
}

/** Kolor firmowy producenta jako zmienne CSS. Kolor domyślny i jego odcienie są już w `styles.css`. */
export function accentStyle({ accentColor }: TenantConfig): CSSProperties | undefined {
  if (!accentColor || accentColor.toLowerCase() === DEFAULT_TENANT.accentColor?.toLowerCase()) return undefined;
  return {
    '--accent': accentColor,
    '--accent-dark': `color-mix(in srgb, ${accentColor} 82%, black)`,
    '--accent-soft': `color-mix(in srgb, ${accentColor} 10%, white)`,
    '--accent-line': `color-mix(in srgb, ${accentColor} 32%, white)`,
    '--accent-on-dark': `color-mix(in srgb, ${accentColor} 50%, white)`,
    '--on-accent': isLight(accentColor) ? '#111820' : '#ffffff',
  } as CSSProperties;
}
