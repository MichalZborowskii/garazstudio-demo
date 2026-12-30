import { useState } from 'react';
import { formatCompact, formatNumber, formatPln } from '../engine/format';
import { FIRST_YEAR_NET, ROI_LIMITS, estimateRoi } from '../engine/roi';
import { CheckIcon } from './Icons';
import { START_MONTHLY_NET, START_SETUP_NET } from './plans';
import { Slider } from './ui';

const GUARANTEES = [
  {
    title: 'Najpierw podgląd, potem decyzja',
    text: 'Przygotujemy podgląd konfiguratora na 3 przykładach z Twojego cennika. Płacisz dopiero, gdy zaakceptujesz efekt.',
  },
  {
    title: 'Bez rocznych umów',
    text: 'Stały abonament miesięczny z 30-dniowym wypowiedzeniem. Zero kar umownych i ukrytych opłat.',
  },
  {
    title: '100% własności zapytań',
    text: 'Każdy kontakt trafia wyłącznie do Twojej firmy, na Twój e-mail, a w pakiecie Pro także do CRM.',
  },
] as const;

interface RangeFieldProps {
  label: string;
  value: number;
  limits: { min: number; max: number; step: number };
  format: (value: number) => string;
  onChange: (value: number) => void;
}

/** Suwak z podpisanymi końcami skali. */
function RangeField({ label, value, limits: { min, max, step }, format, onChange }: RangeFieldProps) {
  return (
    <div>
      <Slider label={label} value={value} min={min} max={max} step={step} format={format} onChange={onChange} />
      <div className="roi-scale mono" aria-hidden="true">
        <span>{format(min)}</span>
        <span>{format(max)}</span>
      </div>
    </div>
  );
}

interface RoiCalculatorSectionProps {
  onOrder: () => void;
}

export function RoiCalculatorSection({ onOrder }: RoiCalculatorSectionProps) {
  const [visits, setVisits] = useState<number>(ROI_LIMITS.visits.initial);
  const [margin, setMargin] = useState<number>(ROI_LIMITS.margin.initial);
  const { extraInquiries, extraProfit, garagesToPayBack } = estimateRoi(visits, margin);
  const garages = garagesToPayBack === 1 ? 'dodatkowym garażu' : 'dodatkowych garażach';

  return (
    <section id="zwrot" className="section">
      <div className="container">
        <div className="split">
          <div className="split-text roi-text">
            <p className="kicker mono">SYMULACJA ZWROTU</p>
            <h2>Sprawdź, przy ilu garażach konfigurator zwraca się z nadwyżką</h2>
            <div className="roi-fields">
              <RangeField
                label="Odwiedzający stronę miesięcznie"
                value={visits}
                limits={ROI_LIMITS.visits}
                format={formatNumber}
                onChange={setVisits}
              />
              <RangeField
                label="Średni zysk (marża) na 1 garażu"
                value={margin}
                limits={ROI_LIMITS.margin}
                format={formatPln}
                onChange={setMargin}
              />
            </div>
            <p className="hint">
              Szacunek przy wzroście konwersji o 30% (z 1,5% do 1,95%) i zamknięciu 15% zapytań. To symulacja, a nie
              gwarancja wyniku.
            </p>
          </div>
          <div className="dark roi-panel">
            <dl className="roi-results">
              <div>
                <dt>Dodatkowe zapytania / mies.</dt>
                <dd>+{formatCompact(extraInquiries)}</dd>
              </div>
              <div className="roi-profit">
                <dt>Szacunkowy dodatkowy zysk / mies.</dt>
                <dd>+{formatPln(extraProfit)}</dd>
              </div>
              <div>
                <dt>Abonament Start</dt>
                <dd>
                  {formatPln(START_MONTHLY_NET)} <small>netto/mies.</small>
                  <small className="roi-setup">(+ {formatPln(START_SETUP_NET)} wdrożenie jednorazowo)</small>
                </dd>
              </div>
            </dl>
            <p className="roi-summary" aria-live="polite">
              W 1. roku ({formatPln(FIRST_YEAR_NET)} netto): zwraca się po ok. {garagesToPayBack} {garages}
            </p>
            <button type="button" className="button button-light" onClick={onOrder}>
              Pokaż na moim cenniku
            </button>
          </div>
        </div>
        <div className="guarantees">
          <h3>Zero ryzyka na start</h3>
          <ul>
            {GUARANTEES.map(({ title, text }) => (
              <li key={title}>
                <span className="check-mark">
                  <CheckIcon />
                </span>
                <div>
                  <h4>{title}</h4>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
