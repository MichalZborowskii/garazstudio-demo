import { Component } from 'react';
import type { ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Zastępuje sam uszkodzony fragment. Bez niego błąd zajmuje cały ekran. */
  fallback?: ReactNode;
}

/** Zamiast białego ekranu pokazuje komunikat i przycisk odświeżenia. Granica błędów wymaga klasy. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, { hasFailed: boolean }> {
  override state = { hasFailed: false };

  static getDerivedStateFromError(): { hasFailed: boolean } {
    return { hasFailed: true };
  }

  override render(): ReactNode {
    const { children, fallback } = this.props;
    if (!this.state.hasFailed) return children;
    if (fallback !== undefined) return fallback;
    return (
      <main className="crash" role="alert">
        <h1>Coś poszło nie tak</h1>
        <p>Strona napotkała błąd. Odśwież ją, żeby wrócić do konfiguratora.</p>
        <button type="button" className="button button-primary" onClick={() => window.location.reload()}>
          Odśwież stronę
        </button>
      </main>
    );
  }
}
