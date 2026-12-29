import { useEffect, useState } from 'react';
import { buildEnhancedConversion } from '../engine/analytics';
import type { EnhancedConversionPayload } from '../engine/analytics';
import { formatPln, formatRange } from '../engine/format';
import { LEAD_ASSUMPTIONS, calculateLeadScore, estimateLeadMetrics } from '../engine/pricing';
import type { DataLayerEvent, GarageConfig, LeadPayload, PriceBreakdown } from '../engine/types';
import { CopyIcon } from './Icons';
import type { LeadIntent } from './LeadFunnelModal';
import { Modal } from './ui';

interface MarketerDrawerProps {
  config: GarageConfig;
  price: PriceBreakdown;
  intent: LeadIntent;
  hasYardPhoto: boolean;
  lead: LeadPayload | null;
  events: readonly DataLayerEvent[];
  onClose: () => void;
}

interface JsonBlockProps {
  title: string;
  value: unknown;
}

function JsonBlock({ title, value }: JsonBlockProps) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const json = JSON.stringify(value, null, 2);
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(json);
      setStatus('copied');
    } catch {
      setStatus('failed');
    }
    window.setTimeout(() => setStatus('idle'), 2000);
  };
  const label = { idle: 'Kopiuj', copied: 'Skopiowano', failed: 'Brak dostępu do schowka' }[status];
  return (
    <section className="drawer-section">
      <div className="drawer-title">
        <h3>{title}</h3>
        <button type="button" className="text-button" onClick={() => void copy()}>
          <CopyIcon />
          <span aria-live="polite">{label}</span>
        </button>
      </div>
      <pre tabIndex={0}>{json}</pre>
    </section>
  );
}

const percent = (value: number): string => `${String(Math.round(value * 1000) / 10).replace('.', ',')}%`;

export function MarketerDrawer({ config, price, intent, hasYardPhoto, lead, events, onClose }: MarketerDrawerProps) {
  const metrics = estimateLeadMetrics(price.totalGross);
  const smsVerified = lead !== null;
  const { score, label } = calculateLeadScore({ ...intent, totalGross: price.totalGross, smsVerified, hasYardPhoto });
  const [conversion, setConversion] = useState<EnhancedConversionPayload | null>(null);

  useEffect(() => {
    if (!lead) return;
    let isCurrent = true;
    void buildEnhancedConversion(lead, estimateLeadMetrics(lead.price.total_gross).exclusiveLeadPrice).then((value) => {
      if (isCurrent) setConversion(value);
    });
    return () => {
      isCurrent = false;
    };
  }, [lead]);

  const draft = {
    status: 'szkic przed weryfikacją SMS',
    intent: { timing: intent.timing, site_status: intent.siteStatus, has_yard_photo: hasYardPhoto },
    lead_score: score,
    lead_label: label,
    price: { range_low: price.rangeLow, range_high: price.rangeHigh, total_gross: price.totalGross, currency: 'PLN' },
    configuration: config,
  };

  const stats: readonly (readonly [string, string])[] = [
    ['Wycena brutto', formatRange(price.rangeLow, price.rangeHigh)],
    ['Marża (18-24%)', formatRange(metrics.marginLow, metrics.marginHigh)],
    ['Cena leada wyłącznego', formatPln(metrics.exclusiveLeadPrice)],
    ['Szacowany CPL', formatPln(metrics.estimatedCpl)],
    ['Punktacja leada', `${score} / 100, ${label.toLowerCase()}`],
    ['Rentowność', metrics.verdict],
  ];

  return (
    <Modal title="Podgląd leada (GTM)" onClose={onClose} className="drawer">
      <dl className="stats">
        {stats.map(([term, value]) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="hint">
        {metrics.verdictDetail} Szacunek dla Google Search zakłada CPC {String(LEAD_ASSUMPTIONS.averageCpc).replace('.', ',')} zł, konwersję{' '}
        {percent(LEAD_ASSUMPTIONS.conversionRate)} i cenę leada na poziomie{' '}
        {percent(LEAD_ASSUMPTIONS.leadShareOfMargin)} marży. To założenia, nie dane z konta.
      </p>

      <section className="drawer-section">
        <div className="drawer-title">
          <h3>Zdarzenia dataLayer</h3>
          <span>{events.length}</span>
        </div>
        <ol className="events">
          {events.map((entry) => (
            <li key={entry.id}>
              <time dateTime={entry.timestamp}>{new Date(entry.timestamp).toLocaleTimeString('pl-PL')}</time>
              <code>{entry.event}</code>
              <small>{Object.keys(entry.payload).length > 0 ? JSON.stringify(entry.payload) : 'bez parametrów'}</small>
            </li>
          ))}
        </ol>
      </section>

      <JsonBlock title="Lead do CRM" value={lead ?? draft} />
      {conversion ? (
        <JsonBlock title="Konwersja rozszerzona Google Ads" value={conversion} />
      ) : (
        <p className="hint">
          Konwersja rozszerzona Google Ads pojawi się tutaj po weryfikacji SMS. E-mail i telefon są w niej tylko jako
          skróty SHA-256.
        </p>
      )}
    </Modal>
  );
}
