import { describe, expect, it } from 'vitest';
import {
  MIN_CARPORT_CLEARANCE,
  carportEdgeHeight,
  getGateCenters,
  getWallOpenings,
  roofHeightAt,
  visualKey,
} from '../geometry';
import { calculateLeadScore, calculatePrice, estimateLeadMetrics } from '../pricing';
import { validateAndNormalizeConfig } from '../rules';
import { DEFAULT_CONFIG, SAMPLE_PRESETS, VOIVODESHIPS, WALL_HEIGHTS } from '../types';
import type { GarageConfig } from '../types';

const make = (patch: Partial<GarageConfig> = {}): GarageConfig => ({ ...DEFAULT_CONFIG, ...patch });

const basic = (patch: Partial<GarageConfig> = {}): GarageConfig =>
  make({
    width: 3,
    length: 5,
    wallHeight: 2.13,
    roofType: 'rear',
    gateFinish: 'ral7016',
    gateType: 'doubleLeaf',
    gateWidth: 2.4,
    gateHeight: 2,
    hasAutomation: false,
    hasGutters: false,
    hasAntiCondensation: false,
    ...patch,
  });

const codes = (config: GarageConfig): string[] =>
  validateAndNormalizeConfig(config).issues.map((issue) => issue.code);

/** Wszystkie sensowne kombinacje, na których sprawdzamy niezmienniki reguł. */
function* combinations(): Generator<GarageConfig> {
  for (const width of [3, 4.5, 5, 5.5, 6, 9])
    for (const length of [4, 5, 8])
      for (const wallHeight of WALL_HEIGHTS)
        for (const roofType of ['rear', 'gable', 'right', 'hidden'] as const)
          for (const gateCount of [1, 2] as const)
            for (const carportSide of ['none', 'left', 'right'] as const)
              for (const carportWidth of [2, 3] as const)
                for (const wall of ['left', 'right', 'back'] as const)
                  yield make({
                    width,
                    length,
                    wallHeight,
                    roofType,
                    gateCount,
                    gateWidth: 9,
                    gateHeight: 3,
                    carportSide,
                    carportWidth,
                    hasSideDoor: true,
                    hasWindow: true,
                    sideDoorWall: wall,
                    windowWall: wall,
                  });
}

describe('validateAndNormalizeConfig', () => {
  it('nie zmienia obiektu wejściowego', () => {
    const input = make({ width: 4, gateCount: 2 });
    const copy = structuredClone(input);
    validateAndNormalizeConfig(input);
    expect(input).toEqual(copy);
  });

  it.each([3, 4, 5])('blokuje 2 bramy przy szerokości %s m', (width) => {
    const { config, issues } = validateAndNormalizeConfig(make({ width, gateCount: 2 }));
    expect(config.gateCount).toBe(1);
    expect(issues.some((i) => i.code === 'two-gates-width' && i.severity === 'warning')).toBe(true);
  });

  it.each([5.5, 6, 9])('dopuszcza 2 bramy przy szerokości %s m', (width) => {
    const { config } = validateAndNormalizeConfig(make({ width, gateCount: 2, gateWidth: 2.3 }));
    expect(config.gateCount).toBe(2);
    expect(config.gateWidth).toBe(2.3);
  });

  it('obcina wysokość bramy do wysokości ściany minus 0,13 m', () => {
    const { config, issues } = validateAndNormalizeConfig(make({ wallHeight: 2.13, gateHeight: 2.4 }));
    expect(config.gateHeight).toBe(2);
    expect(issues.map((i) => i.code)).toContain('gate-height');
  });

  it('koryguje szerokość bram do słupków i odstępu', () => {
    expect(validateAndNormalizeConfig(make({ width: 3, gateWidth: 4.5 })).config.gateWidth).toBe(2.5);
    expect(validateAndNormalizeConfig(make({ width: 5.5, gateCount: 2, gateWidth: 3 })).config.gateWidth).toBe(2.3);
  });

  it('przenosi drzwi i okno ze ściany od strony wiaty', () => {
    const { config, issues } = validateAndNormalizeConfig(
      make({ carportSide: 'right', hasSideDoor: true, sideDoorWall: 'right', hasWindow: true, windowWall: 'right' }),
    );
    expect(config.sideDoorWall).toBe('left');
    expect(config.windowWall).toBe('back');
    expect(issues.map((i) => i.code)).toEqual(expect.arrayContaining(['door-carport', 'window-carport']));
  });

  it('przenosi okno, gdy ściana jest za krótka na drzwi i okno', () => {
    const { config, issues } = validateAndNormalizeConfig(
      make({ length: 4, hasSideDoor: true, sideDoorWall: 'left', hasWindow: true, windowWall: 'left' }),
    );
    expect(config.windowWall).toBe('back');
    expect(issues.map((i) => i.code)).toContain('door-window-collision');
  });

  it('zostawia drzwi i okno na wspólnej długiej ścianie bez kolizji', () => {
    const { config } = validateAndNormalizeConfig(
      make({ length: 5, hasSideDoor: true, sideDoorWall: 'left', hasWindow: true, windowWall: 'left' }),
    );
    expect(config.windowWall).toBe('left');
    expect(getWallOpenings(config, 'left')).toHaveLength(2);
  });

  it('dla attyki wymusza gładką obróbkę i blachę trapezową', () => {
    const { config, issues } = validateAndNormalizeConfig(
      make({ roofType: 'hidden', trimFinish: 'goldenOak', roofCover: 'tile' }),
    );
    expect(config.trimFinish).toBe('ral7016');
    expect(config.roofCover).toBe('trapez');
    expect(issues.some((i) => i.code === 'hidden-roof-info' && i.severity === 'info')).toBe(true);
    expect(codes(make({ roofType: 'gable' }))).not.toContain('hidden-roof-info');
  });

  it('podnosi ściany, gdy połać dwuspadowa nad wiatą schodzi za nisko', () => {
    const { config, issues } = validateAndNormalizeConfig(
      make({ width: 4, wallHeight: 2.13, roofType: 'gable', carportSide: 'left', carportWidth: 3 }),
    );
    expect(config.wallHeight).toBe(2.73);
    expect(issues.map((i) => i.code)).toContain('carport-clearance');
  });

  it('normalizuje wymiary spoza zakresu', () => {
    const { config } = validateAndNormalizeConfig(make({ width: 20, length: 1, wallHeight: 2.4 }));
    expect([config.width, config.length, config.wallHeight]).toEqual([9, 4, 2.33]);
  });

  it('utrzymuje wszystkie niezmienniki dla każdej kombinacji i jest idempotentna', () => {
    for (const input of combinations()) {
      const { config } = validateAndNormalizeConfig(input);
      const again = validateAndNormalizeConfig(config);
      expect(again.config).toEqual(config);
      expect(again.issues.filter((i) => i.severity === 'warning')).toEqual([]);

      expect(config.gateHeight).toBeLessThanOrEqual(config.wallHeight - 0.13 + 1e-6);
      const centers = getGateCenters(config);
      const outer = Math.max(...centers) + config.gateWidth / 2;
      expect(config.width / 2 - outer).toBeGreaterThanOrEqual(0.25 - 1e-6);
      if (centers.length === 2) {
        expect(centers[1]! - centers[0]! - config.gateWidth).toBeGreaterThanOrEqual(0.3 - 1e-6);
      }

      expect(config.sideDoorWall).not.toBe(config.carportSide);
      expect(config.windowWall).not.toBe(config.carportSide);
      for (const wall of ['left', 'right', 'back'] as const) {
        const [a, b] = getWallOpenings(config, wall);
        if (a && b) {
          expect(Math.abs(a.center - b.center)).toBeGreaterThan((a.width + b.width) / 2 + 0.2);
        }
      }
      expect(carportEdgeHeight(config)).toBeGreaterThanOrEqual(MIN_CARPORT_CLEARANCE);
    }
  });

  it.each(SAMPLE_PRESETS)('preset $id nie wymaga żadnej korekty', (preset) => {
    const { config, issues } = validateAndNormalizeConfig(preset.config);
    expect(config).toEqual(preset.config);
    expect(issues.filter((i) => i.severity === 'warning')).toEqual([]);
  });
});

describe('roofHeightAt', () => {
  it('opisuje cztery typy dachów', () => {
    const at = (patch: Partial<GarageConfig>, x: number, z: number) =>
      roofHeightAt(make({ width: 6, length: 6, wallHeight: 2.13, ...patch }), x, z);
    expect(at({ roofType: 'rear' }, 0, 3) - at({ roofType: 'rear' }, 0, -3)).toBeCloseTo(0.25);
    expect(at({ roofType: 'right' }, -3, 0) - at({ roofType: 'right' }, 3, 0)).toBeCloseTo(0.3);
    expect(at({ roofType: 'gable' }, 0, 0) - at({ roofType: 'gable' }, 3, 0)).toBeCloseTo(0.55);
    expect(at({ roofType: 'gable' }, 3, 0)).toBeCloseTo(at({ roofType: 'gable' }, -3, 0));
  });
});

describe('calculatePrice', () => {
  it('sumuje pozycje do ceny całkowitej i mieści ją w widełkach', () => {
    for (const input of combinations()) {
      const price = calculatePrice(validateAndNormalizeConfig(input).config);
      const sum = price.items.reduce((acc, item) => acc + item.amount, 0);
      expect(sum).toBe(price.totalGross);
      expect(price.subtotalGross + price.transportGross).toBe(price.totalGross);
      expect(price.rangeLow).toBeLessThan(price.totalGross);
      expect(price.rangeHigh).toBeGreaterThan(price.totalGross);
      expect(price.rangeLow % 100).toBe(0);
      expect(price.rangeHigh % 100).toBe(0);
    }
  });

  it('rośnie wraz z szerokością, długością i wysokością', () => {
    const ascending = (values: number[]) =>
      values.every((value, index) => index === 0 || value > values[index - 1]!);
    const steps = (from: number, to: number) =>
      Array.from({ length: (to - from) * 2 + 1 }, (_, i) => from + i * 0.5);
    for (const roofType of ['rear', 'gable', 'right', 'hidden'] as const) {
      expect(ascending(steps(3, 9).map((width) => calculatePrice(basic({ width, roofType })).totalGross))).toBe(true);
      expect(ascending(steps(4, 8).map((length) => calculatePrice(basic({ length, roofType })).totalGross))).toBe(true);
      expect(
        ascending(WALL_HEIGHTS.map((wallHeight) => calculatePrice(basic({ wallHeight, roofType })).totalGross)),
      ).toBe(true);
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
    ['hasAutomation', 'automation'],
    ['hasSideDoor', 'sideDoor'],
    ['hasWindow', 'window'],
    ['hasGutters', 'gutters'],
    ['hasAntiCondensation', 'antiCondensation'],
    ['hasPvReinforcement', 'pv'],
  ] as const)('opcja %s dodaje pozycję %s', (field, id) => {
    const without = calculatePrice(basic({ [field]: false }));
    const withOption = calculatePrice(basic({ [field]: true }));
    expect(without.items.some((i) => i.id === id)).toBe(false);
    expect(withOption.items.some((i) => i.id === id)).toBe(true);
    expect(withOption.totalGross).toBeGreaterThan(without.totalGross);
  });

  it('ściankę ażurową liczy tylko razem z wiatą', () => {
    const ids = (config: GarageConfig) => calculatePrice(config).items.map((i) => i.id);
    expect(ids(basic({ carportBackWall: true }))).not.toContain('carportBackWall');
    expect(ids(basic({ carportBackWall: true, carportSide: 'left' }))).toContain('carportBackWall');
  });
});

describe('visualKey', () => {
  it('nie zmienia się razem z województwem', () => {
    expect(visualKey(make({ voivodeship: 'pomorskie' }))).toBe(visualKey(make({ voivodeship: 'slaskie' })));
  });

  it('zmienia się razem z polami widocznymi w 3D, także ze wzmocnieniem pod PV', () => {
    const base = visualKey(make());
    const patches: Partial<GarageConfig>[] = [
      { width: 5 },
      { wallFinish: 'walnut' },
      { groundStyle: 'grass' },
      { hasPvReinforcement: true },
    ];
    for (const patch of patches) expect(visualKey(make(patch))).not.toBe(base);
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
