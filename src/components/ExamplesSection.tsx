import { formatCompact, formatRange } from '../engine/format';
import { calculatePrice } from '../engine/pricing';
import { FINISH_CATALOG, GATE_LABELS, ROOF_LABELS, SAMPLE_PRESETS } from '../engine/types';
import type { GarageConfig, SamplePreset } from '../engine/types';
import { BeforeAfterSlider } from './BeforeAfterSlider';
import { SectionHead } from './SectionHead';

interface ExamplesSectionProps {
  onLoadPreset: (preset: SamplePreset) => void;
}

function describe(config: GarageConfig): readonly (readonly [string, string])[] {
  const price = calculatePrice(config);
  const carport = config.carportSide === 'none' ? 'brak' : `${config.carportWidth} m`;
  return [
    ['Wymiary', `${formatCompact(config.width)} x ${formatCompact(config.length)} m`],
    ['Dach', ROOF_LABELS[config.roofType]],
    ['Ściany', FINISH_CATALOG[config.wallFinish].name],
    ['Brama', `${config.gateCount} x ${GATE_LABELS[config.gateType].toLowerCase()}`],
    ['Wiata', carport],
    ['Cena brutto', formatRange(price.rangeLow, price.rangeHigh)],
  ];
}

const EXAMPLES = SAMPLE_PRESETS.map((preset) => ({ preset, specs: describe(preset.config) }));

export function ExamplesSection({ onLoadPreset }: ExamplesSectionProps) {
  return (
    <section id="przyklady" className="section section-paper">
      <div className="container">
        <SectionHead
          kicker="03 / EFEKT NA DZIAŁCE"
          title="Przykładowe układy do przetestowania"
          lead="Wizualizacje poglądowe. Przesuń suwak przed i po, a potem wczytaj wybrany układ do konfiguratora 3D."
        />
        <div className="cards">
          {EXAMPLES.map(({ preset, specs }) => (
            <article key={preset.id} className="card example">
              <BeforeAfterSlider beforeSrc={preset.beforeSrc} afterSrc={preset.afterSrc} subject={preset.title} />
              <h3>{preset.title}</h3>
              <p>{preset.description}</p>
              <dl className="specs mono">
                {specs.map(([term, value]) => (
                  <div key={term}>
                    <dt>{term}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <button type="button" className="button card-cta" onClick={() => onLoadPreset(preset)}>
                Załaduj układ do demo 3D
              </button>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
