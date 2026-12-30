import { summarizeGates } from '../engine/describe';
import { formatCompact, formatPrice } from '../engine/format';
import { calculatePrice } from '../engine/pricing';
import type { TenantConfig } from '../engine/tenantConfig';
import { FINISH_CATALOG, ROOF_LABELS, SAMPLE_PRESETS } from '../engine/types';
import type { GarageConfig, SamplePreset } from '../engine/types';
import { BeforeAfterSlider } from './BeforeAfterSlider';
import { SectionHead } from './SectionHead';

interface ExamplesSectionProps {
  tenant: TenantConfig;
  onLoadPreset: (preset: SamplePreset) => void;
}

function describe(config: GarageConfig, tenant: TenantConfig): readonly (readonly [string, string])[] {
  const price = calculatePrice(config, tenant);
  const carport = config.carportSide === 'none' ? 'brak' : `${config.carportWidth} m`;
  return [
    ['Wymiary', `${formatCompact(config.width)} x ${formatCompact(config.length)} m`],
    ['Dach', ROOF_LABELS[config.roofType]],
    ['Ściany', FINISH_CATALOG[config.wallFinish].name],
    ['Bramy', summarizeGates(config.gates)],
    ['Wiata', carport],
    ['Cena brutto', formatPrice(price, tenant.priceMode)],
  ];
}

export function ExamplesSection({ tenant, onLoadPreset }: ExamplesSectionProps) {
  return (
    <section id="przyklady" className="section section-paper">
      <div className="container">
        <SectionHead
          kicker="EFEKT NA DZIAŁCE"
          title="Przykładowe układy do przetestowania"
          lead="Wizualizacje poglądowe. Przesuń suwak przed i po, wczytaj układ do konfiguratora i dodaj własne bramy, drzwi albo okna."
        />
        <div className="cards">
          {SAMPLE_PRESETS.map((preset) => (
            <article key={preset.id} className="card example">
              <BeforeAfterSlider beforeSrc={preset.beforeSrc} afterSrc={preset.afterSrc} subject={preset.title} />
              <h3>{preset.title}</h3>
              <p>{preset.description}</p>
              <dl className="specs mono">
                {describe(preset.config, tenant).map(([term, value]) => (
                  <div key={term}>
                    <dt>{term}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <button type="button" className="button card-cta" onClick={() => onLoadPreset(preset)}>
                Otwórz ten garaż w konfiguratorze
              </button>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
