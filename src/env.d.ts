/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Adres, który odbiera zapytania o wdrożenie. Bez niego formularz przygotowuje wiadomość e-mail. */
  readonly VITE_B2B_ENDPOINT?: string;
  /** Odbiorca w linku `mailto:`. */
  readonly VITE_B2B_EMAIL?: string;
}
