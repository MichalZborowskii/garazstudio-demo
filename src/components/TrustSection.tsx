import { SectionHead } from './SectionHead';

const QUOTES = [
  {
    tone: 'accent',
    text: 'Polecam - jakość leadów znacznie wzrosła po wdrożeniu kalkulatora.',
    author: 'Klient B2B',
    context: 'Wdrożenie kalkulatora wycen',
  },
  {
    tone: 'positive',
    text: 'Na początku byłem sceptyczny, ale po wdrożeniu znacznie się poprawiło.',
    author: 'Właściciel firmy',
    context: 'Branża produkcyjna',
  },
  {
    tone: 'navy',
    text: 'Pełną współpracę wraz z reklamami oceniam na plus.',
    author: 'Klient B2B',
    context: 'Kalkulator + kampanie Ads',
  },
] as const;

export function TrustSection() {
  return (
    <section id="opinie" className="section section-paper">
      <div className="container">
        <SectionHead kicker="OPINIE Z WDROŻEŃ" title="Co mówią firmy po wdrożeniu kalkulatorów i reklam" />
        <div className="quotes">
          {QUOTES.map(({ tone, text, author, context }) => (
            <figure key={text} className="card quote" data-tone={tone}>
              <blockquote>"{text}"</blockquote>
              <figcaption>
                <b>{author}</b>
                <span>{context}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
