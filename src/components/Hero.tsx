import { SAMPLES_URL } from '../engine/types';
import type { Mode } from './ModeSwitch';

const FACTS = [
  { title: 'Cena brutto od razu', detail: 'z kosztem transportu' },
  { title: 'Zdjęcie zostaje u Ciebie', detail: 'bez rejestracji i wysyłki' },
  { title: 'Jeden wybrany producent', detail: 'bez masowych telefonów' },
] as const;

interface HeroProps {
  onModeChange: (mode: Mode) => void;
}

export function Hero({ onModeChange }: HeroProps) {
  return (
    <section id="start" className="container hero">
      <div className="hero-text">
        <p className="hero-kicker">Konfigurator 3D i przymiarka na zdjęciu</p>
        <h1>
          Zaprojektuj garaż <span className="nowrap">w 3D</span> <span className="nowrap">i sprawdź</span> cenę{' '}
          <span className="nowrap">w 2 minuty</span>
        </h1>
        <p className="hero-lead">
          Wybierz wymiary, dach, kolory i bramę. Na koniec zobaczysz orientacyjną wycenę brutto i przymierzysz gotowy
          model na zdjęciu swojej działki.
        </p>
        <div className="hero-actions">
          <a className="button button-primary" href="#konfigurator" onClick={() => onModeChange('configurator')}>
            Uruchom konfigurator
          </a>
          <a className="button" href="#konfigurator" onClick={() => onModeChange('yard')}>
            Przymierz na zdjęciu
          </a>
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
