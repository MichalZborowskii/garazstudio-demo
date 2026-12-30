const METRICS = [
  {
    value: 'do +30%',
    label: 'wyższy współczynnik konwersji',
    text: 'Klient sam dobiera wymiary i sprawdza cenę zamiast opuszczać zwykły formularz.',
  },
  {
    value: 'do -60%',
    label: 'krótszy czas wyceny u handlowca',
    text: 'Oddzwaniasz z rzutem 2D, listą otworów w cm i linkiem otwierającym projekt w 3D.',
  },
  {
    value: '1-2 garaże',
    label: 'zwracają abonament na cały rok',
    text: 'Pakiet Start kosztuje 299 zł netto/mies. Marża z 1-2 dodatkowych sprzedaży pokrywa cały koszt.',
  },
  {
    value: '0% prowizji',
    label: 'leady wyłącznie dla Twojej firmy',
    text: 'Bez giełd zapytań, bez pośredników i bez dzielenia klienta z konkurencją.',
  },
] as const;

/** Pas wskaźników między pierwszym ekranem a demo. */
export function MetricsSection() {
  return (
    <section className="metrics" aria-label="Efekty dla producenta">
      <div className="container">
        <ul className="metrics-grid">
          {METRICS.map(({ value, label, text }) => (
            <li key={value}>
              <b className="metric-value mono">{value}</b>
              <h3>{label}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ul>
        <p className="hint">
          Szacunki rynkowe dla konfiguratorów 3D względem zwykłego formularza kontaktowego. Rzeczywisty wynik zależy
          od oferty, cen i źródła ruchu.
        </p>
      </div>
    </section>
  );
}
