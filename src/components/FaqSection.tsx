import { PlusIcon } from './Icons';
import { SectionHead } from './SectionHead';

const QUESTIONS = [
  {
    question: 'Czy konfigurator działa na WordPressie (Elementor, Gutenberg, Divi)?',
    answer:
      'Tak. Wgrywasz wtyczkę ZIP i wklejasz shortcode [garazstudio] na wybranej podstronie. Shortcode działa w Elementorze, Gutenbergu, Divi i Bricks.',
  },
  {
    question: 'Dlaczego brak iframe ma znaczenie przy reklamach Google Ads i Meta?',
    answer:
      'Iframe z innej domeny to osobna strona wewnątrz Twojej. Domyślnie nie widzi gclid z adresu reklamy ani zgód cookies. Konfigurator bez iframe działa w Twojej domenie, więc GA4, Google Ads i Meta Pixel mierzą całą drogę od kliknięcia do zapytania.',
  },
  {
    question: 'Czy konfigurator 3D spowolni moją stronę główną?',
    answer:
      'Nie. Silnik 3D ładuje się tylko na podstronie, na której osadzisz konfigurator. Strona główna i pozostałe podstrony nie pobierają tych plików.',
  },
  {
    question: 'Jak przekazuję swój cennik i co po podwyżce cen stali?',
    answer:
      'Wysyłasz cennik w takiej formie, w jakiej go masz, a my wprowadzamy stawki do konfiguratora. Po podwyżce podajesz nowe kwoty. W pakiecie Start jedna aktualizacja na kwartał jest w cenie, w pakiecie Pro do 2 zmian w miesiącu.',
  },
  {
    question: 'Czy mogę ukryć cenę albo pokazywać tylko widełki?',
    answer:
      'Tak. Wybierasz jeden z trzech trybów: dokładna cena brutto, widełki albo samo zapytanie bez kwoty. Tryb ustawiasz parametrem w shortcode.',
  },
  {
    question: 'Ile trwa uruchomienie na mojej stronie?',
    answer:
      '5-7 dni od momentu, gdy przekażesz cennik, logo i dostęp do strony. W tym czasie wprowadzamy stawki, osadzamy konfigurator i sprawdzamy testowe zapytanie.',
  },
  {
    question: 'Czy mogę podłączyć swój CRM lub Arkusze Google i użyć własnego logo?',
    answer:
      'Tak. Własne logo jest w obu pakietach. W pakiecie Start zapytania przychodzą na e-mail, a w pakiecie Pro także przez webhook do CRM lub Arkuszy Google.',
  },
] as const;

export function FaqSection() {
  return (
    <section id="faq" className="section section-paper">
      <div className="container">
        <SectionHead kicker="05 / PYTANIA TECHNICZNE" title="Najczęstsze pytania przed wdrożeniem" isCentered />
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
