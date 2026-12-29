import { PlusIcon } from './Icons';
import { SectionHead } from './SectionHead';

const QUESTIONS = [
  {
    question: 'Czy konfigurator działa na WordPressie (Elementor, Gutenberg, Divi)?',
    answer:
      'Tak. Wgrywasz wtyczkę garazstudio-wp.zip i wklejasz shortcode [garazstudio] na wybranej podstronie. E-mail odbiorcy, cennik i tryb ceny ustawiasz w kokpicie: Ustawienia > GarażStudio.',
  },
  {
    question: 'Czy konfigurator pogryzie się z wyglądem mojego motywu?',
    answer:
      'Nie. Konfigurator działa w Shadow DOM, czyli w odizolowanej części strony. Style motywu nie zmieniają jego przycisków i pól, a jego style nie zmieniają Twojej strony. Wydruk karty PDF też jest osobnym dokumentem, bez nagłówka i stopki strony.',
  },
  {
    question: 'Dlaczego brak iframe ma znaczenie przy reklamach Google Ads i Meta?',
    answer:
      'Iframe z innej domeny to osobna strona wewnątrz Twojej. Domyślnie nie widzi gclid z adresu reklamy ani zgód cookies. Konfigurator bez iframe działa w Twojej domenie i wysyła zdarzenia do dataLayer. GA4, Google Ads i Meta Pixel podłączamy do nich w Google Tag Managerze.',
  },
  {
    question: 'Czy konfigurator 3D spowolni moją stronę główną?',
    answer:
      'Nie. Wtyczka dodaje skrypt tylko na podstronie, na której jest shortcode. Strona główna i pozostałe podstrony go nie pobierają.',
  },
  {
    question: 'Co daje rzut 2D i link do projektu?',
    answer:
      'Rzut 2D pokazuje garaż z góry, z wymiarami i odległością każdej bramy, drzwi i okna od narożnika w cm. Link otwiera dokładnie tę samą konfigurację w 3D, więc handlowiec i klient patrzą na ten sam garaż. Projekt jest zapisany w adresie, bez zakładania konta.',
  },
  {
    question: 'Jak przekazuję swój cennik i co po podwyżce cen stali?',
    answer:
      'Wysyłasz cennik w takiej formie, w jakiej go masz, a my wprowadzamy stawki albo tabelę rozmiarów. Po podwyżce podajesz nowe kwoty. W pakiecie Start jedna aktualizacja na kwartał jest w cenie, w pakiecie Pro do 2 zmian w miesiącu.',
  },
  {
    question: 'Czy mogę ukryć cenę albo pokazywać tylko widełki?',
    answer:
      'Tak. Masz trzy tryby: dokładna cena brutto, widełki albo samo zapytanie bez kwoty. W trybie ukrytym wtyczka WordPress usuwa stawki, zanim wyśle stronę do przeglądarki, więc konkurencja nie znajdzie ich w kodzie.',
  },
  {
    question: 'Ile trwa uruchomienie na mojej stronie?',
    answer:
      '5-7 dni roboczych od przekazania cennika, logo i dostępu do strony. W tym czasie wprowadzamy stawki, osadzamy konfigurator i sprawdzamy testowe zapytanie.',
  },
  {
    question: 'Czy mogę podłączyć CRM lub Arkusze Google i użyć własnego logo?',
    answer:
      'Tak, w pakiecie Pro. Logo jest na karcie PDF i w mailu z zapytaniem, a kolor firmowy w konfiguratorze. Wtyczka wysyła każde zapytanie także na podany adres webhook, np. do CRM albo przez Make do Arkuszy Google.',
  },
  {
    question: 'Czy konfigurator może sprawdzać numer telefonu kodem SMS?',
    answer:
      'Tak, jako osobny dodatek z Twoją bramką SMS. Nie jest częścią pakietów. W demo ten krok działa pokazowo, z kodem 1234.',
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
