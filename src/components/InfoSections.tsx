import type { ReactNode } from 'react';
import { PlusIcon, PriceIcon, PrintIcon, RecipientIcon, RulerIcon } from './Icons';
import { SectionHead } from './SectionHead';

const STEPS = [
  {
    title: 'Skonfiguruj bryłę i cenę',
    text: 'Ustaw wymiary, dach, przetłoczenia, bramy i wiatę. Wycena brutto wraz z transportem przelicza się od razu po każdej zmianie.',
  },
  {
    title: 'Przymierz na zdjęciu działki',
    text: 'Wgraj zdjęcie podjazdu albo trawnika i ustaw swój model 3D. Dopasujesz skalę, kąt oraz światło bez wysyłania pliku na serwer.',
  },
  {
    title: 'Wyślij do wybranej firmy',
    text: 'Wypełnij krótki formularz i sam wybierz jednego producenta. Otrzymasz czytelną kartę projektu do druku lub zapisu jako PDF.',
  },
] as const;

export function StepsSection() {
  return (
    <section id="jak-to-dziala" className="container section">
      <SectionHead title="Jak to działa" lead="Trzy kroki od pierwszego wymiaru do rozmowy z producentem." />
      <ol className="steps">
        {STEPS.map(({ title, text }, index) => (
          <li key={title} className="card">
            <span className="step-number">{`0${index + 1}`}</span>
            <h3>{title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

const QUOTE_ITEMS: readonly { icon: ReactNode; title: string; text: string }[] = [
  {
    icon: <RulerIcon />,
    title: 'Pełne wymiary i otwory',
    text: 'Szerokość, długość i wysokość ściany, typ dachu oraz rozmiar i położenie bram, drzwi i okna.',
  },
  {
    icon: <PriceIcon />,
    title: 'Orientacyjne widełki brutto',
    text: 'Cena od i do z rozbiciem na konstrukcję, bramy, dodatki oraz transport do Twojego województwa.',
  },
  {
    icon: <PrintIcon />,
    title: 'Karta projektu do druku (PDF)',
    text: 'Jedna strona A4 z widokiem garażu, specyfikacją i ceną. Pokażesz ją rodzinie albo wykonawcy.',
  },
  {
    icon: <RecipientIcon />,
    title: 'Jeden odbiorca bez spamu',
    text: 'Zapytanie dostaje tylko firma, którą wskażesz w formularzu. Nie rozsyłamy go do innych producentów.',
  },
];

export function QuoteSection() {
  return (
    <section id="specyfikacja" className="container section">
      <SectionHead title="Co dostajesz w wycenie" lead="Komplet danych, z którym producent może od razu policzyć ofertę." />
      <ul className="quote-items">
        {QUOTE_ITEMS.map(({ icon, title, text }) => (
          <li key={title} className="card">
            {icon}
            <h3>{title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

const QUESTIONS = [
  {
    question: 'Czy cena z konfiguratora jest wiążącą ofertą?',
    answer:
      'Nie. To orientacyjne widełki brutto, które pomagają zaplanować budżet. Ostateczną cenę podaje producent, gdy sprawdzi projekt, podłoże i dojazd do działki.',
  },
  {
    question: 'Co dzieje się ze zdjęciem mojej działki?',
    answer:
      'Zdjęcie zostaje w Twojej przeglądarce i nie trafia na żaden serwer. Znika po odświeżeniu albo zamknięciu strony, a gotowy obraz możesz pobrać jako plik PNG.',
  },
  {
    question: 'Czy muszę podawać numer telefonu, żeby zobaczyć cenę?',
    answer:
      'Nie. Cena, jej rozbicie i przymiarka na zdjęciu działają bez podawania danych. O numer pytamy dopiero wtedy, gdy chcesz dostać ofertę od producenta.',
  },
  {
    question: 'Czy garaż blaszany wymaga pozwolenia na budowę?',
    answer:
      'Wolnostojący garaż o powierzchni zabudowy do 35 m2 zwykle wystarczy zgłosić. Liczą się też plan miejscowy, odległość od granicy i liczba budynków na działce, dlatego szczegóły potwierdź w urzędzie.',
  },
  {
    question: 'Jak przygotować podłoże przed montażem?',
    answer:
      'Podłoże musi być równe, twarde i wypoziomowane. Najczęściej jest to płyta betonowa, kostka albo bloczki pod ramą. Wymagania dla konkretnego modelu poda producent przed montażem.',
  },
  {
    question: 'Kto otrzymuje moje dane po wysłaniu formularza?',
    answer:
      'Docelowo tylko jeden producent, którego sam wybierzesz. To wersja pokazowa, więc teraz formularz działa lokalnie i nie wysyła danych nikomu.',
  },
] as const;

export function FaqSection() {
  return (
    <section id="pytania" className="container section">
      <SectionHead title="Najczęstsze pytania" />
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
    </section>
  );
}
