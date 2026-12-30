import { NAV_LINKS } from './Header';
import { LogoMark } from './Icons';

interface FooterProps {
  onOrder: () => void;
}

export function Footer({ onOrder }: FooterProps) {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-row">
          <a className="brand" href="#start">
            <LogoMark />
            <span>GarażStudio</span>
          </a>
          <nav aria-label="Nawigacja w stopce">
            {NAV_LINKS.map(({ label, href }) => (
              <a key={href} href={href}>
                {label}
              </a>
            ))}
          </nav>
          <button type="button" className="text-button" onClick={onOrder}>
            Pokaż na moim cenniku
          </button>
        </div>
        <div className="footer-notes">
          <p>Konfigurator garaży 3D na Twoją stronę. Wdrożenie pod klucz.</p>
          <p>Wersja pokazowa oferty i narzędzia.</p>
        </div>
      </div>
    </footer>
  );
}
