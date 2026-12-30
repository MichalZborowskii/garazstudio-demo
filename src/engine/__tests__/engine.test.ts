import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import demoTenant from '../../../public/tenants/demo.json';
import { ConfigPanel, PriceBreakdownList } from '../../components/ConfigPanel';
import { FloorPlan2D } from '../../components/FloorPlan2D';
import { LeadOutputPreview } from '../../components/LeadOutputPreview';
import { PrintSheetContent } from '../../components/PrintSheet';
import { buildEnhancedConversion } from '../analytics';
import { listPlanItems } from '../describe';
import {
  CORNER_MARGIN,
  GATE_GAP,
  GATE_HEADROOM,
  LIMITS,
  MIN_CARPORT_CLEARANCE,
  OPENING_GAP,
  carportEdgeHeight,
  getWallOpenings,
  maxGateCount,
  maxGateWidth,
  roofHeightAt,
  visualKey,
  wallLength,
} from '../geometry';
import {
  WALL_ORDER,
  addGate,
  addOpening,
  centerGate,
  moveGate,
  removeGate,
  removeOpening,
  resizeGarage,
  updateGate,
  updateOpening,
} from '../layout';
import { DEFAULT_PLACEMENT, garageBounds } from '../photoMatch';
import { calculateLeadScore, calculatePrice, estimateLeadMetrics, toLeadPrice } from '../pricing';
import { validateAndNormalizeConfig } from '../rules';
import { buildShareUrl, decodeConfigFromQuery, encodeConfigToQuery } from '../shareLink';
import { DEFAULT_TENANT, applyTenantFeatures, resolveTenantConfig } from '../tenantConfig';
import type { TenantConfig } from '../tenantConfig';
import { DEFAULT_CONFIG, ROOF_LABELS, SAMPLE_PRESETS, VOIVODESHIPS, WALL_HEIGHTS, WINDOW_VARIANTS } from '../types';
import type {
  AllWallSide,
  GarageConfig,
  GateItem,
  LeadPayload,
  OpeningItem,
  PriceMode,
  RoofType,
  WindowVariant,
} from '../types';

const ROOFS = Object.keys(ROOF_LABELS) as RoofType[];

const gate = (patch: Partial<GateItem> = {}): GateItem => ({
  id: 'g1',
  type: 'doubleLeaf',
  width: 2.4,
  height: 2,
  offsetM: 0.3,
  finish: 'ral7016',
  hasAutomation: false,
  hasWicket: false,
  hasGlazing: false,
  ...patch,
});

const door = (id: string, wall: AllWallSide, offsetM: number, patch: Partial<OpeningItem> = {}): OpeningItem => ({
  id,
  kind: 'door',
  wall,
  offsetM,
  width: 0.9,
  height: 2,
  bottom: 0,
  hinge: 'left',
  finish: 'ral7016',
  ...patch,
});

const windowItem = (
  id: string,
  wall: AllWallSide,
  offsetM: number,
  windowVariant: WindowVariant = 'tilt80x60',
): OpeningItem => {
  const { width, height, bottom } = WINDOW_VARIANTS[windowVariant];
  return { id, kind: 'window', wall, offsetM, width, height, bottom, windowVariant, frameColor: 'white' };
};

const make = (patch: Partial<GarageConfig> = {}): GarageConfig => ({ ...DEFAULT_CONFIG, ...patch });

/** Prosty garaż 3 x 5 m bez dodatków, z jedną bramą dwuskrzydłową. */
const basic = (patch: Partial<GarageConfig> = {}): GarageConfig =>
  make({
    width: 3,
    length: 5,
    wallHeight: 2.13,
    roofType: 'rear',
    roofCover: 'trapez',
    wallFinish: 'ral7016',
    roofFinish: 'ral7016',
    trimFinish: 'ral7016',
    gates: [gate()],
    openings: [],
    carportSide: 'none',
    hasAnchoring: false,
    hasGutters: false,
    hasAntiCondensation: false,
    hasPvReinforcement: false,
    structureType: 'standard',
    voivodeship: 'malopolskie',
    ...patch,
  });

const normalize = (config: GarageConfig): GarageConfig => validateAndNormalizeConfig(config).config;
const codes = (config: GarageConfig): string[] =>
  validateAndNormalizeConfig(config).issues.map((issue) => issue.code);
const tenantWith = (patch: Partial<TenantConfig>): TenantConfig => ({ ...DEFAULT_TENANT, ...patch });

/** Bramy od lewej do prawej z zachowanymi marginesami i odstępami. */
function expectValidLayout(config: GarageConfig): void {
  for (const wall of WALL_ORDER) {
    const items = [
      ...(wall === 'front' ? config.gates.map((g) => ({ ...g, isGate: true })) : []),
      ...config.openings.filter((o) => o.wall === wall).map((o) => ({ ...o, isGate: false })),
    ].sort((a, b) => a.offsetM - b.offsetM);
    items.forEach((item, index) => {
      expect(item.offsetM).toBeGreaterThanOrEqual(CORNER_MARGIN - 1e-6);
      expect(item.offsetM + item.width).toBeLessThanOrEqual(wallLength(config, wall) - CORNER_MARGIN + 1e-6);
      const next = items[index + 1];
      if (!next) return;
      const gap = item.isGate && next.isGate ? GATE_GAP : OPENING_GAP;
      expect(next.offsetM - item.offsetM - item.width).toBeGreaterThanOrEqual(gap - 1e-6);
    });
  }
}

/** Kombinacje, na których sprawdzamy niezmienniki reguł. Wejście jest celowo zbyt ciasne. */
function* combinations(): Generator<GarageConfig> {
  for (const width of [3, 4.5, 5.5, 7, 12])
    for (const length of [3, 5, 10])
      for (const wallHeight of [2, 2.33, 3])
        for (const roofType of ROOFS)
          for (const gateCount of [1, 2, 3])
            for (const carportSide of ['none', 'left', 'right'] as const)
              for (const carportWidth of [2, 4] as const)
                yield make({
                  width,
                  length,
                  wallHeight,
                  roofType,
                  gableRise: 1.4,
                  gates: Array.from({ length: gateCount }, (_, index) =>
                    gate({ id: `g${index + 1}`, width: 3, height: 3, offsetM: index }),
                  ),
                  carportSide,
                  carportWidth,
                  openings: [
                    door('d1', 'left', 0.3),
                    windowItem('w1', 'left', 0.5, 'tilt100x60'),
                    door('d2', 'front', 1),
                    windowItem('w2', 'right', 9, 'fix50x150'),
                    windowItem('w3', 'back', 0),
                  ],
                });
}

describe('validateAndNormalizeConfig', () => {
  it('nie zmienia obiektu wejściowego', () => {
    const input = make({ width: 4, gates: [gate({ width: 6 }), gate({ id: 'g2' })] });
    const copy = structuredClone(input);
    validateAndNormalizeConfig(input);
    expect(input).toEqual(copy);
  });

  it('normalizuje wymiary spoza zakresu', () => {
    const { width, length, wallHeight } = normalize(make({ width: 20, length: 1, wallHeight: 2.4 }));
    expect([width, length]).toEqual([LIMITS.width.max, LIMITS.length.min]);
    expect(WALL_HEIGHTS).toContain(wallHeight);
  });

  it.each([
    [3, 1],
    [4.5, 1],
    [5, 2],
    [6.5, 2],
    [7, 3],
    [12, 3],
  ])('przy szerokości %s m mieści najwyżej %s bram', (width, count) => {
    const gates = [1, 2, 3].map((n) => gate({ id: `g${n}`, width: 2, offsetM: (n - 1) * 2.3 + 0.25 }));
    const { config, issues } = validateAndNormalizeConfig(basic({ width, gates }));
    expect(maxGateCount(width)).toBe(count);
    expect(config.gates).toHaveLength(count);
    expect(issues.some((i) => i.code === 'gate-count')).toBe(count < 3);
    expectValidLayout(config);
  });

  it('dodaje bramę, gdy lista jest pusta', () => {
    const { config, issues } = validateAndNormalizeConfig(basic({ gates: [] }));
    expect(config.gates).toHaveLength(1);
    expect(issues.map((i) => i.code)).toContain('gate-required');
  });

  it('trzyma niezależne wymiary, typy i kolory trzech bram', () => {
    const gates = [
      gate({ id: 'g1', width: 2.5, offsetM: 0.3 }),
      gate({ id: 'g2', width: 3, height: 2.2, offsetM: 3.1, type: 'sectional', finish: 'goldenOak' }),
      gate({ id: 'g3', width: 2, height: 2.1, offsetM: 6.5, type: 'upAndOver', finish: 'ral9010' }),
    ];
    const { config, issues } = validateAndNormalizeConfig(basic({ width: 9, wallHeight: 2.5, gates }));
    expect(config.gates).toEqual(gates);
    expect(issues).toEqual([]);
  });

  it('obcina wysokość bramy do wysokości ściany minus zapas', () => {
    const { config, issues } = validateAndNormalizeConfig(basic({ gates: [gate({ height: 2.4 })] }));
    expect(config.gates[0]!.height).toBeLessThanOrEqual(2.13 - GATE_HEADROOM + 1e-6);
    expect(issues.map((i) => i.code)).toContain('gate-height');
  });

  it('zostawia furtkę i przeszklenie tylko w pasującym typie bramy', () => {
    const extras = { hasWicket: true, hasGlazing: true };
    const flags = (type: GateItem['type']) => {
      const [first] = normalize(basic({ gates: [gate({ ...extras, type })] })).gates;
      return [first!.hasWicket, first!.hasGlazing];
    };
    expect(flags('sectional')).toEqual([false, true]);
    expect(flags('upAndOver')).toEqual([true, false]);
    expect(flags('doubleLeaf')).toEqual([true, false]);
  });

  it('przyjmuje drzwi i okna na wszystkich 4 ścianach, także obok bramy', () => {
    const openings = [
      door('d1', 'front', 3.2),
      windowItem('w1', 'front', 4.6),
      door('d2', 'left', 0.5, { hinge: 'right', width: 1 }),
      windowItem('w2', 'left', 2, 'tilt100x60'),
      windowItem('w3', 'right', 1),
      windowItem('w4', 'back', 0.4, 'fix50x150'),
      door('d3', 'back', 2),
    ];
    const { config, issues } = validateAndNormalizeConfig(basic({ width: 6, wallHeight: 2.33, openings }));
    expect(config.openings).toEqual(openings);
    expect(issues).toEqual([]);
    expect(getWallOpenings(config, 'front')).toHaveLength(3);
  });

  it.each(['left', 'right'] as const)('nie blokuje drzwi i okna na ścianie od strony wiaty: %s', (side) => {
    const openings = [door('d1', side, 0.5), windowItem('w1', side, 2)];
    const config = normalize(basic({ width: 5, wallHeight: 2.5, carportSide: side, openings }));
    expect(config.openings).toEqual(openings);
  });

  it('rozsuwa nakładające się otwory na jednej ścianie', () => {
    const { config, issues } = validateAndNormalizeConfig(
      basic({ openings: [door('d1', 'left', 1), windowItem('w1', 'left', 1.2)] }),
    );
    expect(config.openings.map((o) => o.wall)).toEqual(['left', 'left']);
    expect(config.openings[0]!.offsetM).toBe(1);
    expect(issues.map((i) => i.code)).toContain('opening-position');
    expectValidLayout(config);
  });

  it('przenosi otwór na inną ścianę, gdy na wybranej brakuje miejsca', () => {
    const { config, issues } = validateAndNormalizeConfig(basic({ openings: [door('d1', 'front', 1)] }));
    expect(config.openings).toHaveLength(1);
    expect(config.openings[0]!.wall).not.toBe('front');
    expect(issues.map((i) => i.code)).toContain('opening-wall');
  });

  it('nadaje różne identyfikatory powtórzonym bramom i otworom', () => {
    const config = normalize(
      basic({
        width: 8,
        gates: [gate({ width: 2 }), gate({ width: 2, offsetM: 3 })],
        openings: [door('x', 'left', 1), door('x', 'right', 1)],
      }),
    );
    const ids = [...config.gates, ...config.openings].map((item) => item.id);
    expect(new Set(ids).size).toBe(4);
  });

  it('dla dachu z attyką wymusza gładką obróbkę i blachę trapezową', () => {
    const { config, issues } = validateAndNormalizeConfig(
      make({ roofType: 'hidden', trimFinish: 'goldenOak', roofCover: 'tile' }),
    );
    expect(config.trimFinish).toBe('ral7016');
    expect(config.roofCover).toBe('trapez');
    expect(issues.some((i) => i.code === 'hidden-roof-info' && i.severity === 'info')).toBe(true);
    expect(codes(make({ roofType: 'gable' }))).not.toContain('hidden-roof-info');
  });

  it('poprawia dach, gdy połać dwuspadowa nad wiatą schodzi za nisko', () => {
    const { config, issues } = validateAndNormalizeConfig(
      make({ width: 4, wallHeight: 2, roofType: 'gable', gableRise: 1.4, carportSide: 'left', carportWidth: 4 }),
    );
    expect(carportEdgeHeight(config)).toBeGreaterThanOrEqual(MIN_CARPORT_CLEARANCE - 1e-6);
    expect(issues.map((i) => i.code)).toContain('carport-clearance');
  });

  it('utrzymuje wszystkie niezmienniki dla każdej kombinacji i jest idempotentna', () => {
    for (const input of combinations()) {
      const { config } = validateAndNormalizeConfig(input);
      const again = validateAndNormalizeConfig(config);
      expect(again.config).toEqual(config);
      expect(again.issues.filter((i) => i.severity === 'warning')).toEqual([]);
      expect(config.gates.length).toBeGreaterThanOrEqual(1);
      for (const { height } of config.gates) {
        expect(height).toBeLessThanOrEqual(config.wallHeight - GATE_HEADROOM + 1e-6);
      }
      expectValidLayout(config);
      if (config.carportSide !== 'none') {
        expect(carportEdgeHeight(config)).toBeGreaterThanOrEqual(MIN_CARPORT_CLEARANCE - 1e-6);
      }
    }
  });

  it.each(SAMPLE_PRESETS)('układ $id nie wymaga żadnej korekty', (preset) => {
    const { config, issues } = validateAndNormalizeConfig(preset.config);
    expect(config).toEqual(preset.config);
    expect(issues.filter((i) => i.severity === 'warning')).toEqual([]);
  });
});

describe('układ bram i otworów', () => {
  const apply = (config: GarageConfig, patch: Partial<GarageConfig>): GarageConfig => normalize({ ...config, ...patch });

  it('dodaje bramy do limitu i usuwa wybraną, ale nigdy ostatnią', () => {
    let config = normalize(basic({ width: 9 }));
    config = apply(config, addGate(config));
    config = apply(config, addGate(config));
    expect(config.gates).toHaveLength(3);
    expectValidLayout(config);
    expect(apply(config, addGate(config)).gates).toHaveLength(3);
    const removed = config.gates[1]!.id;
    config = apply(config, removeGate(config, removed));
    expect(config.gates.map((g) => g.id)).not.toContain(removed);
    config = apply(config, removeGate(config, config.gates[0]!.id));
    expect(apply(config, removeGate(config, config.gates[0]!.id)).gates).toHaveLength(1);
  });

  it('przesuwa bramę z dokładnością do 1 cm i środkuje ją', () => {
    const config = normalize(basic({ width: 6 }));
    expect(apply(config, moveGate(config, 'g1', 1.37)).gates[0]!.offsetM).toBe(1.37);
    expect(apply(config, centerGate(config, 'g1')).gates[0]!.offsetM).toBeCloseTo(1.8);
  });

  it('poszerza bramę do granicy bez wchodzenia na sąsiednią', () => {
    const config = normalize(basic({ width: 7, gates: [gate(), gate({ id: 'g2', offsetM: 4 })] }));
    const limit = maxGateWidth(config, 'g1');
    const wide = apply(config, updateGate(config, 'g1', { width: limit }));
    expect(wide.gates).toHaveLength(2);
    expect(wide.gates[0]!.width).toBe(limit);
    expectValidLayout(wide);
  });

  it('zmiana rozmiaru garażu zostawia poprawny układ', () => {
    let config = normalize(basic({ width: 12, gates: [gate(), gate({ id: 'g2', offsetM: 4 }), gate({ id: 'g3', offsetM: 8 })] }));
    for (const width of [9, 7, 5, 3, 12]) {
      config = apply(config, resizeGarage(config, { width }));
      expect(config.width).toBe(width);
      expectValidLayout(config);
    }
  });

  it('dodaje, zmienia i usuwa otwory', () => {
    let config = normalize(basic({ width: 6, wallHeight: 2.33 }));
    for (const kind of ['door', 'window', 'window'] as const) {
      const added = addOpening(config, kind);
      expect(added).not.toBeNull();
      config = apply(config, added!.patch);
      expect(config.openings.some((o) => o.id === added!.id)).toBe(true);
    }
    const id = config.openings[1]!.id;
    config = apply(config, updateOpening(config, id, { windowVariant: 'fix50x150' }));
    config = apply(config, updateOpening(config, id, { wall: 'back' }));
    expect(config.openings.find((o) => o.id === id)).toMatchObject({ wall: 'back', width: 0.5, height: 1.5 });
    expectValidLayout(config);
    expect(apply(config, removeOpening(config, id)).openings).toHaveLength(2);
  });
});

describe('roofHeightAt', () => {
  const at = (roofType: RoofType, x: number, z: number): number =>
    roofHeightAt(make({ width: 6, length: 6, wallHeight: 2.13, gableRise: 0.8, carportSide: 'none', roofType }), x, z);

  it.each([
    ['rear', [0, 3], [0, -3]],
    ['hidden', [0, 3], [0, -3]],
    ['front', [0, -3], [0, 3]],
    ['right', [-3, 0], [3, 0]],
    ['left', [3, 0], [-3, 0]],
  ] as const)('dach %s opada w jedną stronę', (roofType, high, low) => {
    expect(at(roofType, high[0], high[1])).toBeGreaterThan(at(roofType, 0, 0));
    expect(at(roofType, 0, 0)).toBeGreaterThan(at(roofType, low[0], low[1]));
    // W poprzek spadku wysokość się nie zmienia.
    const [dx, dz] = [high[1], high[0]];
    expect(at(roofType, dx, dz)).toBeCloseTo(at(roofType, -dx, -dz));
  });

  it('dach dwuspadowy opada na boki, a szczytowy na przód i tył', () => {
    expect(at('gable', 0, 0) - at('gable', 3, 0)).toBeCloseTo(0.8);
    expect(at('gable', 3, 0)).toBeCloseTo(at('gable', -3, 0));
    expect(at('gable', 0, 3)).toBeCloseTo(at('gable', 0, -3));
    expect(at('gableFrontBack', 0, 0) - at('gableFrontBack', 0, 3)).toBeCloseTo(0.8);
    expect(at('gableFrontBack', 0, 3)).toBeCloseTo(at('gableFrontBack', 0, -3));
    expect(at('gableFrontBack', 3, 0)).toBeCloseTo(at('gableFrontBack', -3, 0));
  });
});

describe('calculatePrice', () => {
  const ids = (config: GarageConfig, tenant?: TenantConfig): string[] =>
    calculatePrice(config, tenant).items.map((item) => item.id);

  it('sumuje pozycje do ceny całkowitej i mieści ją w widełkach', () => {
    for (const input of combinations()) {
      const price = calculatePrice(normalize(input));
      const sum = price.items.reduce((acc, item) => acc + item.amount, 0);
      expect(sum).toBe(price.totalGross);
      expect(price.subtotalGross + price.transportGross).toBe(price.totalGross);
      expect(price.rangeLow).toBeLessThan(price.totalGross);
      expect(price.rangeHigh).toBeGreaterThan(price.totalGross);
      expect(price.rangeLow % 100).toBe(0);
      expect(price.rangeHigh % 100).toBe(0);
      expect(new Set(price.items.map((item) => item.id)).size).toBe(price.items.length);
    }
  });

  it('rośnie wraz z szerokością, długością i wysokością', () => {
    const isAscending = (values: number[]) => values.every((value, index) => index === 0 || value > values[index - 1]!);
    const steps = (from: number, to: number) => Array.from({ length: (to - from) * 2 + 1 }, (_, i) => from + i * 0.5);
    const total = (patch: Partial<GarageConfig>) => calculatePrice(basic(patch)).totalGross;
    for (const roofType of ROOFS) {
      expect(isAscending(steps(3, 12).map((width) => total({ width, roofType })))).toBe(true);
      expect(isAscending(steps(3, 10).map((length) => total({ length, roofType })))).toBe(true);
      expect(isAscending(WALL_HEIGHTS.map((wallHeight) => total({ wallHeight, roofType })))).toBe(true);
    }
  });

  it('trzyma realne poziomy cen', () => {
    const simple = calculatePrice(basic()).totalGross;
    expect(simple).toBeGreaterThanOrEqual(4500);
    expect(simple).toBeLessThanOrEqual(5500);
    const modern = calculatePrice(SAMPLE_PRESETS[0]!.config).totalGross;
    expect(modern).toBeGreaterThanOrEqual(13500);
    expect(modern).toBeLessThanOrEqual(18500);
    const oak = calculatePrice(SAMPLE_PRESETS[1]!.config).totalGross;
    expect(oak).toBeGreaterThanOrEqual(18000);
    expect(oak).toBeLessThanOrEqual(25000);
  });

  it('dolicza transport zależny od województwa', () => {
    expect(VOIVODESHIPS).toHaveLength(16);
    const near = calculatePrice(basic({ voivodeship: 'malopolskie' }));
    const far = calculatePrice(basic({ voivodeship: 'zachodniopomorskie' }));
    expect(near.transportGross).toBe(0);
    expect(far.totalGross - near.totalGross).toBe(800);
  });

  it.each([
    ['anchoring', { hasAnchoring: true }],
    ['gutters', { hasGutters: true }],
    ['antiCondensation', { hasAntiCondensation: true }],
    ['pv', { hasPvReinforcement: true }],
    ['structure', { structureType: 'closedGalvanized' }],
    ['gate-1-automation', { gates: [gate({ hasAutomation: true })] }],
    ['gate-1-wicket', { gates: [gate({ hasWicket: true })] }],
    ['door-1', { openings: [door('d1', 'left', 1)] }],
    ['window-1', { openings: [windowItem('w1', 'left', 1)] }],
    ['carport', { carportSide: 'left', carportFrontWall: 'open', carportSideWall: 'open', carportBackWall: 'open' }],
  ] as const)('dolicza pozycję %s', (id, patch) => {
    const without = calculatePrice(basic());
    const withOption = calculatePrice(basic(patch as Partial<GarageConfig>));
    expect(without.items.some((item) => item.id === id)).toBe(false);
    expect(withOption.items.some((item) => item.id === id)).toBe(true);
    expect(withOption.totalGross).toBeGreaterThan(without.totalGross);
  });

  it('zabudowę liczy tylko razem z wiatą, dla każdej ściany osobno', () => {
    const walls = { carportFrontWall: 'open', carportSideWall: 'solid', carportBackWall: 'slats' } as const;
    expect(ids(basic(walls)).filter((id) => id.startsWith('carport'))).toEqual([]);
    expect(ids(basic({ ...walls, carportSide: 'left' })).filter((id) => id.startsWith('carport'))).toEqual([
      'carport',
      'carport-side',
      'carport-back',
    ]);
  });

  it('w trybie formula nadpisuje tylko stawki podane przez producenta', () => {
    const config = basic({ gates: [gate({ hasAutomation: true })] });
    const tenant = tenantWith({ pricing: { mode: 'formula', rates: { automationPerGate: 2000 } } });
    const amount = (price: ReturnType<typeof calculatePrice>) =>
      price.items.find((item) => item.id === 'gate-1-automation')?.amount;
    expect(amount(calculatePrice(config, tenant))).toBe(2000);
    expect(calculatePrice(config, tenant).totalGross - calculatePrice(config).totalGross).toBe(
      2000 - amount(calculatePrice(config))!,
    );
  });

  it('w trybie matrix bierze bazę z tabeli producenta', () => {
    const tenant = tenantWith({ pricing: { mode: 'matrix', matrix: { '3x5': 5000, '4x5': 6100, '6x5': 9000 } } });
    const base = (width: number, length = 5) =>
      calculatePrice(basic({ width, length }), tenant).items.find((item) => item.id === 'base')?.amount;
    expect(base(3)).toBe(5000);
    expect(base(6)).toBe(9000);
    // Rozmiar spoza tabeli dostaje cenę najbliższego większego.
    expect(base(3.5)).toBe(6100);
    // Garaż większy od całej tabeli nie może kosztować tyle co największa pozycja.
    expect(base(12)).toBeGreaterThan(9000);
    // Pusta tabela nie zeruje ceny, tylko wraca do stawek.
    const empty = tenantWith({ pricing: { mode: 'matrix', matrix: {} } });
    expect(calculatePrice(basic(), empty).totalGross).toBe(calculatePrice(basic()).totalGross);
  });
});

describe('TenantConfig', () => {
  it('wzorcowy plik demo.json odpowiada ustawieniom domyślnym', () => {
    expect(demoTenant).toEqual(DEFAULT_TENANT);
    expect(resolveTenantConfig(demoTenant as Partial<TenantConfig>)).toEqual(DEFAULT_TENANT);
  });

  it('odrzuca błędne pola i niebezpieczne adresy', () => {
    const tenant = resolveTenantConfig({
      priceMode: 'inny' as PriceMode,
      logoUrl: 'javascript:alert(1)',
      accentColor: 'red;background:url(x)',
      pricing: { mode: 'formula', rates: { automationPerGate: -5 } },
    });
    expect(tenant).toEqual(DEFAULT_TENANT);
  });

  it('usuwa elementy, których producent nie oferuje', () => {
    const features = { ...DEFAULT_TENANT.features, carport: false, standingSeam: false, doorsAndWindows: false };
    const config = applyTenantFeatures(
      basic({ carportSide: 'left', roofCover: 'standingSeam', openings: [door('d1', 'left', 1)] }),
      tenantWith({ features }),
    );
    expect(config).toMatchObject({ carportSide: 'none', roofCover: 'trapez', openings: [] });
  });
});

describe('shareLink', () => {
  it.each(SAMPLE_PRESETS)('odtwarza układ $id bez strat', ({ config }) => {
    expect(decodeConfigFromQuery(encodeConfigToQuery(config))).toEqual(config);
  });

  it('odtwarza każdą poprawną konfigurację', () => {
    for (const input of combinations()) {
      const config = normalize(input);
      expect(decodeConfigFromQuery(encodeConfigToQuery(config))).toEqual(config);
    }
  });

  it('uszkodzony link daje null, a niemożliwe wymiary są poprawiane', () => {
    for (const search of ['', '?cfg=', '?cfg=%%%', '?cfg=abc', `?cfg=${btoa('{"a":1}')}`, `?cfg=${btoa('[99]')}`]) {
      expect(decodeConfigFromQuery(search)).toBeNull();
    }
    const decoded = decodeConfigFromQuery(encodeConfigToQuery(basic({ width: 500 })));
    expect(decoded?.width).toBe(LIMITS.width.max);
  });

  it('zachowuje parametry strony, a usuwa parametry reklam i kotwicę', () => {
    const url = new URL(buildShareUrl(basic(), 'https://example.com/garaze/?page_id=7&gclid=x&utm_source=y&cfg=z#demo'));
    expect(url.pathname).toBe('/garaze/');
    expect([...url.searchParams.keys()].sort()).toEqual(['cfg', 'page_id']);
    expect(url.hash).toBe('');
    expect(decodeConfigFromQuery(url.search)).toEqual(normalize(basic()));
  });

  it('link z ruchu z reklam to czysta ścieżka i sam parametr cfg', () => {
    const ads = 'fbclid=a&gclid=b&gad_source=1&utm_source=fb&utm_campaign=x&ttclid=c&igshid=d&_ga=e&srsltid=f&nieznany=1';
    const url = new URL(buildShareUrl(basic(), `https://example.com/garazstudio-demo/?${ads}#demo`));
    expect(`${url.origin}${url.pathname}`).toBe('https://example.com/garazstudio-demo/');
    expect([...url.searchParams.keys()]).toEqual(['cfg']);
    expect(url.hash).toBe('');
  });
});

describe('visualKey', () => {
  it('nie zmienia się razem z województwem', () => {
    expect(visualKey(make({ voivodeship: 'pomorskie' }))).toBe(visualKey(make({ voivodeship: 'slaskie' })));
  });

  const withCarport = basic({ carportSide: 'left' });
  const withOpenings = basic({ openings: [door('d1', 'left', 1), windowItem('w1', 'left', 3)] });
  const changeOpening = (index: number, patch: Partial<OpeningItem>): Partial<GarageConfig> => ({
    openings: withOpenings.openings.map((o, i) => (i === index ? { ...o, ...patch } : o)),
  });

  it.each<[string, GarageConfig, Partial<GarageConfig>]>([
    ['szerokość', basic(), { width: 5 }],
    ['kolor ścian', basic(), { wallFinish: 'walnut' }],
    ['podłoże', basic(), { groundStyle: 'grass' }],
    ['wzmocnienie pod PV', basic(), { hasPvReinforcement: true }],
    ['wysokość szczytu', basic({ roofType: 'gable' }), { gableRise: 1.1 }],
    ['rąbek', basic(), { roofCover: 'standingSeam' }],
    ['szerokość przetłoczeń', basic({ ribWidth: 'narrow' }), { ribWidth: 'wide' }],
    ['druga brama', basic({ width: 7 }), { gates: [gate(), gate({ id: 'g2', offsetM: 4 })] }],
    ['pozycja bramy', basic(), { gates: [gate({ offsetM: 0.31 })] }],
    ['kolor bramy', basic(), { gates: [gate({ finish: 'goldenOak' })] }],
    ['furtka', basic(), { gates: [gate({ hasWicket: true })] }],
    ['przeszklenie', basic(), { gates: [gate({ hasGlazing: true })] }],
    ['pozycja drzwi', withOpenings, changeOpening(0, { offsetM: 1.01 })],
    ['ściana drzwi', withOpenings, changeOpening(0, { wall: 'back' })],
    ['klamka drzwi', withOpenings, changeOpening(0, { hinge: 'right' })],
    ['kolor ramy okna', withOpenings, changeOpening(1, { frameColor: 'anthracite' })],
    ['szerokość wiaty', withCarport, { carportWidth: withCarport.carportWidth === 4 ? 2 : 4 }],
    ['przód wiaty', withCarport, { carportFrontWall: 'solid' }],
    ['bok wiaty', withCarport, { carportSideWall: 'solid' }],
    ['tył wiaty', withCarport, { carportBackWall: 'solid' }],
  ])('zmienia się, gdy zmienia się %s', (_label, base, patch) => {
    expect(visualKey({ ...base, ...patch })).not.toBe(visualKey(base));
  });
});

describe('widoki', () => {
  const config = normalize(
    basic({
      width: 7,
      wallHeight: 2.5,
      carportSide: 'right',
      carportSideWall: 'slats',
      gates: [gate(), gate({ id: 'g2', offsetM: 3, type: 'sectional' })],
      openings: [door('d1', 'left', 1.23), windowItem('w1', 'back', 2)],
      voivodeship: 'pomorskie',
    }),
  );
  const price = calculatePrice(config);
  const noop = (): void => undefined;
  const noImage = { url: '', isYard: false };
  const projectUrl = 'https://example.com/?cfg=abc';

  const render = (priceMode: PriceMode): string => {
    const tenant = tenantWith({ priceMode });
    const lead = {
      lead_id: 'GS-1',
      created_at: '2026-01-01T10:00:00.000Z',
      recipient: { id: 'demo', name: 'Przykładowy Producent' },
      configuration: config,
      price: toLeadPrice(price, priceMode),
      project_url: projectUrl,
    } as unknown as LeadPayload;
    return [
      createElement(ConfigPanel, {
        config,
        issues: [],
        price,
        tenant,
        onChange: noop,
        onShowYard: noop,
        onRequestQuote: noop,
      }),
      createElement(LeadOutputPreview, { config, price, tenant, projectUrl, lead: null, leadSnapshot: null, onCapture: () => noImage, onOpenForm: noop }),
      createElement(PrintSheetContent, { config, price, tenant, snapshot: noImage, lead }),
    ]
      .map((element) => renderToStaticMarkup(element))
      .join('');
  };

  it('tabela rzutu 2D podaje ścianę, wymiary i odległość każdego elementu', () => {
    const html = renderToStaticMarkup(createElement(FloorPlan2D, { config }));
    const items = listPlanItems(config);
    expect(items.map((item) => item.symbol)).toEqual(['B1', 'B2', 'D1', 'O1']);
    for (const item of items) {
      expect(html).toContain(`<td>${item.wallLabel}</td><td>${item.size} cm</td><td>${item.offsetCm} cm</td>`);
    }
    expect(html).toContain('123 cm');
    expect(html).not.toMatch(/NaN|undefined|Infinity/);
  });

  it.each(ROOFS)('rzut 2D rysuje się dla dachu %s', (roofType) => {
    const html = renderToStaticMarkup(createElement(FloorPlan2D, { config: normalize({ ...config, roofType }) }));
    expect(html).toContain(roofType.startsWith('gable') ? 'kalenica' : 'spad');
    expect(html).not.toMatch(/NaN|undefined|Infinity/);
  });

  it('ukryta cena nie zostawia żadnej kwoty w panelu, mailu, danych i na wydruku', async () => {
    const html = render('hidden');
    expect(html).toContain('Wycena indywidualna');
    // Kwota ma zawsze zapis "zł". Trzy sumy sprawdzamy też jako gołe liczby z JSON.
    expect(html).not.toMatch(/\d\s*zł/u);
    for (const amount of [price.totalGross, price.rangeLow, price.rangeHigh]) expect(html).not.toContain(String(amount));
    expect(toLeadPrice(price, 'hidden')).toMatchObject({ range_low: null, range_high: null, total_gross: null });
    const lead = { contact: { email: 'a@b.pl', phone: '600100200', name: 'A' } } as unknown as LeadPayload;
    expect(await buildEnhancedConversion(lead, null)).not.toHaveProperty('value');
  });

  it('zapytanie z trybu demo nigdy nie udaje konwersji generate_lead', async () => {
    const leadIn = (mode: LeadPayload['mode']): LeadPayload =>
      ({ lead_id: 'GS-1', mode, contact: { email: 'a@b.pl', phone: '+48600100200' } }) as unknown as LeadPayload;
    expect((await buildEnhancedConversion(leadIn('demo'), 1000)).event).toBe('demo_lead_preview');
    expect((await buildEnhancedConversion(leadIn('live'), 1000)).event).toBe('generate_lead');
  });

  it('dokładna cena i widełki pokazują właściwe kwoty', () => {
    const plain = (html: string): string => html.replace(/[\s\u00a0\u202f]/gu, '');
    expect(plain(render('exact'))).toContain(`${price.totalGross}zł`);
    expect(plain(render('exact'))).not.toContain(`${price.rangeHigh}zł`);
    expect(plain(render('range'))).toContain(`${price.rangeHigh}zł`);
  });

  it('widełki nie zdradzają klientowi dokładnej ceny w panelu ani na karcie', () => {
    const tenant = tenantWith({ priceMode: 'range' });
    const lead = {
      lead_id: 'GS-1',
      created_at: '2026-01-01T10:00:00.000Z',
      mode: 'demo' as const,
      recipient: { id: 'demo', name: 'Producent' },
      project_url: null,
    };
    // Panel z rozwiniętym rozbiciem i karta do druku mają te same pozycje co w trybie `exact`, ale bez kwot.
    const card = renderToStaticMarkup(createElement(PrintSheetContent, { config, price, tenant, snapshot: noImage, lead }));
    const panel = renderToStaticMarkup(createElement(PriceBreakdownList, { price, hasAmounts: false }));
    for (const html of [card, panel]) {
      const plain = html.replace(/[\s\u00a0\u202f]/gu, '');
      expect(html).toContain(price.items[0]!.label);
      for (const { amount } of price.items) expect(plain).not.toContain(`>${amount}zł`);
      expect(plain).not.toContain(`${price.totalGross}zł`);
    }
    expect(renderToStaticMarkup(createElement(PriceBreakdownList, { price, hasAmounts: true }))).toMatch(/\d\s*zł/u);
  });

  it('brama uchylna wystaje na rzucie przed front, a segmentowa chowa się w środku', () => {
    // Rysunek ma oś y skierowaną na zewnątrz ściany, więc wysunięcie to dodatni dolny brzeg prostokąta.
    const outerEdge = (type: GateItem['type']): number => {
      const plan = normalize(basic({ wallHeight: 2.5, gates: [gate({ type })] }));
      const html = renderToStaticMarkup(createElement(FloorPlan2D, { config: plan }));
      const [, y, height] = /<rect x="0" y="([-\d.]+)" width="[\d.]+" height="([\d.]+)" stroke=/.exec(html)!;
      return Number(y) + Number(height);
    };
    expect(outerEdge('upAndOver')).toBeCloseTo(50);
    expect(outerEdge('sectional')).toBeLessThan(0);
  });

  it('link do projektu trafia do maila i na wydruk', () => {
    expect(render('range').split(`href="${projectUrl}"`)).toHaveLength(3);
  });
});

describe('przymiarka na zdjęciu', () => {
  const PORTRAIT = 9 / 16;
  const LANDSCAPE = 16 / 9;

  it('mieści garaż na pionowym zdjęciu z telefonu', () => {
    const { left, right } = garageBounds(DEFAULT_CONFIG, DEFAULT_PLACEMENT, PORTRAIT);
    expect(left).toBeGreaterThan(-1);
    expect(right).toBeLessThan(1);
    // Bez dopasowania ten sam garaż wychodzi poza oba brzegi zdjęcia.
    const fit = PORTRAIT / 1.35;
    const raw = garageBounds(DEFAULT_CONFIG, { ...DEFAULT_PLACEMENT, scale: DEFAULT_PLACEMENT.scale / fit }, PORTRAIT);
    expect(raw.left).toBeLessThan(-1);
    expect(raw.right).toBeGreaterThan(1);
  });

  it('nie zmienia skali na zdjęciach poziomych', () => {
    const wide = garageBounds(DEFAULT_CONFIG, DEFAULT_PLACEMENT, LANDSCAPE);
    const edge = garageBounds(DEFAULT_CONFIG, DEFAULT_PLACEMENT, 1.35);
    // Pole widzenia jest stałe w pionie, więc przy tej samej skali wysokość garażu jest identyczna.
    expect(wide.top - wide.bottom).toBeCloseTo(edge.top - edge.bottom);
  });
});

describe('estimateLeadMetrics', () => {
  it('liczy marżę 18-24% i trzyma cenę leada w przedziale 60-180 zł', () => {
    const metrics = estimateLeadMetrics(10000);
    expect(metrics.marginLow).toBe(1800);
    expect(metrics.marginHigh).toBe(2400);
    for (const total of [1000, 5000, 10000, 20000, 60000]) {
      const { exclusiveLeadPrice } = estimateLeadMetrics(total);
      expect(exclusiveLeadPrice).toBeGreaterThanOrEqual(60);
      expect(exclusiveLeadPrice).toBeLessThanOrEqual(180);
    }
  });

  it('ocenia droższy projekt jako rentowny, a najtańszy jako graniczny', () => {
    expect(estimateLeadMetrics(16000).verdict).toBe('Rentowny');
    expect(estimateLeadMetrics(4500).verdict).toBe('Na granicy');
  });
});

describe('calculateLeadScore', () => {
  it('daje pełne 100 punktów najlepszemu leadowi', () => {
    expect(
      calculateLeadScore({
        timing: 'within30',
        siteStatus: 'ready',
        totalGross: 20000,
        smsVerified: true,
        hasYardPhoto: true,
      }),
    ).toEqual({ score: 100, label: 'Gorący' });
  });

  it('rozróżnia lead ciepły i informacyjny', () => {
    expect(
      calculateLeadScore({
        timing: 'months1to3',
        siteStatus: 'planned',
        totalGross: 10000,
        smsVerified: false,
        hasYardPhoto: false,
      }),
    ).toEqual({ score: 46, label: 'Ciepły' });
    expect(
      calculateLeadScore({
        timing: 'browsing',
        siteStatus: 'none',
        totalGross: 4500,
        smsVerified: false,
        hasYardPhoto: false,
      }).label,
    ).toBe('Informacyjny');
  });

  it('weryfikacja SMS i zdjęcie działki podnoszą ocenę', () => {
    const base = { timing: 'months3to6', siteStatus: 'planned', totalGross: 9000 } as const;
    const low = calculateLeadScore({ ...base, smsVerified: false, hasYardPhoto: false }).score;
    const sms = calculateLeadScore({ ...base, smsVerified: true, hasYardPhoto: false }).score;
    const both = calculateLeadScore({ ...base, smsVerified: true, hasYardPhoto: true }).score;
    expect(sms).toBeGreaterThan(low);
    expect(both).toBeGreaterThan(sms);
  });
});
