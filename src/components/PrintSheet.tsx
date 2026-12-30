import { describeConfig } from '../engine/describe';
import { formatPln, formatPrice } from '../engine/format';
import type { TenantConfig } from '../engine/tenantConfig';
import type { GarageConfig, LeadPayload, PriceBreakdown } from '../engine/types';
import { FloorPlan2D } from './FloorPlan2D';
import type { Snapshot } from './snapshot';

export interface PrintSheetProps {
  config: GarageConfig;
  price: PriceBreakdown;
  tenant: TenantConfig;
  snapshot: Snapshot;
  /** Wystarczy nagłówek zapytania, więc kartę da się wydrukować także przed wysłaniem formularza. */
  lead: Pick<LeadPayload, 'lead_id' | 'created_at' | 'mode' | 'project_url' | 'recipient'>;
}

/** Dwie strony A4: specyfikacja z ceną oraz rzut techniczny z tabelą otworów. */
export function PrintSheetContent({ config, price, tenant, snapshot, lead }: PrintSheetProps) {
  const isPriceHidden = tenant.priceMode === 'hidden';
  // Kartę drukuje też klient. Suma kwot pozycji zdradziłaby dokładną cenę ukrytą za widełkami.
  const hasAmounts = tenant.priceMode === 'exact';
  // Bramy, drzwi i okna są w tabeli pod rzutem, więc nie powtarzamy ich w specyfikacji.
  const rows = describeConfig(config).filter(([term]) => !/^(Brama|Drzwi|Okno) \d/.test(term));
  // Długa lista cen musi zmieścić się na pierwszej stronie, więc zmniejszamy zdjęcie i odstępy.
  const isDense = !isPriceHidden && price.items.length > 20;
  return (
    <div className={`print-sheet${isDense ? ' is-dense' : ''}`}>
      <div className="print-head">
        <div>
          {tenant.logoUrl && <img className="print-logo" src={tenant.logoUrl} alt={tenant.brandName} />}
          <h1>Karta konfiguracji garażu</h1>
          <p>
            {tenant.brandName}
            {lead.mode === 'demo' && ', wersja demonstracyjna'}
          </p>
        </div>
        <p>
          Numer: {lead.lead_id}
          <br />
          Data: {new Date(lead.created_at).toLocaleDateString('pl-PL')}
        </p>
      </div>
      {snapshot.url && (
        <img
          className={snapshot.isYard ? 'print-photo is-yard' : 'print-photo'}
          src={snapshot.url}
          alt={snapshot.isYard ? 'Garaż na zdjęciu działki' : 'Widok garażu z przodu'}
        />
      )}
      <div className="print-columns">
        <table>
          <caption>Specyfikacja</caption>
          <tbody>
            {rows.map(([term, value]) => (
              <tr key={term}>
                <th scope="row">{term}</th>
                <td>{value}</td>
              </tr>
            ))}
            {isPriceHidden && (
              <tr>
                <th scope="row">Cena</th>
                <td>{formatPrice(price, 'hidden')}</td>
              </tr>
            )}
          </tbody>
        </table>
        {!isPriceHidden && (
          <table className="print-prices">
            <caption>{tenant.priceMode === 'range' ? 'Orientacyjna cena brutto' : 'Cena brutto'}</caption>
            <tbody>
              {price.items.map((item) => (
                <tr key={item.id}>
                  <th scope="row">{item.label}</th>
                  <td>{hasAmounts ? formatPln(item.amount) : 'w cenie'}</td>
                </tr>
              ))}
              <tr className="print-total">
                <th scope="row">{tenant.priceMode === 'range' ? 'Widełki' : 'Razem brutto'}</th>
                <td>{formatPrice(price, tenant.priceMode)}</td>
              </tr>
            </tbody>
          </table>
        )}
      </div>
      <section className="print-plan">
        <h2>Rzut techniczny</h2>
        <FloorPlan2D config={config} hasDetails />
        {lead.project_url && (
          <p className="print-link">
            Link do projektu: <a href={lead.project_url}>otwórz ten garaż w 3D</a> (działa w pliku PDF)
          </p>
        )}
        <p className="print-note">
          Wizualizacja poglądowa{isPriceHidden ? '. Nie stanowi' : ' i cena orientacyjna. Nie stanowią'} oferty w
          rozumieniu Kodeksu cywilnego. Producent: {lead.recipient.name}.
        </p>
      </section>
    </div>
  );
}
