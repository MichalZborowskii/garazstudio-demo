import { formatMeters } from './format';
import {
  CORNER_MARGIN,
  DOOR_WIDTHS,
  EPS,
  LIMITS,
  MAX_DOORS,
  MAX_GATES,
  MAX_WINDOWS,
  MIN_CARPORT_CLEARANCE,
  carportEdgeHeight,
  freeGateWidth,
  maxDoorHeight,
  maxGateCount,
  maxGateHeight,
  round2,
  toCm,
  wallLength,
} from './geometry';
import { WALL_ORDER, findSlot, shrinkGates, sizeOfWindow, spreadGates, wallBlocks } from './layout';
import { FINISH_CATALOG, WALL_HEIGHTS, WALL_NAMES } from './types';
import type { AllWallSide, GarageConfig, GateItem, OpeningItem, ValidationIssue } from './types';

export interface ValidationResult {
  config: GarageConfig;
  issues: ValidationIssue[];
}

interface Range {
  min: number;
  max: number;
  step: number;
}

function clampToStep(value: number, { min, max, step }: Range): number {
  const safe = Number.isFinite(value) ? value : min;
  return round2(Math.min(max, Math.max(min, Math.round(safe / step) * step)));
}

function nearest(value: number, options: readonly number[]): number {
  return options.reduce((best, option) => (Math.abs(option - value) < Math.abs(best - value) ? option : best));
}

/** Każdy element musi mieć własny identyfikator, bo po nim panel znajduje bramę albo okno. */
function withUniqueIds<T extends { id: string }>(items: readonly T[], prefix: string): T[] {
  const used = new Set<string>();
  return items.map((item) => {
    let id = item.id;
    for (let index = 1; !id || used.has(id); index++) {
      const candidate = `${prefix}${index}`;
      if (!items.some((other) => other.id === candidate)) id = candidate;
    }
    used.add(id);
    return id === item.id ? item : { ...item, id };
  });
}

/**
 * Połać wiaty opada razem z dachem, więc stromy szczyt dałby wiatę bez przejazdu.
 * Najpierw obniżamy szczyt, a dopiero gdy to nie wystarcza, podnosimy ściany.
 */
function ensureCarportClearance(config: GarageConfig, issues: ValidationIssue[]): void {
  if (carportEdgeHeight(config) >= MIN_CARPORT_CLEARANCE - EPS) return;
  const { min, step } = LIMITS.gableRise;
  const rises: number[] = [];
  for (let rise = config.gableRise; rise >= min - EPS; rise = round2(rise - step)) rises.push(rise);

  for (const wallHeight of WALL_HEIGHTS.filter((height) => height >= config.wallHeight)) {
    for (const gableRise of rises) {
      if (carportEdgeHeight({ ...config, wallHeight, gableRise }) < MIN_CARPORT_CLEARANCE - EPS) continue;
      const changes: string[] = [];
      if (gableRise !== config.gableRise) changes.push(`szczyt ma teraz ${formatMeters(gableRise, 2)}`);
      if (wallHeight !== config.wallHeight) changes.push(`ściany mają teraz ${formatMeters(wallHeight, 2)}`);
      config.gableRise = gableRise;
      config.wallHeight = wallHeight;
      issues.push({
        code: 'carport-clearance',
        severity: 'warning',
        field: 'carportWidth',
        message: `Dach nad wiatą schodziłby za nisko, dlatego ${changes.join(', a ')}.`,
      });
      return;
    }
  }
}

function normalizeGates(config: GarageConfig, issues: ValidationIssue[]): void {
  const warn = (code: string, message: string): void => {
    issues.push({ code, severity: 'warning', field: 'gates', message });
  };
  const inform = (code: string, message: string): void => {
    issues.push({ code, severity: 'info', field: 'gates', message });
  };
  const source = config.gates.length > 0 ? config.gates : [createDefaultGate(config)];
  if (config.gates.length === 0) warn('gate-required', 'Garaż musi mieć co najmniej jedną bramę.');

  const limit = maxGateCount(config.width);
  if (source.length > limit) {
    warn(
      'gate-count',
      limit === MAX_GATES
        ? `Garaż może mieć najwyżej ${MAX_GATES} bramy.`
        : `Przy szerokości ${formatMeters(config.width)} zmieści się najwyżej ${limit === 1 ? '1 brama' : `${limit} bramy`}.`,
    );
  }

  const heightLimit = maxGateHeight(config.wallHeight);
  let isLowered = false;
  let gates = withUniqueIds(source.slice(0, limit), 'g').map((gate): GateItem => {
    const next: GateItem = {
      ...gate,
      width: clampToStep(gate.width, LIMITS.gateWidth),
      height: clampToStep(gate.height, LIMITS.gateHeight),
      offsetM: Number.isFinite(gate.offsetM) ? round2(gate.offsetM) : CORNER_MARGIN,
    };
    if (next.height > heightLimit + EPS) {
      next.height = heightLimit;
      isLowered = true;
    }
    if (next.hasWicket && next.type === 'sectional') {
      next.hasWicket = false;
      inform('gate-wicket', 'Furtkę montujemy tylko w bramie uchylnej i dwuskrzydłowej. Wyłączyliśmy ją.');
    }
    if (next.hasGlazing && next.type !== 'sectional') {
      next.hasGlazing = false;
      inform('gate-glazing', 'Okienka montujemy tylko w bramie segmentowej. Wyłączyliśmy je.');
    }
    return next;
  });
  if (isLowered) {
    warn('gate-height', `Brama musi zmieścić się pod nadprożem. Obniżyliśmy ją do ${formatMeters(heightLimit)}.`);
  }

  const total = gates.reduce((sum, gate) => sum + gate.width, 0);
  if (total > freeGateWidth(config.width, gates.length) + EPS) {
    gates = shrinkGates(gates, config.width);
    warn('gate-width', `Przy szerokości garażu ${formatMeters(config.width)} bramy były za szerokie. Zwęziliśmy je.`);
  }

  const placed = spreadGates(gates, config.width);
  if (placed.some((gate, i) => Math.abs(gate.offsetM - gates[i]!.offsetM) > EPS)) {
    warn(
      'gate-position',
      `Przesunęliśmy bramę. Od narożnika i sąsiedniej bramy musi zostać co najmniej ${toCm(CORNER_MARGIN)} cm.`,
    );
  }
  config.gates = placed;
}

function createDefaultGate(config: GarageConfig): GateItem {
  const width = Math.min(2.5, freeGateWidth(config.width, 1));
  return {
    id: 'g1',
    type: 'upAndOver',
    width,
    height: LIMITS.gateHeight.min,
    offsetM: round2((config.width - width) / 2),
    finish: config.wallFinish,
    hasAutomation: false,
    hasWicket: false,
    hasGlazing: false,
  };
}

/** Uzupełnia pola właściwe dla rodzaju otworu i usuwa pozostałe. */
function cleanOpening(opening: OpeningItem, config: GarageConfig): OpeningItem {
  const { id, kind, wall } = opening;
  const offsetM = Number.isFinite(opening.offsetM) ? round2(opening.offsetM) : CORNER_MARGIN;
  if (kind === 'door') {
    return {
      id,
      kind,
      wall,
      offsetM,
      width: nearest(opening.width, DOOR_WIDTHS),
      height: clampToStep(opening.height, LIMITS.doorHeight),
      bottom: 0,
      hinge: opening.hinge ?? 'left',
      finish: opening.finish ?? config.wallFinish,
    };
  }
  const windowVariant = opening.windowVariant ?? 'tilt80x60';
  return { id, kind, wall, offsetM, ...sizeOfWindow(windowVariant), windowVariant, frameColor: opening.frameColor ?? 'anthracite' };
}

function normalizeOpenings(config: GarageConfig, issues: ValidationIssue[]): void {
  const warn = (code: string, message: string): void => {
    issues.push({ code, severity: 'warning', field: 'openings', message });
  };
  const counts = { door: 0, window: 0 };
  const limits = { door: MAX_DOORS, window: MAX_WINDOWS };
  const kept: OpeningItem[] = [];
  let isOverLimit = false;
  const doorLimit = maxDoorHeight(config.wallHeight);

  for (const raw of withUniqueIds(config.openings, 'o')) {
    if (counts[raw.kind] >= limits[raw.kind]) {
      isOverLimit = true;
      continue;
    }
    const opening = cleanOpening(raw, config);
    const name = `${opening.kind === 'door' ? 'Drzwi' : 'Okno'} ${counts[opening.kind] + 1}`;
    if (opening.kind === 'door' && opening.height > doorLimit + EPS) {
      opening.height = doorLimit;
      warn('door-height', `${name}: obniżyliśmy skrzydło do ${formatMeters(doorLimit)}, żeby zmieściło się pod dachem.`);
    }

    const slotOn = (wall: AllWallSide): number | null =>
      findSlot(wallLength(config, wall), opening.width, opening.offsetM, wallBlocks(config.gates, kept, wall));
    const own = slotOn(opening.wall);
    if (own !== null) {
      if (Math.abs(own - opening.offsetM) > EPS) {
        warn(
          'opening-position',
          `${name}: nowa pozycja to ${toCm(own)} cm od lewego narożnika. Poprzednie miejsce było zajęte albo za blisko narożnika.`,
        );
        opening.offsetM = own;
      }
    } else {
      const target = WALL_ORDER.find((wall) => wall !== opening.wall && slotOn(wall) !== null);
      if (!target) {
        warn('opening-removed', `${name}: na żadnej ścianie nie ma już miejsca, dlatego usunęliśmy ten element.`);
        continue;
      }
      warn(
        'opening-wall',
        `${name}: ściana ${WALL_NAMES[opening.wall]} jest pełna. Nowe miejsce to ściana ${WALL_NAMES[target]}.`,
      );
      opening.offsetM = slotOn(target)!;
      opening.wall = target;
    }
    counts[opening.kind]++;
    kept.push(opening);
  }
  if (isOverLimit) {
    warn('opening-limit', `Garaż może mieć najwyżej ${MAX_DOORS} drzwi i ${MAX_WINDOWS} okien. Pominęliśmy nadmiarowe.`);
  }
  config.openings = kept;
}

function normalizeHiddenRoof(config: GarageConfig, issues: ValidationIssue[]): void {
  if (config.roofType !== 'hidden') return;
  if (config.roofCover === 'tile') {
    config.roofCover = 'trapez';
    issues.push({
      code: 'hidden-roof-cover',
      severity: 'warning',
      field: 'roofCover',
      message: 'Ukryty spad jest zbyt płaski na blachodachówkę. Wybraliśmy blachę trapezową.',
    });
  }
  if (FINISH_CATALOG[config.trimFinish].isWood) {
    config.trimFinish = 'ral7016';
    issues.push({
      code: 'hidden-roof-trim',
      severity: 'warning',
      field: 'trimFinish',
      message: 'Attykę wykonuje się z gładkiej blachy. Ustawiliśmy obróbki w kolorze grafit RAL 7016.',
    });
  }
  issues.push({
    code: 'hidden-roof-info',
    severity: 'info',
    field: 'roofType',
    message: 'Attyka zasłania dach z czterech stron. Woda spływa do tyłu po ukrytym spadzie.',
  });
}

/**
 * Doprowadza konfigurację do stanu możliwego do wykonania.
 * Nie zmienia obiektu wejściowego. Ponowne wywołanie na wyniku niczego już nie koryguje.
 */
export function validateAndNormalizeConfig(input: GarageConfig): ValidationResult {
  const issues: ValidationIssue[] = [];
  const config: GarageConfig = {
    ...input,
    width: clampToStep(input.width, LIMITS.width),
    length: clampToStep(input.length, LIMITS.length),
    wallHeight: nearest(input.wallHeight, WALL_HEIGHTS),
    gableRise: clampToStep(input.gableRise, LIMITS.gableRise),
  };

  // Kolejność ma znaczenie: wiata może podnieść ściany, a od nich zależy wysokość bramy.
  // Bramy mają pierwszeństwo na froncie, więc drzwi i okna układamy po nich.
  ensureCarportClearance(config, issues);
  normalizeGates(config, issues);
  normalizeOpenings(config, issues);
  normalizeHiddenRoof(config, issues);

  return { config, issues };
}
