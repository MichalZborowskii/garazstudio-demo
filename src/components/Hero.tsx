import { SAMPLES_URL } from '../engine/types';

/* `\u2060` trzyma zakres wymiarów w jednej linii. */
const FACTS = [
  { title: '7 dachów / 16 kolorów', detail: 'Wymiary 3-\u206012 x 3-\u206010 m, 1-\u20603 bramy' },
  { title: 'WordPress .zip', detail: 'Gotowa wtyczka lub kod HTML' },
  { title: 'Od 299 zł netto', detail: 'Miesięcznie, bez prowizji od sprzedaży' },
] as const;

interface HeroProps {
  onStartDemo: () => void;
}

export function Hero({ onStartDemo }: HeroProps) {
  return (
    <section id="start" className="container hero">
      <div className="hero-text">
        <p className="kicker mono">KONFIGURATOR 3D DLA PRODUCENTÓW GARAŻY</p>
        <h1>
          Konfigurator garaży 3D na Twoją stronę. <span>Bez iframe.</span>
        </h1>
        <p className="hero-lead">
          Klient sam ustawia wymiary, dach, bramy i okna co do centymetra oraz przymierza garaż na zdjęciu działki. Na
          Twojego maila lub do CRM trafia gotowa specyfikacja z rzutem 2D - zamiast ogólnikowego "proszę o wycenę".
        </p>
        <div className="hero-actions">
          <a className="button button-primary" href="#demo" onClick={onStartDemo}>
            Przetestuj demo na żywo
          </a>
          <a className="button" href="#cennik">
            Zobacz cennik
          </a>
        </div>
        <ul className="facts">
          {FACTS.map(({ title, detail }) => (
            <li key={title}>
              <b className="mono">{title}</b>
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
        <figcaption className="mono">
          <span>PRZYKŁAD NA PODJEŹDZIE</span>
          <span>6,0 x 5,0 m | Attyka | RAL 7016 + Złoty dąb</span>
        </figcaption>
      </figure>
    </section>
  );
}
