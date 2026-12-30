import type { DataLayerEvent, LeadPayload } from './types';

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
  }
}

let events: readonly DataLayerEvent[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

/** Wysyła zdarzenie do GTM i do lokalnej listy, którą pokazuje podgląd leada. */
export function pushDataLayer(event: string, payload: Record<string, unknown> = {}): void {
  if (typeof window !== 'undefined') {
    window.dataLayer = window.dataLayer ?? [];
    window.dataLayer.push({ event, ...payload });
  }
  events = [{ id: nextId++, event, timestamp: new Date().toISOString(), payload }, ...events];
  for (const listener of listeners) listener();
}

export function getEvents(): readonly DataLayerEvent[] {
  return events;
}

export function subscribeEvents(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Zapis E.164, którego wymagają konwersje rozszerzone Google Ads. */
export function toE164(phone: string): string {
  const digits = phone.replace(/\D/g, '').replace(/^(?:00)?48(?=\d{9}$)/, '');
  return `+48${digits}`;
}

async function sha256(value: string): Promise<string | null> {
  // crypto.subtle działa tylko na HTTPS i na localhost.
  if (!globalThis.crypto?.subtle) return null;
  const buffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export interface EnhancedConversionPayload {
  /** Zapytanie testowe z trybu demo ma własną nazwę, żeby nie uczyło kampanii na sztucznych konwersjach. */
  event: 'generate_lead' | 'demo_lead_preview';
  transaction_id: string;
  /** Brak wartości, gdy producent ukrywa ceny. Warstwę danych widzi każdy odwiedzający. */
  value?: number;
  currency?: 'PLN';
  user_data: { sha256_email_address: string | null; sha256_phone_number: string | null };
}

/** Do warstwy danych trafiają tylko skróty SHA-256, nigdy jawny e-mail ani telefon. */
export async function buildEnhancedConversion(
  lead: LeadPayload,
  leadValue: number | null,
): Promise<EnhancedConversionPayload> {
  const [email, phone] = await Promise.all([
    sha256(lead.contact.email.trim().toLowerCase()),
    sha256(lead.contact.phone),
  ]);
  return {
    event: lead.mode === 'demo' ? 'demo_lead_preview' : 'generate_lead',
    transaction_id: lead.lead_id,
    ...(leadValue === null ? {} : { value: leadValue, currency: 'PLN' as const }),
    user_data: { sha256_email_address: email, sha256_phone_number: phone },
  };
}
