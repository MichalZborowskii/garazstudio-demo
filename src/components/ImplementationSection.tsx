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

export function ImplementationSection() {
  const [platform, setPlatform] = useState<Platform>('wordpress');
  const { code, params, steps, note } = SNIPPETS[platform];
  return (
    <section id="wdrozenie" className="section">
      <div className="container split">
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
    </section>
  );
}
