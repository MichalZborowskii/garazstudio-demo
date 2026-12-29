import { NAV_LINKS } from './Header';
import { LogoMark } from './Icons';
import type { Mode } from './ModeSwitch';

interface FooterProps {
  onModeChange: (mode: Mode) => void;
  onOpenMarketer: () => void;
}

export function FinalCta({ onModeChange }: Pick<FooterProps, 'onModeChange'>) {
  return (
    <section className="container section final" aria-labelledby="final-title">
      <div className="final-box">
        <h2 id="final-title">Sprawdź cenę swojego garażu</h2>
        <p>Ustaw wymiary i zobacz orientacyjną kwotę brutto z transportem, bez podawania danych.</p>
        <a className="button button-primary" href="#konfigurator" onClick={() => onModeChange('configurator')}>
          Przejdź do konfiguratora
        </a>
      </div>
    </section>
  );
}

export function Footer({ onModeChange, onOpenMarketer }: FooterProps) {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-row">
          <a className="brand" href="#start">
            <LogoMark />
            <span>GarażStudio</span>
          </a>
          <nav aria-label="Nawigacja w stopce">
            {NAV_LINKS.map(({ label, href, mode }) => (
              <a key={label} href={href} onClick={() => mode && onModeChange(mode)}>
                {label}
              </a>
            ))}
          </nav>
          <button type="button" className="text-button" onClick={onOpenMarketer}>
            Podgląd leada (GTM)
          </button>
        </div>
        <p className="footer-note">
          Wersja pokazowa: wyceny są orientacyjne, a formularz i kod SMS działają lokalnie.
        </p>
      </div>
    </footer>
  );
}
