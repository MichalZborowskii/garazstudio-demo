import latinExt from '@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2?url';
import latin from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url';

const STYLE_ID = 'garazstudio-fonts';

const face = (family: string, url: string, range: string): string =>
  `@font-face{font-family:'${family}';font-style:normal;font-display:swap;font-weight:100 900;src:url(${url}) format('woff2-variations');unicode-range:${range}}`;

/** Przeglądarki pomijają @font-face wewnątrz Shadow DOM, więc fonty dopisujemy raz do nagłówka strony. */
export function installFonts(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = [
    face('Inter Variable', latin, 'U+0000-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2212'),
    face('Inter Variable', latinExt, 'U+0100-02BA,U+1E00-1E9F,U+20A0-20AB'),
    face('Dywiz Inter', latin, 'U+2D'),
  ].join('');
  document.head.append(style);
}
