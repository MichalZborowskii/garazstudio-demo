/**
 * Przerabia `styles.css` na wersję do Shadow DOM. Działa podczas budowania `garazstudio-embed.js`.
 *
 * - `:root`, `html` i `body` nie istnieją w Shadow DOM, więc ich zasady dostaje element widgetu,
 * - `rem` liczy się od strony producenta (wiele motywów ma tam 62,5%), więc zamieniamy go na `px`,
 * - progi szerokości mierzą kolumnę, w której stoi widget, a nie całe okno przeglądarki.
 */
export const APP_CLASS = 'garazstudio-app';
export const CONTAINER_CLASS = 'garazstudio-embed';

const FONT = `'Inter Variable', Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;

const RESET = `:host {
  all: initial;
  display: block;
  box-sizing: border-box;
  font-family: ${FONT};
  color: #101214;
}

/* Styl strony może trafić w sam element osadzenia. Drugi reset, już wewnątrz, odcina dziedziczenie. */
.${CONTAINER_CLASS} {
  all: initial;
  display: block;
  container: garazstudio / inline-size;
}
`;

const OVERRIDES = `
/* Strona z przyklejonym nagłówkiem może ustawić --garazstudio-top na jego wysokość. */
.${APP_CLASS} {
  --header: var(--garazstudio-top, 0px);
}

/* Okno jest szersze niż kolumna strony, więc jego treść mierzy samo okno. */
.modal {
  container: garazstudio / inline-size;
}

.embed-status {
  display: grid;
  place-items: center;
  align-content: center;
  gap: 16px;
  min-height: 320px;
  padding: 24px;
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  text-align: center;
}
`;

export function toShadowCss(css: string): string {
  const scoped = css
    .replace(/^([ \t]*)(?::root|html|body)(?=\s*\{)/gm, `$1:host,\n$1.${APP_CLASS}`)
    .replace(/@media \((max-width: \d+px)\)/g, '@container garazstudio ($1)')
    .replace(/(\d*\.?\d+)rem\b/g, (_match, value: string) => `${Number((Number(value) * 16).toFixed(3))}px`);
  return `${RESET}${scoped}${OVERRIDES}`;
}
