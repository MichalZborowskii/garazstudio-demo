import type { PlanId } from './plans';
import { SectionHead } from './SectionHead';

interface Plan {
  id: PlanId;
  name: string;
  price: string;
  audience: string;
  setup: string;
  features: readonly string[];
  cta: string;
  tag?: string;
}

const PLANS: readonly Plan[] = [
  {
    id: 'start',
    name: 'Start',
    price: '299 zł netto / mies.',
    audience: 'Dla firm startujących z własnym konfiguratorem 3D.',
    setup: 'Wdrożenie z cennikiem: 990 zł netto (jednorazowo)',
    features: [
      'Konfigurator 3D (wymiary 3-9 x 4-8 m, 4 dachy, bramy, RAL i drewno)',
      'Przymiarka 3D na zdjęciu działki klienta (100% w przeglądarce)',
      'Wtyczka WordPress ([garazstudio]) lub osadzenie HTML bez iframe',
      'Tryb ceny: dokładna kwota, widełki albo samo zapytanie',
      'Kompletne zapytania na e-mail i karta PDF dla klienta',
      'Hosting zasobów 3D i aktualizacje zgodności z przeglądarkami',
      '1 aktualizacja cennika na kwartał w cenie',
    ],
    cta: 'Wybieram pakiet Start',
  },
  {
    id: 'pro',
    name: 'Pro + Analityka Ads',
    price: '499 zł netto / mies.',
    audience: 'Dla producentów z pełną ofertą wiat i kampaniami Ads.',
    setup: 'Wdrożenie cennika i pomiaru: 1 490 zł netto (jednorazowo)',
    features: [
      'Wszystko z pakietu Start',
      'Wiaty boczne, ścianki ażurowe, drzwi, okna, rynny, filc i PV',
      'Pomiar GA4, Google Ads (Enhanced Conversions) i Meta Pixel',
      'Wysyłka leadów przez webhook do CRM lub Arkuszy Google',
      'Opcjonalna weryfikacja numeru klienta kodem SMS',
      'Do 2 zmian cennika lub opcji w miesiącu w cenie',
      'Priorytetowe wsparcie techniczne w sezonie',
    ],
    cta: 'Wybieram pakiet Pro',
    tag: 'POLECANY POD REKLAMY',
  },
];

interface PricingSectionProps {
  onSelect: (plan: PlanId) => void;
}

export function PricingSection({ onSelect }: PricingSectionProps) {
  return (
    <section id="cennik" className="section">
      <div className="container">
        <SectionHead kicker="04 / PAKIETY I UTRZYMANIE" title="Stały abonament bez prowizji od sprzedaży" />
        <div className="cards">
          {PLANS.map(({ id, name, price, audience, setup, features, cta, tag }) => (
            <article key={id} className="card plan" data-featured={tag ? true : undefined}>
              {tag && <p className="plan-tag mono">{tag}</p>}
              <h3>{name}</h3>
              <p className="plan-price mono">{price}</p>
              <p className="plan-audience">{audience}</p>
              <p className="plan-setup mono">{setup}</p>
              <ul className="plan-features">
                {features.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
              <button
                type="button"
                className={`button card-cta ${tag ? 'button-primary' : ''}`}
                onClick={() => onSelect(id)}
              >
                {cta}
              </button>
            </article>
          ))}
        </div>
        <div className="ads-bar">
          <div className="ads-bar-text">
            <h3>Opcjonalnie: prowadzenie Google Ads i Meta Ads pod sprzedaż garaży</h3>
            <p>
              Ustawiamy i optymalizujemy kampanie pod wysłane konfiguracje oraz wyższą wartość projektu, nie pod
              przypadkowe kliknięcia.
            </p>
          </div>
          <button type="button" className="button" onClick={() => onSelect('pro-ads')}>
            Zapytaj o pakiet z Ads
          </button>
        </div>
        <p className="hint pricing-note">
          Podane kwoty są cenami netto (należy doliczyć VAT). Koszt wysyłki kodów SMS rozliczany jest osobno według
          operatora bramki.
        </p>
      </div>
    </section>
  );
}
