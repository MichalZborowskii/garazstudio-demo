import { SAMPLES_URL } from '../engine/types';

const FACTS = [
  { title: 'Działa na każdej stronie', detail: 'WordPress, sklep lub własna strona' },
  { title: 'Wdrożenie w 5-7 dni', detail: 'Pod klucz z Twoim cennikiem i logo' },
  { title: 'Od 299 zł netto', detail: 'Stały abonament, 0% prowizji' },
] as const;

interface HeroProps {
  onStartDemo: () => void;
  onOrder: () => void;
}

export function Hero({ onStartDemo, onOrder }: HeroProps) {
  return (
    <section id="start" className="container hero">
      <div className="hero-text">
        <p className="kicker mono">KONFIGURATOR 3D DLA PRODUCENTÓW GARAŻY</p>
        <h1>
          Klient sam składa garaż i&nbsp;widzi cenę. <span>Ty dostajesz gotowe zapytanie.</span>
        </h1>
        <p className="hero-lead">
          Konfigurator 3D i przymiarka na zdjęciu działki na Twojej obecnej stronie. Zamiast pustego "proszę o wycenę",
          Twój handlowiec dostaje wymiary, rzut 2D z otworami w cm i link do projektu.
        </p>
        <div className="hero-actions">
          <a className="button button-primary" href="#demo" onClick={onStartDemo}>
            Przetestuj demo na żywo
          </a>
          <button type="button" className="button" onClick={onOrder}>
            Pokaż na moim cenniku
          </button>
        </div>
        <ul className="facts">
          {FACTS.map(({ title, detail }) => (
            <li key={title}>
              <b>{title}</b>
              <span>{detail}</span>
            </li>
          ))}
        </ul>
      </div>
      <figure className="hero-media">
        <div className="hero-photo">
          <img
            src={`${SAMPLES_URL}yard-1-after.jpg`}
            alt="Wizualizacja grafitowego garażu z bramą w kolorze złoty dąb na podjeździe przy domu"
            width={1400}
            height={787}
            fetchPriority="high"
          />
        </div>
        <figcaption>
          <span>Wizualizacja na podjeździe klienta</span>
          <span>Garaż 6 x 5 m, grafit i złoty dąb</span>
        </figcaption>
      </figure>
    </section>
  );
}
