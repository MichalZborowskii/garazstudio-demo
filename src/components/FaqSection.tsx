import { PlusIcon } from './Icons';
import { SectionHead } from './SectionHead';

const QUESTIONS = [
  {
    question: 'Czy muszę sam coś instalować i ile to trwa?',
    answer:
      'Nie. Wysyłasz cennik, logo i dostęp do strony albo kontakt do osoby, która się nią zajmuje. W 5-7 dni roboczych wprowadzamy stawki, podpinamy konfigurator i sprawdzamy testowe zapytanie.',
  },
  {
    question: 'Co dokładnie dostaję w zapytaniu i gdzie ono trafia?',
    answer:
      'Kontakt do klienta, wymiary, rzut 2D z odległościami bram, drzwi i okien w cm oraz link, który otwiera ten sam garaż w 3D. Zapytanie przychodzi na e-mail. W pakiecie Pro może też trafiać do CRM albo Arkuszy Google.',
  },
  {
    question: 'Co po podwyżce cen stali?',
    answer:
      'Podajesz nowe stawki, a my zmieniamy je w konfiguratorze. W pakiecie Start jedna aktualizacja na kwartał jest w cenie, w pakiecie Pro do 2 zmian w miesiącu.',
  },
  {
    question: 'Czy mogę ukryć dokładne ceny przed konkurencją?',
    answer:
      'Tak. Możesz pokazać dokładną cenę, same widełki albo przycisk zapytania bez żadnej kwoty. Pełną opcję ukrytego cennika ma pakiet Pro.',
  },
  {
    question: 'Jak działa pakiet z reklamami Google i Meta?',
    answer:
      'Wdrażamy konfigurator Pro, a potem prowadzimy reklamy, które kierują klientów prosto do niego. Ustawiamy je pod wysłane zapytania i wartość garażu, a nie pod same kliknięcia. Budżet reklamowy płacisz bezpośrednio do Google i Meta, a od nas dostajesz raport z liczbą i kosztem zapytań.',
  },
  {
    question: 'Informacje techniczne (dla Twojego informatyka lub agencji)',
    answer:
      'WordPress: wtyczka .zip ze shortcode, działa w Elementorze, Gutenbergu, Divi i Bricks. Inne strony: jeden plik skryptu i element HTML, a zapytania odbiera wskazany adres. Konfigurator działa w Shadow DOM, bez iframe, więc nie miesza się ze stylami strony. Zdarzenia trafiają do dataLayer w Twojej domenie, a skrypt ładuje się tylko na podstronie konfiguratora.',
  },
] as const;

export function FaqSection() {
  return (
    <section id="faq" className="section section-paper">
      <div className="container">
        <SectionHead kicker="PYTANIA I ODPOWIEDZI" title="Najczęstsze pytania przed wdrożeniem" isCentered />
        <div className="faq">
          {QUESTIONS.map(({ question, answer }) => (
            <details key={question}>
              <summary>
                <span>{question}</span>
                <PlusIcon />
              </summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
