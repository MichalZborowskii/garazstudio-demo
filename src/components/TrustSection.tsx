import { CheckIcon } from './Icons';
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

const EXPERT_POINTS = [
  '6 lat w Google Ads i Meta Ads',
  'Bezpośredni kontakt z twórcą',
  'Konfigurator i kampanie w jednym miejscu',
] as const;

interface TrustSectionProps {
  onOrder: () => void;
}

export function TrustSection({ onOrder }: TrustSectionProps) {
  return (
    <section id="opinie" className="section section-paper">
      <div className="container">
        <SectionHead kicker="OPINIE KLIENTÓW" title="Co mówią firmy po wdrożeniu" />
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
        <div className="expert">
          <div>
            <p className="kicker mono">KTO ZA TYM STOI</p>
            <h3>Michał Zborowski</h3>
            <p className="expert-role">Specjalista Google Ads i Meta Ads</p>
            <p className="expert-bio">
              Od 6 lat prowadzę kampanie reklamowe Google Ads i Meta Ads dla firm usługowych i produkcyjnych.
              GarażStudio powstało po to, żeby ruch z reklam nie uciekał na zwykłych formularzach, tylko zamieniał się w
              konkretne zapytania do wyceny. Pracujesz bezpośrednio ze mną - bez handlowców po drodze i bez infolinii.
            </p>
          </div>
          <div className="card">
            <ul className="expert-points">
              {EXPERT_POINTS.map((point) => (
                <li key={point}>
                  <span className="check-mark">
                    <CheckIcon />
                  </span>
                  {point}
                </li>
              ))}
            </ul>
            <button type="button" className="button button-primary card-cta" onClick={onOrder}>
              Umów 15 min rozmowy
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
