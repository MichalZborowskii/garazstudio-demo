import { useState } from 'react';
import { Tabs } from './ui';

const POINTS: readonly { title: string; code?: string; text: string }[] = [
  {
    title: 'Wtyczka WordPress .zip',
    code: '[garazstudio]',
    text: 'Wgrywasz garazstudio-wp.zip w kokpicie i wklejasz shortcode w Elementorze, Gutenbergu, Divi lub Bricks.',
  },
  {
    title: 'Zero konfliktów z motywem',
    text: 'Konfigurator działa w Shadow DOM. Style motywu nie zmieniają jego przycisków, a jego style nie ruszają Twojej strony.',
  },
  {
    title: 'Zero iframe, pełny pomiar reklam',
    text: 'Konfigurator działa bezpośrednio w Twojej domenie, więc nie gubi gclid, zgód cookies ani zdarzeń GA4 i Meta Pixel.',
  },
  {
    title: 'Nie spowalnia strony głównej',
    text: 'Wtyczka dodaje skrypt 3D tylko na podstronie z shortcode. Pozostałe podstrony go nie pobierają.',
  },
  {
    title: 'Twój cennik, logo i tryb cen',
    text: 'Pokazujesz dokładną cenę brutto, widełki albo samo zapytanie. W trybie ukrytym WordPress nie wysyła stawek do przeglądarki.',
  },
];

type Platform = 'wordpress' | 'html';

const PLATFORMS: readonly { value: Platform; label: string }[] = [
  { value: 'wordpress', label: 'WordPress (Shortcode)' },
  { value: 'html', label: 'HTML / Elementor / Shoper' },
];

interface Snippet {
  code: string;
  params: readonly (readonly [string, string])[];
  steps: readonly string[];
  note: string;
}

const SNIPPETS: Record<Platform, Snippet> = {
  wordpress: {
    code: '[garazstudio id="twoja-firma" tryb-ceny="widelki"]',
    params: [
      ['id', 'Identyfikator firmy w danych zapytania'],
      ['tryb-ceny', 'dokladna, widelki albo ukryta'],
    ],
    steps: [
      'Wgraj garazstudio-wp.zip: Wtyczki > Dodaj nową',
      'Wpisz e-mail i cennik: Ustawienia > GarażStudio',
      'Wklej shortcode i wyślij testowe zapytanie',
    ],
    note: 'Działa w Elementorze, Gutenbergu, Divi i Bricks.',
  },
  html: {
    code: `<div data-garazstudio
     data-config-url="/garaz/firma.json"
     data-lead-endpoint="/api/zapytanie"></div>
<script src="/garaz/garazstudio-embed.js" defer></script>`,
    params: [
      ['data-config-url', 'Plik z cennikiem, kolorem i logo'],
      ['data-lead-endpoint', 'Adres, który odbiera zapytania'],
    ],
    steps: [
      'Wgraj skrypt, folder samples i plik ustawień',
      'Wklej kod w miejscu konfiguratora',
      'Opublikuj i wyślij testowe zapytanie',
    ],
    note: 'Dla stron, na których możesz wkleić własny kod HTML. Style strony nie zmieniają wyglądu widgetu.',
  },
};

const COMPARISON_COLUMNS = ['Zwykły formularz', 'Konfigurator w iframe', 'GarażStudio'] as const;

/** Wartości w kolejności kolumn z `COMPARISON_COLUMNS`. */
const COMPARISON: readonly { feature: string; values: readonly [string, string, string] }[] = [
  {
    feature: 'Konwersja z ruchu',
    values: [
      'Klient pisze zapytanie, zanim pozna cenę',
      'Klient widzi projekt, ale w osobnej ramce',
      'Klient widzi projekt i cenę na Twojej stronie',
    ],
  },
  {
    feature: 'Dane dla handlowca',
    values: ['Telefon i krótki opis', 'Zależą od dostawcy', 'Rzut 2D, otwory w cm i link do projektu 3D'],
  },
  {
    feature: 'Pomiar Google Ads (gclid) i Meta',
    values: [
      'Działa, ale mierzy tylko wysłanie',
      'Domyślnie nie widzi gclid ani zgód cookies',
      'Zdarzenia w Twojej domenie, od konfiguracji do zapytania',
    ],
  },
  {
    feature: 'Przymiarka na zdjęciu działki',
    values: ['Brak', 'Zależy od dostawcy', 'Tak, na własnym zdjęciu klienta'],
  },
  {
    feature: 'Wygląd w motywie WordPress',
    values: ['Przejmuje style motywu', 'Osobna ramka z własnym stylem', 'Twój kolor i logo, bez konfliktu ze stylami'],
  },
];

/**
 * Na telefonie wiersze układają się w bloki, a nazwa kolumny wraca przez `data-column`.
 * Jawne role zachowują tabelę dla czytników ekranu także po zmianie `display`.
 */
function ComparisonTable() {
  return (
    <table className="comparison" role="table">
      <caption className="sr-only">Porównanie formularza, konfiguratora w iframe i GarażStudio</caption>
      <thead role="rowgroup">
        <tr role="row">
          <td role="cell" />
          {COMPARISON_COLUMNS.map((column) => (
            <th key={column} scope="col" role="columnheader">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup">
        {COMPARISON.map(({ feature, values }) => (
          <tr key={feature} role="row">
            <th scope="row" role="rowheader">
              {feature}
            </th>
            {values.map((value, index) => (
              <td key={COMPARISON_COLUMNS[index]} role="cell" data-column={COMPARISON_COLUMNS[index]}>
                {value}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function ImplementationSection() {
  const [platform, setPlatform] = useState<Platform>('wordpress');
  const { code, params, steps, note } = SNIPPETS[platform];
  return (
    <section id="wdrozenie" className="section">
      <div className="container">
        <div className="split">
          <div className="split-text">
            <p className="kicker mono">02 / WDROŻENIE TECHNICZNE</p>
            <h2>Działa na WordPressie i&nbsp;każdej stronie. Bez iframe.</h2>
            <ol className="points">
              {POINTS.map(({ title, code: shortcode, text }) => (
                <li key={title}>
                  <h3>
                    {title}
                    {shortcode && <span className="mono"> {shortcode}</span>}
                  </h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
          </div>
          <div className="dark">
            <Tabs className="dark-tabs" label="Sposób osadzenia" value={platform} options={PLATFORMS} onChange={setPlatform} />
            <pre className="snippet" tabIndex={0}>
              <code>{code}</code>
            </pre>
            <dl className="dark-params">
              {params.map(([name, meaning]) => (
                <div key={name}>
                  <dt className="mono">{name}</dt>
                  <dd>{meaning}</dd>
                </div>
              ))}
            </dl>
            <ol className="dark-steps">
              {steps.map((step, index) => (
                <li key={step}>
                  <span className="mono">{`0${index + 1}`}</span>
                  {step}
                </li>
              ))}
            </ol>
            <p className="dark-note">{note}</p>
          </div>
        </div>
        <ComparisonTable />
      </div>
    </section>
  );
}
