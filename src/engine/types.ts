export type RoofType = 'rear' | 'gable' | 'right' | 'hidden';
export type GateType = 'sectional' | 'upAndOver' | 'doubleLeaf';
export type RibDirection = 'horizontal' | 'vertical';
export type CarportSide = 'none' | 'left' | 'right';
export type WallSide = 'left' | 'right' | 'back';
export type GroundStyle = 'paving' | 'concrete' | 'grass';
export type CladdingFinish =
  | 'ral7016'
  | 'ral9005'
  | 'ral8017'
  | 'ral9010'
  | 'ral7024'
  | 'ral6005'
  | 'goldenOak'
  | 'walnut';
export type RoofCover = 'trapez' | 'tile';
export type StructureType = 'standard' | 'closedGalvanized';

export type VoivodeshipId =
  | 'dolnoslaskie'
  | 'kujawsko-pomorskie'
  | 'lubelskie'
  | 'lubuskie'
  | 'lodzkie'
  | 'malopolskie'
  | 'mazowieckie'
  | 'opolskie'
  | 'podkarpackie'
  | 'podlaskie'
  | 'pomorskie'
  | 'slaskie'
  | 'swietokrzyskie'
  | 'warminsko-mazurskie'
  | 'wielkopolskie'
  | 'zachodniopomorskie';

/** Wszystkie wymiary w metrach. `wallHeight` to wysokość ściany w najniższym okapie. */
export interface GarageConfig {
  width: number;
  length: number;
  wallHeight: number;
  roofType: RoofType;
  roofCover: RoofCover;
  wallFinish: CladdingFinish;
  roofFinish: CladdingFinish;
  gateFinish: CladdingFinish;
  trimFinish: CladdingFinish;
  ribDirection: RibDirection;
  gateCount: 1 | 2;
  gateType: GateType;
  gateWidth: number;
  gateHeight: number;
  hasAutomation: boolean;
  carportSide: CarportSide;
  carportWidth: 2 | 3;
  carportBackWall: boolean;
  hasSideDoor: boolean;
  sideDoorWall: WallSide;
  hasWindow: boolean;
  windowWall: WallSide;
  hasGutters: boolean;
  hasAntiCondensation: boolean;
  hasPvReinforcement: boolean;
  structureType: StructureType;
  voivodeship: VoivodeshipId;
  groundStyle: GroundStyle;
}

export interface ValidationIssue {
  code: string;
  severity: 'info' | 'warning';
  field: keyof GarageConfig;
  message: string;
}

export interface PriceItem {
  id: string;
  label: string;
  amount: number;
}

export interface PriceBreakdown {
  /** Wszystkie pozycje, łącznie z transportem. Ich suma równa się `totalGross`. */
  items: PriceItem[];
  subtotalGross: number;
  transportGross: number;
  totalGross: number;
  rangeLow: number;
  rangeHigh: number;
}

export type PurchaseTiming = 'within30' | 'months1to3' | 'months3to6' | 'browsing';
export type SiteStatus = 'ready' | 'planned' | 'none';
export type LeadScoreLabel = 'Gorący' | 'Ciepły' | 'Informacyjny';

export interface LeadScoreInput {
  timing: PurchaseTiming;
  siteStatus: SiteStatus;
  totalGross: number;
  smsVerified: boolean;
  hasYardPhoto: boolean;
}

export interface LeadScore {
  score: number;
  label: LeadScoreLabel;
}

export interface LeadMetrics {
  marginRateLow: number;
  marginRateHigh: number;
  marginLow: number;
  marginHigh: number;
  exclusiveLeadPrice: number;
  estimatedCpl: number;
  verdict: 'Rentowny' | 'Na granicy' | 'Nierentowny';
  verdictDetail: string;
}

export interface ManufacturerOption {
  id: string;
  name: string;
  scope: string;
}

export interface LeadPayload {
  lead_id: string;
  created_at: string;
  mode: 'demo';
  contact: { first_name: string; phone: string; email: string };
  location: { voivodeship: string; postal_code: string };
  intent: { timing: PurchaseTiming; site_status: SiteStatus; has_yard_photo: boolean };
  recipient: { id: string; name: string };
  consent: { phone_and_email_contact: boolean; text: string; given_at: string };
  sms_verified: boolean;
  lead_score: number;
  lead_label: LeadScoreLabel;
  price: { range_low: number; range_high: number; total_gross: number; currency: 'PLN' };
  configuration: GarageConfig;
}

export interface DataLayerEvent {
  id: number;
  event: string;
  timestamp: string;
  payload: Record<string, unknown>;
}

/** Położenie garażu na zdjęciu. x i y są w jednostkach ekranu od -1 do 1. */
export interface YardPlacement {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  cameraHeight: number;
}

export interface SamplePreset {
  id: 'yard-1' | 'yard-2';
  title: string;
  description: string;
  beforeSrc: string;
  afterSrc: string;
  config: GarageConfig;
  placement: YardPlacement;
}

export interface FinishInfo {
  id: CladdingFinish;
  name: string;
  code: string;
  hex: string;
  isWood: boolean;
}

export const FINISH_CATALOG: Record<CladdingFinish, FinishInfo> = {
  ral7016: { id: 'ral7016', name: 'Grafit', code: 'RAL 7016', hex: '#383E42', isWood: false },
  ral9005: { id: 'ral9005', name: 'Czarny', code: 'RAL 9005', hex: '#17181A', isWood: false },
  ral7024: { id: 'ral7024', name: 'Szary', code: 'RAL 7024', hex: '#474A50', isWood: false },
  ral9010: { id: 'ral9010', name: 'Biały', code: 'RAL 9010', hex: '#EDECE4', isWood: false },
  ral8017: { id: 'ral8017', name: 'Brąz', code: 'RAL 8017', hex: '#44322D', isWood: false },
  ral6005: { id: 'ral6005', name: 'Zieleń', code: 'RAL 6005', hex: '#114232', isWood: false },
  goldenOak: { id: 'goldenOak', name: 'Złoty dąb', code: 'Dekor drewna', hex: '#704829', isWood: true },
  walnut: { id: 'walnut', name: 'Orzech', code: 'Dekor drewna', hex: '#3C271C', isWood: true },
};

export const FINISH_ORDER: readonly CladdingFinish[] = [
  'ral7016',
  'ral9005',
  'ral7024',
  'ral9010',
  'ral8017',
  'ral6005',
  'goldenOak',
  'walnut',
];

export interface VoivodeshipInfo {
  id: VoivodeshipId;
  name: string;
  transportGross: number;
}

export const VOIVODESHIPS: readonly VoivodeshipInfo[] = [
  { id: 'dolnoslaskie', name: 'dolnośląskie', transportGross: 350 },
  { id: 'kujawsko-pomorskie', name: 'kujawsko-pomorskie', transportGross: 500 },
  { id: 'lubelskie', name: 'lubelskie', transportGross: 300 },
  { id: 'lubuskie', name: 'lubuskie', transportGross: 550 },
  { id: 'lodzkie', name: 'łódzkie', transportGross: 300 },
  { id: 'malopolskie', name: 'małopolskie', transportGross: 0 },
  { id: 'mazowieckie', name: 'mazowieckie', transportGross: 350 },
  { id: 'opolskie', name: 'opolskie', transportGross: 250 },
  { id: 'podkarpackie', name: 'podkarpackie', transportGross: 150 },
  { id: 'podlaskie', name: 'podlaskie', transportGross: 550 },
  { id: 'pomorskie', name: 'pomorskie', transportGross: 700 },
  { id: 'slaskie', name: 'śląskie', transportGross: 100 },
  { id: 'swietokrzyskie', name: 'świętokrzyskie', transportGross: 150 },
  { id: 'warminsko-mazurskie', name: 'warmińsko-mazurskie', transportGross: 650 },
  { id: 'wielkopolskie', name: 'wielkopolskie', transportGross: 450 },
  { id: 'zachodniopomorskie', name: 'zachodniopomorskie', transportGross: 800 },
];

export const WALL_HEIGHTS: readonly number[] = [2.13, 2.33, 2.53, 2.73];

export const ROOF_LABELS: Record<RoofType, string> = {
  rear: 'Spad w tył',
  right: 'Spad w prawo',
  gable: 'Dwuspadowy',
  hidden: 'Attyka, ukryty spad',
};

export const GATE_LABELS: Record<GateType, string> = {
  sectional: 'Segmentowa',
  upAndOver: 'Uchylna',
  doubleLeaf: 'Dwuskrzydłowa',
};

export const WALL_LABELS: Record<WallSide, string> = {
  left: 'Lewa',
  right: 'Prawa',
  back: 'Tylna',
};

export const TIMING_LABELS: Record<PurchaseTiming, string> = {
  within30: 'Do 30 dni',
  months1to3: '1-3 miesiące',
  months3to6: '3-6 miesięcy',
  browsing: 'Tylko sprawdzam',
};

export const SITE_LABELS: Record<SiteStatus, string> = {
  ready: 'Gotowe',
  planned: 'W planach',
  none: 'Brak',
};

export const MANUFACTURERS: readonly ManufacturerOption[] = [
  { id: 'demo-producent-1', name: 'Producent Demo 1 (cała Polska)', scope: 'Garaże nowoczesne i wiaty stalowe' },
  { id: 'demo-producent-2', name: 'Producent Demo 2 (Polska południowa i centralna)', scope: 'Garaże blaszane i drewnopodobne' },
];

const YARD_1_CONFIG: GarageConfig = {
  width: 6,
  length: 5,
  wallHeight: 2.33,
  roofType: 'hidden',
  roofCover: 'trapez',
  wallFinish: 'ral7016',
  roofFinish: 'ral7016',
  gateFinish: 'goldenOak',
  trimFinish: 'ral7016',
  ribDirection: 'horizontal',
  gateCount: 1,
  gateType: 'sectional',
  gateWidth: 4.5,
  gateHeight: 2.1,
  hasAutomation: true,
  carportSide: 'none',
  carportWidth: 3,
  carportBackWall: false,
  hasSideDoor: false,
  sideDoorWall: 'right',
  hasWindow: false,
  windowWall: 'right',
  hasGutters: true,
  hasAntiCondensation: true,
  hasPvReinforcement: false,
  structureType: 'standard',
  voivodeship: 'mazowieckie',
  groundStyle: 'paving',
};

const YARD_2_CONFIG: GarageConfig = {
  ...YARD_1_CONFIG,
  width: 6,
  length: 6,
  roofType: 'gable',
  roofCover: 'tile',
  wallFinish: 'goldenOak',
  gateCount: 2,
  gateType: 'upAndOver',
  gateWidth: 2.5,
  hasAutomation: false,
  carportSide: 'right',
  carportWidth: 3,
};

/** BASE_URL dopasowuje ścieżkę do podkatalogu GitHub Pages i do domeny głównej. */
export const SAMPLES_URL = `${import.meta.env.BASE_URL}samples/`;

export const SAMPLE_PRESETS: readonly SamplePreset[] = [
  {
    id: 'yard-1',
    title: 'Nowoczesny grafit z attyką',
    description: 'Dwa stanowiska, dach ukryty za attyką i jedna szeroka brama segmentowa w kolorze złoty dąb.',
    beforeSrc: `${SAMPLES_URL}yard-1-before.jpg`,
    afterSrc: `${SAMPLES_URL}yard-1-after.jpg`,
    config: YARD_1_CONFIG,
    placement: { x: -0.1, y: 0.1, scale: 1.15, rotation: 21, cameraHeight: 2.1 },
  },
  {
    id: 'yard-2',
    title: 'Złoty dąb z wiatą',
    description: 'Dwa stanowiska, dach dwuspadowy z blachodachówki, dwie bramy uchylne i wiata z prawej strony.',
    beforeSrc: `${SAMPLES_URL}yard-2-before.jpg`,
    afterSrc: `${SAMPLES_URL}yard-2-after.jpg`,
    config: YARD_2_CONFIG,
    placement: { x: 0.17, y: 0.04, scale: 0.8, rotation: 20, cameraHeight: 1.6 },
  },
];

export const DEFAULT_CONFIG: GarageConfig = YARD_1_CONFIG;
