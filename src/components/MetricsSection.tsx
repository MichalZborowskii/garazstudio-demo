const METRICS = [
  {
    value: 'do +30%',
    label: 'więcej zapytań z tej samej strony',
    text: 'Klient od razu sprawdza wymiary i cenę zamiast zamykać pusty formularz.',
  },
  {
    value: '5-7 dni',
    label: 'wdrożenie pod klucz na Twojej stronie',
    text: 'Przekazujesz cennik i logo. Całą konfigurację i podpięcie robimy za Ciebie.',
  },
  {
    value: '100% danych',
    label: 'w każdym zapytaniu dla handlowca',
    text: 'Wymiary, rzut 2D z otworami w cm, link 3D oraz zrzut projektu lub przymiarki.',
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
          Wskazany wzrost zapytań to szacunek rynkowy przy przejściu ze zwykłego formularza na konfigurator 3D.
          Rzeczywisty wynik zależy od oferty, cen i źródła ruchu.
        </p>
      </div>
    </section>
  );
}
