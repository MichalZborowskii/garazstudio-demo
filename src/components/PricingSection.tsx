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
    audience: 'Dla firm, które chcą mieć własny konfigurator 3D na stronie.',
    setup: 'Wdrożenie: 690 zł netto',
    features: [
      'Pełny konfigurator 3D: 7 dachów, 16 kolorów, 1-3 bramy, okna i drzwi, które nie nachodzą na siebie',
      'Przymiarka garażu na zdjęciu działki klienta',
      'Rzut 2D z wymiarami w cm i link do projektu',
      'Podpięcie na Twojej obecnej stronie',
      'Zapytania na e-mail ze zrzutem 3D i kartą projektu do druku lub PDF',
      '1 aktualizacja cennika na kwartał',
    ],
    cta: 'Wybieram pakiet Start',
  },
  {
    id: 'pro',
    name: 'Pro',
    price: '499 zł netto / mies.',
    audience: 'Dla producentów z pełną ofertą, wiatami i własnymi reklamami.',
    setup: 'Wdrożenie: 1 190 zł netto',
    features: [
      'Wszystko z pakietu Start, z Twoim logo i kolorystyką',
      'Wiaty boczne z zabudową, rąbek stojący, furtki i przeszklenia bram',
      'Pomiar skuteczności reklam Google i Meta',
      'Wysyłka zapytań do CRM lub Arkuszy Google',
      'Opcja ukrytego cennika, żeby konkurencja nie widziała stawek',
      'Do 2 zmian cen lub opcji w miesiącu',
    ],
    cta: 'Wybieram pakiet Pro',
  },
  {
    id: 'pro-ads',
    name: 'Konfigurator + Klienci z Ads',
    price: 'Wycena indywidualna',
    audience: 'Dla firm, które chcą konfigurator i stały dopływ zapytań z reklam.',
    setup: 'Konfigurator Pro + prowadzenie reklam',
    features: [
      'Pełny pakiet Konfigurator Pro wdrożony pod klucz',
      'Budowa i prowadzenie Google Ads i Meta Ads pod gotowe zapytania',
      'Reklamy ustawione pod droższe garaże zamiast pustych kliknięć',
      'Czytelny raport: ile było zapytań i ile kosztowało jedno',
      'Budżet reklamowy płacisz bezpośrednio do Google i Meta',
    ],
    cta: 'Umów rozmowę o Ads',
    tag: 'POLECANY',
  },
];

interface PricingSectionProps {
  onSelect: (plan: PlanId) => void;
}

export function PricingSection({ onSelect }: PricingSectionProps) {
  return (
    <section id="cennik" className="section">
      <div className="container">
        <SectionHead kicker="PAKIETY I CENY" title="Stały abonament bez prowizji od sprzedaży" />
        <div className="plans">
          {PLANS.map(({ id, name, price, audience, setup, features, cta, tag }) => (
            <article key={id} className="card plan" data-featured={tag ? true : undefined}>
              <div className="plan-head">
                {tag && <p className="plan-tag mono">{tag}</p>}
                <h3>{name}</h3>
                <p className="plan-price mono">{price}</p>
                <p className="plan-audience">{audience}</p>
              </div>
              <p className="plan-setup">{setup}</p>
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
        <p className="hint pricing-note">
          Ceny netto, należy doliczyć VAT. Opłata za wdrożenie jest jednorazowa. Budżet reklamowy nie wchodzi w cenę
          pakietu.
        </p>
      </div>
    </section>
  );
}
