import { describeConfig, describePrice } from './describe';
import { floorPlanToPng, floorPlanToSvg } from './floorPlanExport';
import { SubmitError, postJson } from './postJson';
import type { TenantConfig } from './tenantConfig';
import type { LeadPayload, PriceBreakdown } from './types';

type Rows = readonly (readonly [string, string])[];

/** Pełna treść żądania na `TenantConfig.leadEndpoint`. */
export interface LeadSubmission {
  /** Pułapka na boty. Człowiek nie widzi tego pola, więc u niego jest puste. */
  website: string;
  lead: LeadPayload;
  config_url: string;
  /** Gotowe opisy po polsku, żeby serwer nie powtarzał nazw kolorów i dachów. */
  summary: { specification: Rows; price: Rows };
  snapshot_png: string;
  floor_plan_svg: string;
  floor_plan_png: string;
}

interface SubmitLeadInput {
  tenant: TenantConfig;
  lead: LeadPayload;
  price: PriceBreakdown;
  snapshot: string;
  honeypot: string;
}

async function fetchNonce(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(10_000) });
    const data: unknown = response.ok ? await response.json() : null;
    const nonce = (data as { nonce?: unknown } | null)?.nonce;
    return typeof nonce === 'string' && nonce ? nonce : null;
  } catch {
    return null;
  }
}

export async function submitLead({ tenant, lead, price, snapshot, honeypot }: SubmitLeadInput): Promise<void> {
  const { leadEndpoint, nonce, nonceUrl, priceMode } = tenant;
  if (!leadEndpoint) throw new Error('Brak adresu leadEndpoint w ustawieniach producenta.');
  const plan = floorPlanToSvg(lead.configuration);
  const body: LeadSubmission = {
    website: honeypot,
    lead,
    config_url: lead.project_url ?? '',
    summary: { specification: describeConfig(lead.configuration), price: describePrice(price, priceMode) },
    snapshot_png: snapshot,
    floor_plan_svg: plan,
    floor_plan_png: await floorPlanToPng(plan),
  };
  const send = (token: string | null | undefined): Promise<unknown> =>
    postJson(leadEndpoint, body, token ? { 'X-WP-Nonce': token } : {});

  try {
    await send(nonce);
  } catch (error) {
    // Strona z pamięci podręcznej może mieć token sprzed kilku dni. Bierzemy świeży i próbujemy raz jeszcze.
    if (!(error instanceof SubmitError) || error.status !== 403 || !nonceUrl) throw error;
    const fresh = await fetchNonce(nonceUrl);
    if (!fresh) throw error;
    await send(fresh);
  }
}
