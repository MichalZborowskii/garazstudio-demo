export type RoofType = 'hidden' | 'gable' | 'gableFrontBack' | 'rear' | 'front' | 'right' | 'left';
export type GateType = 'sectional' | 'upAndOver' | 'doubleLeaf';
export type RibDirection = 'horizontal' | 'vertical';
export type RibWidth = 'narrow' | 'wide';
export type CarportSide = 'none' | 'left' | 'right';
export type CarportWidth = 2 | 3 | 4;
export type CarportWallFill = 'open' | 'slats' | 'solid';
export type AllWallSide = 'front' | 'left' | 'right' | 'back';
export type OpeningKind = 'door' | 'window';
export type DoorHinge = 'left' | 'right';
export type WindowVariant = 'tilt80x60' | 'tilt100x60' | 'fix50x150';
export type WindowFrameColor = 'anthracite' | 'white' | 'goldenOak';
export type GroundStyle = 'paving' | 'concrete' | 'grass';
export type WoodFinish = 'goldenOak' | 'walnut' | 'winchester' | 'bogOak';
export type CladdingFinish =
  | 'ral7016'
  | 'ral9005'
  | 'ral7024'
  | 'ral7015'
  | 'ral9006'
  | 'ral9010'
  | 'ral8017'
  | 'ral8004'
  | 'ral3005'
  | 'ral6005'
  | 'ral1002'
  | 'zinc'
  | WoodFinish;
export type RoofCover = 'trapez' | 'tile' | 'standingSeam';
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

/** Brama na ścianie frontowej. */
export interface GateItem {
  id: string;
  type: GateType;
  width: number;
  height: number;
  /** Odległość lewej krawędzi bramy od lewego narożnika frontu, w metrach. */
  offsetM: number;
  finish: CladdingFinish;
  hasAutomation: boolean;
  /** Furtka w skrzydle. Tylko brama uchylna i dwuskrzydłowa. */
  hasWicket: boolean;
  /** Rząd okienek w górnym panelu. Tylko brama segmentowa. */
  hasGlazing: boolean;
}

/** Drzwi albo okno na dowolnej ścianie. */
export interface OpeningItem {
  id: string;
  kind: OpeningKind;
  wall: AllWallSide;
  /** Odległość lewej krawędzi od lewego narożnika ściany, patrząc z zewnątrz, w metrach. */
  offsetM: number;
  width: number;
  height: number;
  /** Wysokość dolnej krawędzi nad podłożem. */
  bottom: number;
  /** Strona zawiasów, patrząc z zewnątrz. Klamka jest po przeciwnej stronie. */
  hinge?: DoorHinge;
  finish?: CladdingFinish;
  windowVariant?: WindowVariant;
  frameColor?: WindowFrameColor;
}

/** Wszystkie wymiary w metrach. `wallHeight` to wysokość ściany w najniższym okapie. */
export interface GarageConfig {
  width: number;
  length: number;
  wallHeight: number;
  roofType: RoofType;
  /** Wysokość szczytu ponad okap. Działa tylko przy dachach dwuspadowych. */
  gableRise: number;
  roofCover: RoofCover;
  wallFinish: CladdingFinish;
  roofFinish: CladdingFinish;
  trimFinish: CladdingFinish;
  ribDirection: RibDirection;
  ribWidth: RibWidth;
  gates: GateItem[];
  openings: OpeningItem[];
  carportSide: CarportSide;
  carportWidth: CarportWidth;
  carportFrontWall: CarportWallFill;
  carportSideWall: CarportWallFill;
  carportBackWall: CarportWallFill;
  hasAnchoring: boolean;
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

export type PriceMode = 'exact' | 'range' | 'hidden';

/** W trybie `hidden` kwoty są puste, bo klient ich nie widział. */
export interface LeadPrice {
  display_mode: PriceMode;
  range_low: number | null;
  range_high: number | null;
  total_gross: number | null;
  currency: 'PLN';
}

export interface LeadPayload {
  lead_id: string;
  created_at: string;
  /** `demo` nigdzie nie wysyła danych. `live` trafia na `TenantConfig.leadEndpoint`. */
  mode: 'demo' | 'live';
  contact: { first_name: string; phone: string; email: string };
  location: { voivodeship: string; postal_code: string };
  intent: { timing: PurchaseTiming; site_status: SiteStatus; has_yard_photo: boolean };
  recipient: { id: string; name: string };
  consent: { phone_and_email_contact: boolean; text: string; given_at: string };
  sms_verified: boolean;
  lead_score: number;
  lead_label: LeadScoreLabel;
  price: LeadPrice;
  /** Link, który otwiera ten sam garaż w konfiguratorze. */
  project_url: string | null;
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
  /** Blacha bez lakieru, z cętkowanym rysunkiem cynku. */
  isZinc?: boolean;
}

const WOOD_CODE = 'Dekor drewna';

export const FINISH_CATALOG: Record<CladdingFinish, FinishInfo> = {
  ral7016: { id: 'ral7016', name: 'Grafit mat', code: 'RAL 7016', hex: '#383E42', isWood: false },
  ral9005: { id: 'ral9005', name: 'Czarny mat', code: 'RAL 9005', hex: '#17181A', isWood: false },
  ral7024: { id: 'ral7024', name: 'Antracyt', code: 'RAL 7024', hex: '#474A50', isWood: false },
  ral7015: { id: 'ral7015', name: 'Łupkowy', code: 'RAL 7015', hex: '#4A4F55', isWood: false },
  ral9006: { id: 'ral9006', name: 'Srebrny', code: 'RAL 9006', hex: '#9EA4AA', isWood: false },
  ral9010: { id: 'ral9010', name: 'Biały', code: 'RAL 9010', hex: '#EDECE4', isWood: false },
  ral8017: { id: 'ral8017', name: 'Brąz ciemny', code: 'RAL 8017', hex: '#44322D', isWood: false },
  ral8004: { id: 'ral8004', name: 'Ceglasty', code: 'RAL 8004', hex: '#8B472E', isWood: false },
  ral3005: { id: 'ral3005', name: 'Wiśniowy', code: 'RAL 3005', hex: '#5E2129', isWood: false },
  ral6005: { id: 'ral6005', name: 'Zieleń', code: 'RAL 6005', hex: '#114232', isWood: false },
  ral1002: { id: 'ral1002', name: 'Piaskowy', code: 'RAL 1002', hex: '#C6AE7A', isWood: false },
  zinc: { id: 'zinc', name: 'Ocynk ogniowy', code: 'Ocynk', hex: '#B6BCC2', isWood: false, isZinc: true },
  goldenOak: { id: 'goldenOak', name: 'Złoty dąb', code: WOOD_CODE, hex: '#704829', isWood: true },
  walnut: { id: 'walnut', name: 'Orzech', code: WOOD_CODE, hex: '#3C271C', isWood: true },
  winchester: { id: 'winchester', name: 'Winchester', code: WOOD_CODE, hex: '#9C6E44', isWood: true },
  bogOak: { id: 'bogOak', name: 'Dąb bagienny', code: WOOD_CODE, hex: '#2D231C', isWood: true },
};

export const FINISH_ORDER = Object.keys(FINISH_CATALOG) as readonly CladdingFinish[];
export const METAL_FINISHES = FINISH_ORDER.filter((finish) => !FINISH_CATALOG[finish].isWood);
export const WOOD_FINISHES = FINISH_ORDER.filter((finish) => FINISH_CATALOG[finish].isWood);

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

export const WALL_HEIGHTS: readonly number[] = [2.13, 2.33, 2.53, 2.73, 2.93, 3.13, 3.33];

export const ROOF_LABELS: Record<RoofType, string> = {
  hidden: 'Attyka, ukryty spad',
  gable: 'Dwuspadowy',
  gableFrontBack: 'Dwuspadowy przód-tył',
  rear: 'Spad w tył',
  front: 'Spad w przód',
  right: 'Spad w prawo',
  left: 'Spad w lewo',
};

export const ROOF_COVER_LABELS: Record<RoofCover, string> = {
  trapez: 'Blacha trapezowa',
  tile: 'Blachodachówka',
  standingSeam: 'Blacha na rąbek stojący',
};

export const RIB_WIDTH_LABELS: Record<RibWidth, string> = { narrow: 'Wąskie', wide: 'Szerokie' };

export const GATE_LABELS: Record<GateType, string> = {
  sectional: 'Segmentowa',
  upAndOver: 'Uchylna',
  doubleLeaf: 'Dwuskrzydłowa',
};

export const WALL_LABELS: Record<AllWallSide, string> = {
  front: 'Front',
  left: 'Lewa',
  right: 'Prawa',
  back: 'Tył',
};

/** Przymiotnik do zdań: "ściana frontowa". */
export const WALL_NAMES: Record<AllWallSide, string> = {
  front: 'frontowa',
  left: 'lewa',
  right: 'prawa',
  back: 'tylna',
};

export const CARPORT_FILL_LABELS: Record<CarportWallFill, string> = {
  open: 'Otwarta',
  slats: 'Ażur',
  solid: 'Pełna',
};

export interface WindowSpec {
  label: string;
  width: number;
  height: number;
  /** Wysokość parapetu nad podłożem. */
  bottom: number;
}

export const WINDOW_VARIANTS: Record<WindowVariant, WindowSpec> = {
  tilt80x60: { label: '80x60', width: 0.8, height: 0.6, bottom: 1.25 },
  tilt100x60: { label: '100x60', width: 1, height: 0.6, bottom: 1.25 },
  fix50x150: { label: 'FIX 50x150', width: 0.5, height: 1.5, bottom: 0.55 },
};

export const FRAME_COLOR_LABELS: Record<WindowFrameColor, string> = {
  anthracite: 'Antracyt',
  white: 'Biały',
  goldenOak: 'Złoty dąb',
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
  gableRise: 0.55,
  roofCover: 'trapez',
  wallFinish: 'ral7016',
  roofFinish: 'ral7016',
  trimFinish: 'ral7016',
  ribDirection: 'horizontal',
  ribWidth: 'wide',
  gates: [
    {
      id: 'g1',
      type: 'sectional',
      width: 4.5,
      height: 2.1,
      offsetM: 0.75,
      finish: 'goldenOak',
      hasAutomation: true,
      hasWicket: false,
      hasGlazing: false,
    },
  ],
  openings: [],
  carportSide: 'none',
  carportWidth: 3,
  carportFrontWall: 'open',
  carportSideWall: 'open',
  carportBackWall: 'open',
  hasAnchoring: false,
  hasGutters: true,
  hasAntiCondensation: true,
  hasPvReinforcement: false,
  structureType: 'standard',
  voivodeship: 'mazowieckie',
  groundStyle: 'paving',
};

const YARD_2_GATE: GateItem = {
  id: 'g1',
  type: 'upAndOver',
  width: 2.5,
  height: 2.1,
  offsetM: 0.33,
  finish: 'goldenOak',
  hasAutomation: false,
  hasWicket: false,
  hasGlazing: false,
};

const YARD_2_CONFIG: GarageConfig = {
  ...YARD_1_CONFIG,
  length: 6,
  roofType: 'gable',
  roofCover: 'tile',
  wallFinish: 'goldenOak',
  gates: [YARD_2_GATE, { ...YARD_2_GATE, id: 'g2', offsetM: 3.17 }],
  carportSide: 'right',
};

/** BASE_URL dopasowuje ścieżkę do podkatalogu GitHub Pages i do domeny głównej. */
export const SAMPLES_URL = `${import.meta.env.BASE_URL}samples/`;

/** Zdjęcie działki z folderu producenta albo, bez niego, z folderu strony demo. */
export function samplePhotoUrl(id: SamplePreset['id'], assetsBase?: string): string {
  const folder = assetsBase ? `${assetsBase.replace(/\/+$/, '')}/samples/` : SAMPLES_URL;
  return `${folder}${id}-before.jpg`;
}

export const SAMPLE_PRESETS: readonly SamplePreset[] = [
  {
    id: 'yard-1',
    title: 'Nowoczesny grafit z attyką',
    description: 'Dwa stanowiska, dach ukryty za attyką i jedna szeroka brama segmentowa w kolorze złoty dąb.',
    beforeSrc: samplePhotoUrl('yard-1'),
    afterSrc: `${SAMPLES_URL}yard-1-after.jpg`,
    config: YARD_1_CONFIG,
    placement: { x: 0.34, y: 0.16, scale: 0.78, rotation: 20, cameraHeight: 1.7 },
  },
  {
    id: 'yard-2',
    title: 'Złoty dąb z wiatą',
    description: 'Dwa stanowiska, dach dwuspadowy z blachodachówki, dwie bramy uchylne i wiata z prawej strony.',
    beforeSrc: samplePhotoUrl('yard-2'),
    afterSrc: `${SAMPLES_URL}yard-2-after.jpg`,
    config: YARD_2_CONFIG,
    placement: { x: 0.17, y: 0.04, scale: 0.8, rotation: 20, cameraHeight: 1.6 },
  },
];

export const DEFAULT_CONFIG: GarageConfig = YARD_1_CONFIG;
