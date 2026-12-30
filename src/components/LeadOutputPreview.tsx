import { useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { getEvents, pushDataLayer, subscribeEvents } from '../engine/analytics';
import { describeConfig, describePrice, summarizeGates } from '../engine/describe';
import { formatCompact } from '../engine/format';
import { countOpenings } from '../engine/layout';
import { toLeadPrice } from '../engine/pricing';
import { PRINT_BLOCKED_MESSAGE, printProjectCard } from '../engine/printIsolated';
import type { TenantConfig } from '../engine/tenantConfig';
import { ROOF_LABELS, SITE_LABELS, TIMING_LABELS, VOIVODESHIPS } from '../engine/types';
import type { GarageConfig, LeadPayload, PriceBreakdown } from '../engine/types';
import { PlanDrawing } from './FloorPlan2D';
import { ChevronIcon, CopyIcon, PrintIcon } from './Icons';
import type { Snapshot } from './snapshot';
import { Tabs } from './ui';

interface LeadOutputPreviewProps {
  config: GarageConfig;
  price: PriceBreakdown;
  tenant: TenantConfig;
  projectUrl: string | null;
  /** Ostatnie zapytanie wysłane z formularza klienta. */
  lead: LeadPayload | null;
  /** Obraz z ostatniego zapytania. Przed wysłaniem formularza go nie ma. */
  leadSnapshot: Snapshot | null;
  /** Świeży widok 3D na kartę, gdy formularz nie był jeszcze wysłany. */
  onCapture: () => Snapshot;
  onOpenForm: () => void;
  /** Zapytanie producenta o wdrożenie. Tylko na stronie sprzedażowej. */
  onOrderB2B?: (() => void) | undefined;
}

type Output = 'json' | 'events';

const OUTPUTS: readonly { value: Output; label: string }[] = [
  { value: 'json', label: 'Dane do CRM (JSON)' },
  { value: 'events', label: 'Zdarzenia dataLayer (GTM)' },
];

const STATUS_DRAFT = 'Czeka na wysłanie formularza';
const STATUS_SENT = 'Formularz wypełniony';

/** Ten sam układ pól co w gotowym zapytaniu. Danych klienta jeszcze nie ma. */
function buildDraft(
  config: GarageConfig,
  price: PriceBreakdown,
  { priceMode }: TenantConfig,
  projectUrl: string | null,
) {
  return {
    lead_id: null,
    mode: 'demo',
    status: STATUS_DRAFT,
    contact: { first_name: null, phone: null, email: null },
    location: { voivodeship: config.voivodeship, postal_code: null },
    sms_verified: false,
    price: toLeadPrice(price, priceMode),
    project_url: projectUrl,
    configuration: config,
  };
}

/** Dane do CRM i zdarzenia reklamowe. Zwinięte, bo potrzebuje ich tylko informatyk albo agencja. */
function TechnicalPreview({ json }: { json: string }) {
  const [output, setOutput] = useState<Output>('json');
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const events = useSyncExternalStore(subscribeEvents, getEvents, getEvents);

  const copy = async (): Promise<void> => {
    const text =
      output === 'json' ? json : JSON.stringify(events.map(({ event, payload }) => ({ event, ...payload })), null, 2);
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('failed');
    }
    window.setTimeout(() => setCopyStatus('idle'), 2000);
  };

  const copyLabel = {
    idle: output === 'json' ? 'Kopiuj JSON' : 'Kopiuj zdarzenia',
    copied: 'Skopiowano',
    failed: 'Brak dostępu do schowka',
  }[copyStatus];

  return (
    <details className="tech">
      <summary>
        <span>Podgląd techniczny (CRM i analityka reklam)</span>
        <ChevronIcon />
      </summary>
      <div className="dark">
        <Tabs className="dark-tabs" label="Rodzaj danych" value={output} options={OUTPUTS} onChange={setOutput} />
        {output === 'json' ? (
          <pre className="dark-body" tabIndex={0}>
            {json}
          </pre>
        ) : (
          <ol className="dark-body events" tabIndex={0} aria-label="Zdarzenia od najnowszego">
            {events.map((entry) => (
              <li key={entry.id}>
                <time dateTime={entry.timestamp}>{new Date(entry.timestamp).toLocaleTimeString('pl-PL')}</time>
                <b>{entry.event}</b>
                {Object.keys(entry.payload).length > 0 && <span>{JSON.stringify(entry.payload)}</span>}
              </li>
            ))}
          </ol>
        )}
        <p className="dark-note">
          {output === 'json'
            ? 'Ten sam zestaw pól trafia do CRM, Arkuszy Google albo na Twój adres webhook.'
            : 'Lista rośnie przy każdej zmianie w demo. Po formularzu pojawi się demo_lead_preview. Po wdrożeniu to samo miejsce zajmuje generate_lead ze skrótami SHA-256.'}
        </p>
        <button type="button" className="button button-on-dark" onClick={() => void copy()}>
          <CopyIcon />
          <span aria-live="polite">{copyLabel}</span>
        </button>
      </div>
    </details>
  );
}

export function LeadOutputPreview({
  config,
  price,
  tenant,
  projectUrl,
  lead,
  leadSnapshot,
  onCapture,
  onOpenForm,
  onOrderB2B,
}: LeadOutputPreviewProps) {
  const [isPrintBlocked, setIsPrintBlocked] = useState(false);
  // Po zmianie garażu wysłane zapytanie opisuje już inną konfigurację, więc wracamy do szkicu.
  const sent = lead?.configuration === config ? lead : null;
  const voivodeship = VOIVODESHIPS.find((v) => v.id === config.voivodeship)?.name ?? '';
  const size = `${formatCompact(config.width)} x ${formatCompact(config.length)} m`;

  const contactRows: readonly (readonly [string, ReactNode])[] = sent
    ? [
        [
          'Klient',
          <>
            {sent.contact.first_name}, <a href={`tel:${sent.contact.phone}`}>{sent.contact.phone}</a>,{' '}
            <a href={`mailto:${sent.contact.email}`}>{sent.contact.email}</a>
          </>,
        ],
        ['Kod pocztowy', sent.location.postal_code],
        ['Termin zakupu', TIMING_LABELS[sent.intent.timing]],
        ['Podłoże', SITE_LABELS[sent.intent.site_status]],
      ]
    : [['Klient', 'Imię, telefon i e-mail z formularza']];

  const priceRows = describePrice(price, tenant.priceMode).map(
    ([term, value]): readonly [string, ReactNode] => [term, term.startsWith('Cena') ? <b>{value}</b> : value],
  );

  const rows: readonly (readonly [string, ReactNode])[] = [
    ...describeConfig(config),
    ...priceRows,
    ...(projectUrl
      ? [
          [
            'Link do projektu',
            <a href={projectUrl} target="_blank" rel="noreferrer">
              Otwórz ten garaż w 3D
            </a>,
          ] as const,
        ]
      : []),
    ...contactRows,
    ['Status', sent ? `${STATUS_SENT}, ${sent.lead_id}` : STATUS_DRAFT],
  ];

  const facts: readonly (readonly [string, string])[] = [
    ['Wymiary', size],
    ['Dach', ROOF_LABELS[config.roofType]],
    ['Bramy', summarizeGates(config.gates)],
    ['Drzwi', String(countOpenings(config, 'door'))],
    ['Okna', String(countOpenings(config, 'window'))],
    ['Przymiarka', sent && leadSnapshot?.isYard ? 'W zapytaniu' : 'Nie dołączono'],
  ];

  const print = (): void => {
    const card = sent ?? {
      lead_id: 'PODGLĄD',
      created_at: new Date().toISOString(),
      mode: 'demo' as const,
      project_url: projectUrl,
      recipient: { id: tenant.id, name: tenant.recipientLabel },
    };
    const hasPrinted = printProjectCard({
      config,
      price,
      tenant,
      snapshot: (sent && leadSnapshot) || onCapture(),
      lead: card,
    });
    setIsPrintBlocked(!hasPrinted);
    if (hasPrinted) pushDataLayer('config_print', { lead_id: sent?.lead_id ?? null });
  };

  return (
    <div className="output">
      <section className="mail" aria-label="Podgląd maila dla handlowca">
        <div className="mail-head">
          <p>
            <span>Od:</span> {tenant.brandName} - Nowe zapytanie
          </p>
          <p>
            <span>Temat:</span>{' '}
            <b>
              Garaż {size} - {voivodeship}
            </b>
          </p>
        </div>
        <dl className="mail-rows">
          {rows.map(([term, value]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <div className={`cta-row cta-stack card-cta${onOrderB2B ? '' : ' cta-single'}`}>
          <button type="button" className="button button-primary" onClick={onOpenForm}>
            Przetestuj pełny formularz wyceny
          </button>
          {onOrderB2B && (
            <button type="button" className="button" onClick={onOrderB2B}>
              Chcę to na swojej stronie
            </button>
          )}
        </div>
      </section>

      <section className="project-card" aria-label="Karta projektu dla handlowca">
        <div className="project-card-head">
          <h3>Karta projektu dla handlowca</h3>
          <p>Załącznik do każdego zapytania. Handlowiec od razu wie, co wycenić.</p>
        </div>
        <div className="project-card-plan">
          <PlanDrawing config={config} />
        </div>
        <dl className="specs">
          {facts.map(([term, value]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {isPrintBlocked && (
          <p className="notice" role="alert">
            {PRINT_BLOCKED_MESSAGE}
          </p>
        )}
        <button type="button" className="button card-cta" onClick={print}>
          <PrintIcon />
          <span>Wydrukuj / zapisz kartę PDF</span>
        </button>
      </section>

      <TechnicalPreview json={JSON.stringify(sent ?? buildDraft(config, price, tenant, projectUrl), null, 2)} />
    </div>
  );
}
