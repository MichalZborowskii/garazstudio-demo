import { formatCompact, formatDecimal, formatMeters, formatPln, formatPrice, formatRange } from './format';
import { isGableRoof, toCm } from './geometry';
import {
  CARPORT_FILL_LABELS,
  FINISH_CATALOG,
  FRAME_COLOR_LABELS,
  GATE_LABELS,
  RIB_WIDTH_LABELS,
  ROOF_COVER_LABELS,
  ROOF_LABELS,
  VOIVODESHIPS,
  WALL_LABELS,
  WALL_NAMES,
} from './types';
import type {
  AllWallSide,
  CladdingFinish,
  GarageConfig,
  GateItem,
  OpeningItem,
  PriceBreakdown,
  PriceMode,
} from './types';

/** Brama, drzwi albo okno z oznaczeniem wspólnym dla rzutu, tabeli, ceny i maila. */
export interface PlanItem {
  id: string;
  /** Oznaczenie na rzucie, np. "B1", "D2", "O3". */
  symbol: string;
  name: string;
  wall: AllWallSide;
  wallLabel: string;
  /** Szerokość x wysokość w centymetrach. */
  size: string;
  offsetCm: number;
  details: string;
}

const lower = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);

export function finishName(finish: CladdingFinish): string {
  const { name, code } = FINISH_CATALOG[finish];
  return `${name} (${code})`;
}

const sizeInCm = ({ width, height }: { width: number; height: number }): string => `${toCm(width)} x ${toCm(height)}`;

function gateDetails(gate: GateItem): string {
  return [
    lower(GATE_LABELS[gate.type]),
    lower(FINISH_CATALOG[gate.finish].name),
    gate.hasAutomation && 'automatyka',
    gate.hasWicket && 'furtka w bramie',
    gate.hasGlazing && 'rząd okienek',
  ]
    .filter((entry) => entry !== false)
    .join(', ');
}

function openingDetails(opening: OpeningItem): string {
  if (opening.kind === 'door') {
    const finish = opening.finish ? `, ${lower(FINISH_CATALOG[opening.finish].name)}` : '';
    return `zawiasy ${opening.hinge === 'right' ? 'z prawej' : 'z lewej'}${finish}`;
  }
  const kind = opening.windowVariant === 'fix50x150' ? 'FIX (nieotwierane)' : 'uchylne';
  return `${kind}, rama: ${lower(FRAME_COLOR_LABELS[opening.frameColor ?? 'anthracite'])}`;
}

export function listPlanItems(config: GarageConfig): PlanItem[] {
  const gates = config.gates.map((gate, index): PlanItem => ({
    id: gate.id,
    symbol: `B${index + 1}`,
    name: `Brama ${index + 1}`,
    wall: 'front',
    wallLabel: WALL_LABELS.front,
    size: sizeInCm(gate),
    offsetCm: toCm(gate.offsetM),
    details: gateDetails(gate),
  }));
  const counts = { door: 0, window: 0 };
  const openings = config.openings.map((opening): PlanItem => {
    const index = ++counts[opening.kind];
    const isDoor = opening.kind === 'door';
    return {
      id: opening.id,
      symbol: `${isDoor ? 'D' : 'O'}${index}`,
      name: `${isDoor ? 'Drzwi' : 'Okno'} ${index}`,
      wall: opening.wall,
      wallLabel: WALL_LABELS[opening.wall],
      size: sizeInCm(opening),
      offsetCm: toCm(opening.offsetM),
      details: openingDetails(opening),
    };
  });
  return [...gates, ...openings];
}

/** "2 x uchylna" albo "segmentowa, uchylna", gdy bramy są różne. */
export function summarizeGates(gates: readonly GateItem[]): string {
  const types = [...new Set(gates.map((gate) => lower(GATE_LABELS[gate.type])))];
  return types.length === 1 ? `${gates.length} x ${types[0]}` : types.join(', ');
}

export function describeCarport(config: GarageConfig): string {
  if (config.carportSide === 'none') return 'brak';
  const side = config.carportSide === 'left' ? 'z lewej' : 'z prawej';
  const fills = (
    [
      ['przód', config.carportFrontWall],
      ['bok', config.carportSideWall],
      ['tył', config.carportBackWall],
    ] as const
  ).map(([wall, fill]) => `${wall}: ${lower(CARPORT_FILL_LABELS[fill])}`);
  return `${config.carportWidth} m, ${side} (${fills.join(', ')})`;
}

/** Pełna specyfikacja w wierszach: mail do handlowca i karta do druku. */
export function describeConfig(config: GarageConfig): readonly (readonly [string, string])[] {
  const extras = [
    config.hasAnchoring && 'kotwiczenie do podłoża',
    config.hasGutters && 'rynny',
    config.hasAntiCondensation && 'filc antykondensacyjny',
    config.hasPvReinforcement && 'wzmocnienie pod PV',
  ].filter((entry) => entry !== false);
  const rise = isGableRoof(config.roofType) ? `, szczyt ${formatMeters(config.gableRise, 2)}` : '';
  const ribs = `${config.ribDirection === 'horizontal' ? 'poziome' : 'pionowe'}, ${lower(RIB_WIDTH_LABELS[config.ribWidth])}`;
  return [
    [
      'Wymiary',
      `${formatCompact(config.width)} x ${formatCompact(config.length)} m, ściana ${formatDecimal(config.wallHeight, 2)} m`,
    ],
    ['Dach', `${ROOF_LABELS[config.roofType]}${rise}, ${lower(ROOF_COVER_LABELS[config.roofCover])}`],
    ['Ściany', `${finishName(config.wallFinish)}, przetłoczenia ${ribs}`],
    ['Kolor dachu', finishName(config.roofFinish)],
    ['Kolor obróbek', finishName(config.trimFinish)],
    ...listPlanItems(config).map(
      (item): readonly [string, string] => [
        item.name,
        `${item.size} cm, ${item.details}. Ściana ${WALL_NAMES[item.wall]}, ${item.offsetCm} cm od lewego narożnika`,
      ],
    ),
    ['Konstrukcja', config.structureType === 'standard' ? 'standardowa' : 'profil zamknięty ocynkowany'],
    ['Wiata', describeCarport(config)],
    ['Dodatki', extras.length > 0 ? extras.join(', ') : 'brak'],
    ['Dostawa', VOIVODESHIPS.find((v) => v.id === config.voivodeship)?.name ?? ''],
  ];
}

/** Cena w mailu do handlowca. Tryb `hidden` nie podaje żadnej kwoty. */
export function describePrice(price: PriceBreakdown, mode: PriceMode): readonly (readonly [string, string])[] {
  if (mode === 'hidden') return [['Cena', formatPrice(price, 'hidden')]];
  const range = mode === 'range' ? ` (widełki ${formatRange(price.rangeLow, price.rangeHigh)})` : '';
  return [
    ['Konstrukcja z dodatkami', formatPln(price.subtotalGross)],
    ['Transport', formatPln(price.transportGross)],
    ['Cena brutto', `${formatPln(price.totalGross)}${range}`],
  ];
}
