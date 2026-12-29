import { useEffect, useRef, useState } from 'react';
import { CloseIcon, LogoMark, MenuIcon } from './Icons';
import type { Mode } from './ModeSwitch';

export interface NavLink {
  label: string;
  href: string;
  /** Tryb, który link włącza przed przewinięciem do konfiguratora. */
  mode?: Mode;
}

export const NAV_LINKS: readonly NavLink[] = [
  { label: 'Konfigurator', href: '#konfigurator', mode: 'configurator' },
  { label: 'Przymiarka', href: '#konfigurator', mode: 'yard' },
  { label: 'Przykłady', href: '#przyklady' },
  { label: 'Pytania', href: '#pytania' },
];

interface HeaderProps {
  onModeChange: (mode: Mode) => void;
}

export function Header({ onModeChange }: HeaderProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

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
        <a className="brand" href="#start" onClick={() => setIsMenuOpen(false)}>
          <LogoMark />
          <span>GarażStudio</span>
        </a>
        <nav id="menu" aria-label="Nawigacja główna" data-open={isMenuOpen || undefined}>
          {NAV_LINKS.map(({ label, href, mode }) => (
            <a
              key={label}
              href={href}
              onClick={() => {
                setIsMenuOpen(false);
                if (mode) onModeChange(mode);
              }}
            >
              {label}
            </a>
          ))}
        </nav>
        <a className="button button-primary header-cta" href="#konfigurator" onClick={() => onModeChange('configurator')}>
          Wyceń garaż
        </a>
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
