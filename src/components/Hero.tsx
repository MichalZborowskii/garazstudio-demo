import { SAMPLES_URL } from '../engine/types';

const FACTS = [
  { title: 'Działa na każdej stronie', detail: 'WordPress, sklep lub własna strona' },
  { title: 'Wdrożenie pod klucz', detail: 'Gotowe w 5-7 dni roboczych' },
  { title: 'Od 299 zł netto', detail: 'Stały abonament miesięczny' },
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
          {/* Te same pliki i `sizes` ma `preload` w index.html. Zmieniaj oba miejsca razem. */}
          <picture>
            <source
              type="image/webp"
              srcSet={`${SAMPLES_URL}yard-1-after-768.webp 768w, ${SAMPLES_URL}yard-1-after-1400.webp 1400w`}
              sizes="(max-width: 959px) 100vw, 50vw"
            />
            <img
              src={`${SAMPLES_URL}yard-1-after.jpg`}
              alt="Wizualizacja grafitowego garażu z bramą w kolorze złoty dąb na podjeździe przy domu"
              width={1400}
              height={787}
              fetchPriority="high"
              decoding="async"
            />
          </picture>
        </div>
        <figcaption>
          <span>Przykładowa wizualizacja na podjeździe</span>
          <span>Garaż 6 x 5 m, grafit i złoty dąb</span>
        </figcaption>
      </figure>
    </section>
  );
}
