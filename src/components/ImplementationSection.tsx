const POINTS = [
  {
    title: 'Działa na każdej stronie',
    text: 'WordPress, sklep internetowy albo zwykła strona firmowa. Nie musisz zamawiać nowej.',
  },
  {
    title: 'Twój wygląd, logo i cennik',
    text: 'Konfigurator ma Twoje kolory i Twoje stawki. Klient cały czas jest na Twojej stronie.',
  },
  {
    title: 'Ty decydujesz, czy pokazywać ceny',
    text: 'Dokładna cena, widełki albo samo zapytanie bez kwoty. Możesz to zmienić w każdej chwili.',
  },
  {
    title: 'Wiesz, które reklamy dają zapytania',
    text: 'W pakiecie Pro łączymy konfigurator z reklamami Google i Meta. Widzisz, skąd przyszło zapytanie i na jaki garaż.',
  },
  {
    title: 'Nie spowalnia strony głównej',
    text: 'Konfigurator ładuje się tylko na podstronie, na której go umieścimy.',
  },
] as const;

const STEPS = [
  {
    title: 'Wysyłasz cennik, logo i adres strony',
    text: 'W takiej formie, jaką masz: Excel, PDF lub zwykła rozpiska.',
  },
  {
    title: 'Ustawiamy stawki i wygląd pod Twoją firmę',
    text: 'Dopasowujemy kolory, opcje i sposób pokazywania cen.',
  },
  {
    title: 'Podpinamy konfigurator i robimy test',
    text: 'Sprawdzamy pierwsze zapytanie na Twoim mailu lub w CRM.',
  },
] as const;

const COLUMNS = ['Zwykły formularz na stronie', 'Twoja strona z GarażStudio'] as const;

/** Wartości w kolejności kolumn z `COLUMNS`. */
const COMPARISON: readonly { feature: string; values: readonly [string, string] }[] = [
  {
    feature: 'Co widzi klient',
    values: ['Puste pola i brak ceny', 'Swój garaż w 3D, z wymiarami, kolorem i ceną'],
  },
  {
    feature: 'Co dostaje handlowiec',
    values: ['Telefon i krótki opis', 'Wymiary, rzut 2D z otworami w cm i link do projektu'],
  },
  {
    feature: 'Przymiarka na zdjęciu działki',
    values: ['Brak', 'Tak, także na własnym zdjęciu klienta'],
  },
  {
    feature: 'Skuteczność reklam Google i Meta',
    values: ['Widzisz tylko liczbę formularzy', 'Widzisz, która reklama dała zapytanie i na jaki garaż (pakiet Pro)'],
  },
  {
    feature: 'Podwyżki cen stali i zmiany w ofercie',
    values: ['Każdą wycenę liczysz od nowa', 'Podajesz nowe stawki, a my zmieniamy je w konfiguratorze'],
  },
];

/**
 * Na telefonie wiersze układają się w bloki, a nazwa kolumny wraca przez `data-column`.
 * Jawne role zachowują tabelę dla czytników ekranu także po zmianie `display`.
 */
function ComparisonTable() {
  return (
    <table className="comparison" role="table">
      <caption className="sr-only">Porównanie zwykłego formularza i strony z GarażStudio</caption>
      <thead role="rowgroup">
        <tr role="row">
          <td role="cell" />
          {COLUMNS.map((column) => (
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
              <td key={COLUMNS[index]} role="cell" data-column={COLUMNS[index]}>
                {value}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

interface ImplementationSectionProps {
  onOrder: () => void;
}

export function ImplementationSection({ onOrder }: ImplementationSectionProps) {
  return (
    <section id="wdrozenie" className="section">
      <div className="container">
        <div className="split">
          <div className="split-text">
            <p className="kicker mono">WDROŻENIE POD KLUCZ</p>
            <h2>Działa na Twojej obecnej stronie. Całość robimy za Ciebie.</h2>
            <ul className="points">
              {POINTS.map(({ title, text }) => (
                <li key={title}>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ul>
          </div>
          <div className="dark steps-card">
            <h3>Wdrożenie w 3 krokach (5-7 dni)</h3>
            <ol className="steps">
              {STEPS.map(({ title, text }, index) => (
                <li key={title}>
                  <span className="mono">{`0${index + 1}`}</span>
                  <div>
                    <h4>{title}</h4>
                    <p>{text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <button type="button" className="button button-light" onClick={onOrder}>
              Pokaż na moim cenniku
            </button>
            <p className="steps-note">
              Dla Twojego informatyka: gotowa wtyczka WordPress albo jedna linia kodu na dowolną stronę.
            </p>
          </div>
        </div>
        <ComparisonTable />
      </div>
    </section>
  );
}
