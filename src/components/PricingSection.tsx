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
    setup: 'Wdrożenie z cennikiem: 690 zł netto (jednorazowo)',
    features: [
      'Pełny konfigurator 3D (7 dachów, wymiary 3-12 x 3-10 m, 16 kolorów, 1-3 bramy)',
      'Swobodne okna i drzwi na wszystkich 4 ścianach z pozycją w cm i kontrolą kolizji',
      'Przymiarka 3D na zdjęciu działki klienta (100% w przeglądarce)',
      'Rzut techniczny 2D z wymiarami otworów i link odtwarzający projekt',
      'Gotowa wtyczka WordPress .zip ([garazstudio]) lub osadzenie HTML bez iframe',
      'Wysyłka zapytań na e-mail ze zrzutem 3D i czysta karta PDF do druku',
      '1 aktualizacja cennika na kwartał i wsparcie zgodności przeglądarek w cenie',
    ],
    cta: 'Wybieram pakiet Start',
  },
  {
    id: 'pro',
    name: 'Pro + Analityka Ads',
    price: '499 zł netto / mies.',
    audience: 'Dla producentów z pełną ofertą wiat i kampaniami Ads.',
    setup: 'Wdrożenie cennika i pomiaru: 1 190 zł netto (jednorazowo)',
    features: [
      'Wszystko z pakietu Start (z własnym logo i kolorystyką firmy)',
      'Wiaty boczne 2-4 m z niezależną zabudową 3 ścian (ażur lub pełna blacha)',
      'Blacha na rąbek stojący, furtki w bramach i przeszklenia segmentowe',
      'Pomiar GA4, Google Ads (Enhanced Conversions SHA-256) i Meta Pixel',
      'Wysyłka leadów webhookiem do CRM, Make lub Arkuszy Google',
      'Ukryty cennik po stronie serwera WordPress (brak stawek w kodzie strony)',
      'Do 2 zmian cennika lub opcji w miesiącu i priorytetowe wsparcie w sezonie',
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
          Podane kwoty są cenami netto (należy doliczyć VAT). Osadzenie HTML poza WordPressem wymaga adresu, który
          odbiera zapytania, np. webhooka CRM.
        </p>
      </div>
    </section>
  );
}
