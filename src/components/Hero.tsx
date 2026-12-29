import { SAMPLES_URL } from '../engine/types';

const FACTS = [
  { title: 'WordPress / HTML', detail: 'Wtyczka lub 1 linia kodu' },
  { title: '5-7 dni', detail: 'Wdrożenie z\u00a0Twoim cennikiem' },
  { title: 'Od 299 zł netto', detail: 'Bez opłat za kliknięcia' },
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
          Klient sam dobiera wymiary, dach, bramy i przymierza garaż na zdjęciu swojej działki. Ty dostajesz gotową
          specyfikację na maila lub do CRM zamiast 20 minut pytań przez telefon.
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
      <div className="hero-media">
        <img
          src={`${SAMPLES_URL}yard-1-after.jpg`}
          alt="Wizualizacja grafitowego garażu z bramą w kolorze złoty dąb na podjeździe przy domu"
          width={1400}
          height={787}
          fetchPriority="high"
        />
      </div>
    </section>
  );
}
