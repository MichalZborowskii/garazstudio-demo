import { FINISH_CATALOG, GATE_LABELS, ROOF_LABELS, VOIVODESHIPS } from './types';
import type {
  GarageConfig,
  GateType,
  LeadMetrics,
  LeadScore,
  LeadScoreInput,
  PriceBreakdown,
  PriceItem,
} from './types';

/** Stawki orientacyjne brutto w zł. Do podmiany na cennik konkretnego producenta. */
const RATES = {
  baseFixed: 600,
  basePerSquareMeter: 150,
  basePerPerimeterMeter: 70,
  baseWallHeight: 2.13,
  heightPerWallSquareMeter: 75,
  gableFixed: 300,
  gablePerSquareMeter: 22,
  rightFixed: 200,
  hiddenFixed: 600,
  hiddenPerPerimeterMeter: 65,
  tilePerSquareMeter: 28,
  woodPerSquareMeter: 42,
  closedProfilePerSquareMeter: 38,
  doubleLeafFixed: 350,
  doubleLeafPerSquareMeter: 60,
  upAndOverFixed: 550,
  upAndOverPerSquareMeter: 115,
  sectionalFixed: 1200,
  sectionalPerSquareMeter: 330,
  automationPerGate: 1250,
  carportFixed: 600,
  carportPerSquareMeter: 190,
  carportBackWallPerMeter: 320,
  sideDoor: 750,
  window: 420,
  guttersPerMeter: 55,
  antiCondensationPerSquareMeter: 22,
  pvPerSquareMeter: 34,
} as const;

const roundTo = (value: number, step: number): number => Math.round(value / step) * step;

function gatePrice(type: GateType, area: number): number {
  switch (type) {
    case 'doubleLeaf':
      return RATES.doubleLeafFixed + area * RATES.doubleLeafPerSquareMeter;
    case 'upAndOver':
      return RATES.upAndOverFixed + area * RATES.upAndOverPerSquareMeter;
    case 'sectional':
      return RATES.sectionalFixed + area * RATES.sectionalPerSquareMeter;
  }
}

function gutterLength(config: GarageConfig, roofWidth: number): number {
  if (config.roofType === 'gable') return 2 * config.length;
  if (config.roofType === 'right') return config.length;
  return roofWidth;
}

export function calculatePrice(config: GarageConfig): PriceBreakdown {
  const { width, length, wallHeight, gateCount } = config;
  const area = width * length;
  const perimeter = 2 * (width + length);
  const hasCarport = config.carportSide !== 'none';
  const carportArea = hasCarport ? config.carportWidth * length : 0;
  const roofWidth = width + (hasCarport ? config.carportWidth : 0);
  const roofArea = area + carportArea;
  const gateArea = config.gateWidth * config.gateHeight;

  const items: PriceItem[] = [];
  const add = (id: string, label: string, amount: number): void => {
    const rounded = roundTo(amount, 10);
    if (rounded > 0) items.push({ id, label, amount: rounded });
  };

  add(
    'base',
    'Konstrukcja i poszycie bazowe',
    RATES.baseFixed + area * RATES.basePerSquareMeter + perimeter * RATES.basePerPerimeterMeter,
  );
  add(
    'height',
    'Dopłata za wysokość',
    (wallHeight - RATES.baseWallHeight) * perimeter * RATES.heightPerWallSquareMeter,
  );

  let roof = 0;
  if (config.roofType === 'gable') roof += RATES.gableFixed + roofArea * RATES.gablePerSquareMeter;
  if (config.roofType === 'right') roof += RATES.rightFixed;
  if (config.roofType === 'hidden') {
    roof += RATES.hiddenFixed + 2 * (roofWidth + length) * RATES.hiddenPerPerimeterMeter;
  }
  if (config.roofCover === 'tile') roof += roofArea * RATES.tilePerSquareMeter;
  const coverLabel = config.roofCover === 'tile' ? 'blachodachówka' : 'blacha trapezowa';
  add('roof', `Typ i pokrycie dachu (${ROOF_LABELS[config.roofType].toLowerCase()}, ${coverLabel})`, roof);

  let woodArea = 0;
  if (FINISH_CATALOG[config.wallFinish].isWood) woodArea += perimeter * wallHeight;
  if (FINISH_CATALOG[config.roofFinish].isWood) woodArea += roofArea;
  if (FINISH_CATALOG[config.gateFinish].isWood) woodArea += gateArea * gateCount;
  if (FINISH_CATALOG[config.trimFinish].isWood) woodArea += perimeter * 0.3;
  add('wood', 'Blacha drewnopodobna', woodArea * RATES.woodPerSquareMeter);

  if (config.structureType === 'closedGalvanized') {
    add(
      'structure',
      'Konstrukcja z profilu zamkniętego ocynkowanego',
      roofArea * RATES.closedProfilePerSquareMeter,
    );
  }

  const gateLabel = GATE_LABELS[config.gateType].toLowerCase();
  add('gates', `Bramy (${gateCount} szt., ${gateLabel})`, gateCount * gatePrice(config.gateType, gateArea));
  if (config.hasAutomation) {
    add('automation', 'Automatyka bramy (2 piloty)', gateCount * RATES.automationPerGate);
  }

  if (hasCarport) {
    add(
      'carport',
      `Wiata boczna (${config.carportWidth} m)`,
      RATES.carportFixed + carportArea * RATES.carportPerSquareMeter,
    );
    if (config.carportBackWall) {
      add('carportBackWall', 'Ścianka ażurowa wiaty', config.carportWidth * RATES.carportBackWallPerMeter);
    }
  }

  if (config.hasSideDoor) add('sideDoor', 'Drzwi boczne', RATES.sideDoor);
  if (config.hasWindow) add('window', 'Okno uchylne', RATES.window);
  if (config.hasGutters) {
    add('gutters', 'Rynny i rury spustowe', gutterLength(config, roofWidth) * RATES.guttersPerMeter);
  }
  if (config.hasAntiCondensation) {
    add('antiCondensation', 'Filc antykondensacyjny', roofArea * RATES.antiCondensationPerSquareMeter);
  }
  if (config.hasPvReinforcement) {
    add('pv', 'Wzmocnienie pod PV', roofArea * RATES.pvPerSquareMeter);
  }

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
    rangeLow: roundTo(totalGross * 0.95, 100),
    rangeHigh: roundTo(totalGross * 1.05, 100),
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
