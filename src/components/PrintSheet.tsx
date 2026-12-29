import { createPortal } from 'react-dom';
import { formatCompact, formatMeters, formatPln, formatRange } from '../engine/format';
import {
  FINISH_CATALOG,
  GATE_LABELS,
  ROOF_LABELS,
  VOIVODESHIPS,
  WALL_LABELS,
} from '../engine/types';
import type { GarageConfig, LeadPayload, PriceBreakdown } from '../engine/types';

interface PrintSheetProps {
  config: GarageConfig;
  price: PriceBreakdown;
  snapshot: string;
  lead: LeadPayload;
}

function finishName(config: GarageConfig, field: 'wallFinish' | 'roofFinish' | 'gateFinish' | 'trimFinish'): string {
  const { name, code } = FINISH_CATALOG[config[field]];
  return `${name} (${code})`;
}

export function describeConfig(config: GarageConfig): readonly (readonly [string, string])[] {
  const extras = [
    config.hasAutomation && 'automatyka bramy',
    config.hasSideDoor && `drzwi boczne (ściana ${WALL_LABELS[config.sideDoorWall].toLowerCase()})`,
    config.hasWindow && `okno uchylne (ściana ${WALL_LABELS[config.windowWall].toLowerCase()})`,
    config.hasGutters && 'rynny',
    config.hasAntiCondensation && 'filc antykondensacyjny',
    config.hasPvReinforcement && 'wzmocnienie pod PV',
  ].filter((entry) => entry !== false);
  const cover = config.roofCover === 'tile' ? 'blachodachówka' : 'blacha trapezowa';
  const carport =
    config.carportSide === 'none'
      ? 'brak'
      : `${config.carportWidth} m, ${config.carportSide === 'left' ? 'z lewej' : 'z prawej'}${config.carportBackWall ? ', ścianka ażurowa' : ''}`;
  return [
    ['Wymiary', `${formatCompact(config.width)} x ${formatCompact(config.length)} m, ściana ${formatMeters(config.wallHeight, 2)}`],
    ['Dach', `${ROOF_LABELS[config.roofType]}, ${cover}`],
    ['Ściany', `${finishName(config, 'wallFinish')}, przetłoczenia ${config.ribDirection === 'horizontal' ? 'poziome' : 'pionowe'}`],
    ['Kolor dachu', finishName(config, 'roofFinish')],
    ['Kolor obróbek', finishName(config, 'trimFinish')],
    [
      'Bramy',
      `${config.gateCount} x ${GATE_LABELS[config.gateType].toLowerCase()} ${formatMeters(config.gateWidth)} x ${formatMeters(config.gateHeight)}, ${finishName(config, 'gateFinish')}`,
    ],
    ['Konstrukcja', config.structureType === 'standard' ? 'standardowa' : 'profil zamknięty ocynkowany'],
    ['Wiata', carport],
    ['Dodatki', extras.length > 0 ? extras.join(', ') : 'brak'],
    ['Dostawa', VOIVODESHIPS.find((v) => v.id === config.voivodeship)?.name ?? ''],
  ];
}

/** Arkusz widoczny tylko na wydruku. Leży poza #root, który druk ukrywa. */
export function PrintSheet({ config, price, snapshot, lead }: PrintSheetProps) {
  return createPortal(
    <div className="print-sheet">
      <div className="print-head">
        <div>
          <h1>Karta konfiguracji garażu</h1>
          <p>GarażStudio, wersja demonstracyjna</p>
        </div>
        <p>
          Numer: {lead.lead_id}
          <br />
          Data: {new Date(lead.created_at).toLocaleDateString('pl-PL')}
        </p>
      </div>
      {snapshot && <img src={snapshot} alt="Widok garażu z przodu" />}
      <div className="print-columns">
        <table>
          <caption>Specyfikacja</caption>
          <tbody>
            {describeConfig(config).map(([term, value]) => (
              <tr key={term}>
                <th scope="row">{term}</th>
                <td>{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <table className="print-prices">
          <caption>Orientacyjna cena brutto</caption>
          <tbody>
            {price.items.map((item) => (
              <tr key={item.id}>
                <th scope="row">{item.label}</th>
                <td>{formatPln(item.amount)}</td>
              </tr>
            ))}
            <tr className="print-total">
              <th scope="row">Widełki</th>
              <td>{formatRange(price.rangeLow, price.rangeHigh)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="print-note">
        Wizualizacja poglądowa i cena orientacyjna. Nie stanowią oferty w rozumieniu Kodeksu cywilnego. Wybrany
        producent: {lead.recipient.name}.
      </p>
    </div>,
    document.body,
  );
}
