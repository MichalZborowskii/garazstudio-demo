import { useEffect, useRef, useState } from 'react';
import { CloseIcon, LogoMark, MenuIcon } from './Icons';

export const NAV_LINKS = [
  { label: 'Konfigurator', href: '#demo' },
  { label: 'Jak to działa', href: '#wdrozenie' },
  { label: 'Przykłady', href: '#przyklady' },
  { label: 'Cennik', href: '#cennik' },
  { label: 'Pytania', href: '#faq' },
] as const;

interface HeaderProps {
  onOrder: () => void;
}

export function Header({ onOrder }: HeaderProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeMenu = (): void => setIsMenuOpen(false);

  useEffect(() => {
    if (!isMenuOpen) return;
    const closeOnEscape = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      setIsMenuOpen(false);
      menuButtonRef.current?.focus();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [isMenuOpen]);

  return (
    <header className="header">
      <div className="header-inner">
        <a className="brand" href="#start" onClick={closeMenu}>
          <LogoMark />
          <span>GarażStudio</span>
        </a>
        <nav id="menu" aria-label="Nawigacja główna" data-open={isMenuOpen || undefined}>
          {NAV_LINKS.map(({ label, href }) => (
            <a key={href} href={href} onClick={closeMenu}>
              {label}
            </a>
          ))}
        </nav>
        {/* Na telefonie przycisk zostaje obok menu, tylko z krótszym napisem. */}
        <button
          type="button"
          className="button button-light header-cta"
          onClick={() => {
            closeMenu();
            onOrder();
          }}
        >
          <span className="label-long">Pokaż na moim cenniku</span>
          <span className="label-short">Pokaż u mnie</span>
        </button>
        <button
          ref={menuButtonRef}
          type="button"
          className="icon-button menu-button"
          aria-label={isMenuOpen ? 'Zamknij menu' : 'Otwórz menu'}
          aria-expanded={isMenuOpen}
          aria-controls="menu"
          onClick={() => setIsMenuOpen((open) => !open)}
        >
          {isMenuOpen ? <CloseIcon /> : <MenuIcon />}
        </button>
      </div>
    </header>
  );
}
