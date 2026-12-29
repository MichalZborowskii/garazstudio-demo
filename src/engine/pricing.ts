import { listPlanItems } from './describe';
import { formatCompact, formatMeters } from './format';
import { isGableRoof } from './geometry';
import type { TenantConfig } from './tenantConfig';
import { FINISH_CATALOG, GATE_LABELS, ROOF_COVER_LABELS, ROOF_LABELS, VOIVODESHIPS } from './types';
import type {
  CarportWallFill,
  GarageConfig,
  GateItem,
  LeadMetrics,
  LeadPrice,
  LeadScore,
  LeadScoreInput,
  PriceBreakdown,
  PriceItem,
  PriceMode,
} from './types';

/** Stawki orientacyjne brutto w zł. Producent nadpisuje je w `TenantConfig.pricing.rates`. */
export const DEFAULT_RATES = {
  baseFixed: 600,
  basePerSquareMeter: 150,
  basePerPerimeterMeter: 70,
  baseWallHeight: 2.13,
  heightPerWallSquareMeter: 75,
  gableFixed: 300,
  gablePerSquareMeter: 22,
  /** Wysokość szczytu zawarta w cenie dachu dwuspadowego, w metrach. */
  gableRiseIncluded: 0.55,
  gableRisePerSquareMeter: 18,
  sideSlopeFixed: 200,
  hiddenFixed: 600,
  hiddenPerPerimeterMeter: 65,
  tilePerSquareMeter: 28,
  standingSeamPerSquareMeter: 62,
  woodPerSquareMeter: 42,
  wideRibPerSquareMeter: 0,
  closedProfilePerSquareMeter: 38,
  doubleLeafFixed: 350,
  doubleLeafPerSquareMeter: 60,
  upAndOverFixed: 550,
  upAndOverPerSquareMeter: 115,
  sectionalFixed: 1200,
  sectionalPerSquareMeter: 330,
  automationPerGate: 1250,
  wicketPerGate: 480,
  glazingPerGate: 650,
  carportFixed: 600,
  carportPerSquareMeter: 190,
  carportSlatsPerSquareMeter: 140,
  carportSolidPerSquareMeter: 165,
  door90: 750,
  door100: 820,
  windowTilt80x60: 390,
  windowTilt100x60: 450,
  windowFix50x150: 520,
  anchoringFixed: 200,
  anchoringPerPerimeterMeter: 14,
  guttersPerMeter: 55,
  antiCondensationPerSquareMeter: 22,
  pvPerSquareMeter: 34,
};

export type PriceRates = typeof DEFAULT_RATES;

const roundTo = (value: number, step: number): number => Math.round(value / step) * step;

function gatePrice({ type, width, height }: GateItem, rates: PriceRates): number {
  const area = width * height;
  switch (type) {
    case 'doubleLeaf':
      return rates.doubleLeafFixed + area * rates.doubleLeafPerSquareMeter;
    case 'upAndOver':
      return rates.upAndOverFixed + area * rates.upAndOverPerSquareMeter;
    case 'sectional':
      return rates.sectionalFixed + area * rates.sectionalPerSquareMeter;
  }
}

function openingPrice(opening: GarageConfig['openings'][number], rates: PriceRates): number {
  if (opening.kind === 'door') return opening.width >= 1 ? rates.door100 : rates.door90;
  switch (opening.windowVariant) {
    case 'tilt100x60':
      return rates.windowTilt100x60;
    case 'fix50x150':
      return rates.windowFix50x150;
    default:
      return rates.windowTilt80x60;
  }
}

/** Łączna długość okapów, na których wiszą rynny. */
function gutterLength(config: GarageConfig, roofWidth: number): number {
  switch (config.roofType) {
    case 'gable':
      return 2 * config.length;
    case 'gableFrontBack':
      return 2 * roofWidth;
    case 'left':
    case 'right':
      return config.length;
    case 'hidden':
    case 'rear':
    case 'front':
      return roofWidth;
  }
}

interface MatrixEntry {
  width: number;
  length: number;
  price: number;
}

function parseMatrix(matrix: Record<string, number> = {}): MatrixEntry[] {
  return Object.entries(matrix).flatMap(([key, price]) => {
    const match = /^\s*(\d+(?:[.,]\d+)?)\s*[x\u00d7]\s*(\d+(?:[.,]\d+)?)\s*$/i.exec(key);
    if (!match || !Number.isFinite(price) || price <= 0) return [];
    const [width, length] = [match[1]!, match[2]!].map((part) => Number(part.replace(',', '.')));
    return width && length ? [{ width, length, price }] : [];
  });
}

const sizeLabel = ({ width, length }: { width: number; length: number }): string =>
  `${formatCompact(width)} x ${formatCompact(length)} m`;

/**
 * Cena bazowa z tabeli producenta. Bez dokładnego rozmiaru bierzemy najtańszy, w którym garaż
 * się mieści. Większy od całej tabeli przeliczamy proporcjonalnie po metrach kwadratowych.
 */
function matrixBase(entries: readonly MatrixEntry[], width: number, length: number): { label: string; amount: number } {
  const label = 'Garaż bazowy wg cennika';
  const exact = entries.find((entry) => entry.width === width && entry.length === length);
  if (exact) return { label: `${label} (${sizeLabel(exact)})`, amount: exact.price };

  const cheapestCovering = (w: number, l: number): MatrixEntry | undefined =>
    entries
      .filter((entry) => entry.width >= w && entry.length >= l)
      .sort((a, b) => a.price - b.price || a.width * a.length - b.width * b.length)[0];
  const covering = cheapestCovering(width, length);
  if (covering) return { label: `${label} (rozmiar ${sizeLabel(covering)})`, amount: covering.price };

  const largest = entries.reduce((best, entry) => (entry.width * entry.length > best.width * best.length ? entry : best));
  const cappedWidth = Math.min(width, Math.max(...entries.map((entry) => entry.width)));
  const cappedLength = Math.min(length, Math.max(...entries.map((entry) => entry.length)));
  const inTable = cheapestCovering(cappedWidth, cappedLength);
  const source = inTable ?? largest;
  const sourceArea = inTable ? cappedWidth * cappedLength : largest.width * largest.length;
  return {
    label: `${label} (przeliczenie z ${sizeLabel(source)})`,
    amount: source.price * Math.max(1, (width * length) / sourceArea),
  };
}

const FILL_NAMES: Record<Exclude<CarportWallFill, 'open'>, string> = { slats: 'ażurowa', solid: 'pełna' };

export function calculatePrice(config: GarageConfig, tenant?: Pick<TenantConfig, 'pricing'>): PriceBreakdown {
  const pricing = tenant?.pricing;
  const rates: PriceRates = { ...DEFAULT_RATES, ...pricing?.rates };
  const { width, length, wallHeight, roofType, roofCover } = config;
  const area = width * length;
  const perimeter = 2 * (width + length);
  const hasCarport = config.carportSide !== 'none';
  const carportArea = hasCarport ? config.carportWidth * length : 0;
  const roofWidth = width + (hasCarport ? config.carportWidth : 0);
  const roofArea = area + carportArea;

  const items: PriceItem[] = [];
  const add = (id: string, label: string, amount: number): void => {
    const rounded = roundTo(amount, 10);
    if (rounded > 0) items.push({ id, label, amount: rounded });
  };

  const matrix = pricing?.mode === 'matrix' ? parseMatrix(pricing.matrix) : [];
  if (matrix.length > 0) {
    const base = matrixBase(matrix, width, length);
    add('base', base.label, base.amount);
  } else {
    add(
      'base',
      'Konstrukcja i poszycie bazowe',
      rates.baseFixed + area * rates.basePerSquareMeter + perimeter * rates.basePerPerimeterMeter,
    );
  }
  add('height', 'Dopłata za wysokość', (wallHeight - rates.baseWallHeight) * perimeter * rates.heightPerWallSquareMeter);

  let roof = 0;
  if (isGableRoof(roofType)) roof += rates.gableFixed + roofArea * rates.gablePerSquareMeter;
  if (roofType === 'left' || roofType === 'right') roof += rates.sideSlopeFixed;
  if (roofType === 'hidden') roof += rates.hiddenFixed + 2 * (roofWidth + length) * rates.hiddenPerPerimeterMeter;
  if (roofCover === 'tile') roof += roofArea * rates.tilePerSquareMeter;
  if (roofCover === 'standingSeam') roof += roofArea * rates.standingSeamPerSquareMeter;
  add('roof', `Dach: ${ROOF_LABELS[roofType].toLowerCase()}, ${ROOF_COVER_LABELS[roofCover].toLowerCase()}`, roof);
  if (isGableRoof(roofType)) {
    add(
      'gableRise',
      `Podwyższony szczyt (${formatMeters(config.gableRise, 2)})`,
      (config.gableRise - rates.gableRiseIncluded) * roofArea * rates.gableRisePerSquareMeter,
    );
  }

  const isWood = (finish: GarageConfig['wallFinish'] | undefined): boolean =>
    finish !== undefined && FINISH_CATALOG[finish].isWood;
  let woodArea = 0;
  if (isWood(config.wallFinish)) woodArea += perimeter * wallHeight;
  if (isWood(config.roofFinish)) woodArea += roofArea;
  if (isWood(config.trimFinish)) woodArea += perimeter * 0.3;
  for (const item of [...config.gates, ...config.openings]) {
    if (isWood(item.finish)) woodArea += item.width * item.height;
  }
  add('wood', 'Blacha drewnopodobna', woodArea * rates.woodPerSquareMeter);
  if (config.ribWidth === 'wide') {
    add('ribs', 'Szerokie przetłoczenia ścian', perimeter * wallHeight * rates.wideRibPerSquareMeter);
  }
  if (config.structureType === 'closedGalvanized') {
    add('structure', 'Konstrukcja z profilu zamkniętego ocynkowanego', roofArea * rates.closedProfilePerSquareMeter);
  }

  // Kolejność pozycji jest wspólna z rzutem: najpierw bramy, potem drzwi i okna.
  const planItems = listPlanItems(config);
  config.gates.forEach((gate, index) => {
    const id = `gate-${index + 1}`;
    const { name, size } = planItems[index]!;
    add(id, `${name}: ${GATE_LABELS[gate.type].toLowerCase()}, ${size} cm`, gatePrice(gate, rates));
    if (gate.hasAutomation) add(`${id}-automation`, `${name}: automatyka i 2 piloty`, rates.automationPerGate);
    if (gate.hasWicket) add(`${id}-wicket`, `${name}: furtka w skrzydle`, rates.wicketPerGate);
    if (gate.hasGlazing) add(`${id}-glazing`, `${name}: rząd okienek`, rates.glazingPerGate);
  });
  const counts = { door: 0, window: 0 };
  config.openings.forEach((opening, index) => {
    const { name, size } = planItems[config.gates.length + index]!;
    add(`${opening.kind}-${++counts[opening.kind]}`, `${name} (${size} cm)`, openingPrice(opening, rates));
  });

  if (hasCarport) {
    add(
      'carport',
      `Wiata boczna (${config.carportWidth} m)`,
      rates.carportFixed + carportArea * rates.carportPerSquareMeter,
    );
    const walls = [
      ['carport-front', 'przednia', config.carportFrontWall, config.carportWidth],
      ['carport-side', 'boczna', config.carportSideWall, length],
      ['carport-back', 'tylna', config.carportBackWall, config.carportWidth],
    ] as const;
    for (const [id, name, fill, span] of walls) {
      if (fill === 'open') continue;
      const rate = fill === 'slats' ? rates.carportSlatsPerSquareMeter : rates.carportSolidPerSquareMeter;
      add(id, `Ściana wiaty ${name}, ${FILL_NAMES[fill]}`, span * wallHeight * rate);
    }
  }

  if (config.hasAnchoring) {
    add('anchoring', 'Kotwiczenie do podłoża', rates.anchoringFixed + perimeter * rates.anchoringPerPerimeterMeter);
  }
  if (config.hasGutters) {
    add('gutters', 'Rynny i rury spustowe', gutterLength(config, roofWidth) * rates.guttersPerMeter);
  }
  if (config.hasAntiCondensation) {
    add('antiCondensation', 'Filc antykondensacyjny', roofArea * rates.antiCondensationPerSquareMeter);
  }
  if (config.hasPvReinforcement) add('pv', 'Wzmocnienie pod PV', roofArea * rates.pvPerSquareMeter);

  const subtotalGross = items.reduce((sum, item) => sum + item.amount, 0);
  const voivodeship = VOIVODESHIPS.find((v) => v.id === config.voivodeship);
  const transportGross = voivodeship?.transportGross ?? 0;
  items.push({
    id: 'transport',
    label: `Transport (${voivodeship?.name ?? 'do ustalenia'})`,
    amount: transportGross,
  });

  const totalGross = subtotalGross + transportGross;
  return {
    items,
    subtotalGross,
    transportGross,
    totalGross,
    // Zaokrąglenie na zewnątrz: cena zawsze leży wewnątrz widełek, także przy małych kwotach.
    rangeLow: Math.floor((totalGross * 0.95) / 100) * 100,
    rangeHigh: Math.ceil((totalGross * 1.05) / 100) * 100,
  };
}

/** Cena w zapytaniu i w zdarzeniach. Tryb `hidden` nie zostawia kwot w kodzie strony. */
export function toLeadPrice(price: PriceBreakdown, mode: PriceMode): LeadPrice {
  const isHidden = mode === 'hidden';
  return {
    display_mode: mode,
    range_low: isHidden ? null : price.rangeLow,
    range_high: isHidden ? null : price.rangeHigh,
    total_gross: isHidden ? null : price.totalGross,
    currency: 'PLN',
  };
}

/** Założenia do szacunku kosztu leada z Google Search. */
export const LEAD_ASSUMPTIONS = {
  marginRateLow: 0.18,
  marginRateHigh: 0.24,
  leadShareOfMargin: 0.07,
  leadPriceMin: 60,
  leadPriceMax: 180,
  averageCpc: 1.9,
  conversionRate: 0.034,
} as const;

export function estimateLeadMetrics(totalGross: number): LeadMetrics {
  const a = LEAD_ASSUMPTIONS;
  const marginLow = roundTo(totalGross * a.marginRateLow, 10);
  const marginHigh = roundTo(totalGross * a.marginRateHigh, 10);
  const rawPrice = ((marginLow + marginHigh) / 2) * a.leadShareOfMargin;
  const exclusiveLeadPrice = Math.min(a.leadPriceMax, Math.max(a.leadPriceMin, roundTo(rawPrice, 5)));
  const estimatedCpl = Math.round(a.averageCpc / a.conversionRate);
  const ratio = exclusiveLeadPrice / estimatedCpl;

  let verdict: LeadMetrics['verdict'] = 'Nierentowny';
  let verdictDetail = 'Cena leada nie pokrywa kosztu jego pozyskania.';
  if (ratio >= 1.8) {
    verdict = 'Rentowny';
    verdictDetail = 'Cena leada co najmniej 1,8 raza wyższa od kosztu pozyskania.';
  } else if (ratio >= 1.1) {
    verdict = 'Na granicy';
    verdictDetail = 'Zostaje niewielka nadwyżka nad kosztem pozyskania.';
  }

  return {
    marginRateLow: a.marginRateLow,
    marginRateHigh: a.marginRateHigh,
    marginLow,
    marginHigh,
    exclusiveLeadPrice,
    estimatedCpl,
    verdict,
    verdictDetail,
  };
}

const TIMING_POINTS: Record<LeadScoreInput['timing'], number> = {
  within30: 30,
  months1to3: 22,
  months3to6: 12,
  browsing: 0,
};

const SITE_POINTS: Record<LeadScoreInput['siteStatus'], number> = { ready: 20, planned: 10, none: 0 };

function budgetPoints(totalGross: number): number {
  if (totalGross >= 15000) return 20;
  if (totalGross >= 9000) return 14;
  if (totalGross >= 5000) return 8;
  return 4;
}

export function calculateLeadScore(input: LeadScoreInput): LeadScore {
  const score =
    TIMING_POINTS[input.timing] +
    SITE_POINTS[input.siteStatus] +
    budgetPoints(input.totalGross) +
    (input.smsVerified ? 20 : 0) +
    (input.hasYardPhoto ? 10 : 0);
  const label = score >= 70 ? 'Gorący' : score >= 40 ? 'Ciepły' : 'Informacyjny';
  return { score, label };
}
