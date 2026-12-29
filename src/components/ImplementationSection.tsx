import { useState } from 'react';
import { Tabs } from './ui';

const POINTS: readonly { title: string; code?: string; text: string }[] = [
  {
    title: 'Wtyczka WordPress',
    code: '[garazstudio]',
    text: 'Wklejasz shortcode na dowolnej podstronie w Elementorze, Gutenbergu, Divi lub Bricks.',
  },
  {
    title: 'Zero iframe, pełny pomiar reklam',
    text: 'Konfigurator działa bezpośrednio w Twojej domenie, więc nie gubi gclid, zgód cookies ani zdarzeń GA4 i Meta Pixel.',
  },
  {
    title: 'Nie spowalnia strony głównej',
    text: 'Silnik 3D ładuje się dopiero na podstronie konfiguratora, a podczas obrotu kamerą cienie nie są przeliczane od nowa.',
  },
  {
    title: 'Twój cennik, logo i tryb cen',
    text: 'Pokazujesz dokładną cenę brutto, widełki albo ukrywasz kwotę i zbierasz samo zapytanie.',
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
      ['id', 'Twój cennik, kolory i logo'],
      ['tryb-ceny', 'Dokładna kwota, widełki albo samo zapytanie'],
    ],
    steps: [
      'Wgraj paczkę .zip w panelu WordPress',
      'Wklej shortcode na podstronie /konfigurator/',
      'Opublikuj i sprawdź testowe zapytanie',
    ],
    note: 'Działa w Elementorze, Gutenbergu, Divi i Bricks.',
  },
  html: {
    code: `<div data-garazstudio="twoja-firma"></div>
<script type="module"
        src="https://cdn.garazstudio.pl/embed.js" defer></script>`,
    params: [
      ['data-garazstudio', 'Twój cennik, kolory i logo'],
      ['embed.js', 'Ładuje konfigurator bez iframe'],
    ],
    steps: [
      'Wklej znacznik div w miejscu konfiguratora',
      'Dodaj skrypt na tej samej podstronie',
      'Opublikuj i sprawdź testowe zapytanie',
    ],
    note: 'Działa także na Shoper, Shopify, Webflow i statycznym HTML.',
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
