import { formatMeters } from './format';
import {
  MIN_CARPORT_CLEARANCE,
  MIN_GATE_HEIGHT,
  MIN_GATE_WIDTH,
  MIN_TWO_GATES_WIDTH,
  SHARED_WALL_MIN_LENGTH,
  carportEdgeHeight,
  maxGateHeight,
  maxGateWidth,
  round2,
  wallLength,
} from './geometry';
import { FINISH_CATALOG, WALL_HEIGHTS, WALL_LABELS } from './types';
import type { GarageConfig, ValidationIssue, WallSide } from './types';

export interface ValidationResult {
  config: GarageConfig;
  issues: ValidationIssue[];
}

function clampToStep(value: number, min: number, max: number, step: number): number {
  const safe = Number.isFinite(value) ? value : min;
  return round2(Math.min(max, Math.max(min, Math.round(safe / step) * step)));
}

function nearestWallHeight(value: number): number {
  return WALL_HEIGHTS.reduce((best, h) => (Math.abs(h - value) < Math.abs(best - value) ? h : best));
}

const wallName = (wall: WallSide): string => WALL_LABELS[wall].toLowerCase();

/** Przy dachu dwuspadowym połać wiaty opada, więc niski garaż dałby wiatę bez przejazdu. */
function ensureCarportClearance(config: GarageConfig, issues: ValidationIssue[]): void {
  if (carportEdgeHeight(config) >= MIN_CARPORT_CLEARANCE) return;

  const widths = config.carportWidth === 3 ? ([3, 2] as const) : ([2] as const);
  for (const carportWidth of widths) {
    const wallHeight = WALL_HEIGHTS.find(
      (h) =>
        h >= config.wallHeight &&
        carportEdgeHeight({ ...config, carportWidth, wallHeight: h }) >= MIN_CARPORT_CLEARANCE,
    );
    if (wallHeight === undefined) continue;
    const changes: string[] = [];
    if (carportWidth !== config.carportWidth) changes.push(`zwęziliśmy wiatę do ${carportWidth} m`);
    if (wallHeight !== config.wallHeight) changes.push(`podnieśliśmy ściany do ${formatMeters(wallHeight, 2)}`);
    config.carportWidth = carportWidth;
    config.wallHeight = wallHeight;
    issues.push({
      code: 'carport-clearance',
      severity: 'warning',
      field: 'carportWidth',
      message: `Połać dachu nad wiatą schodziłaby za nisko, dlatego ${changes.join(' i ')}.`,
    });
    return;
  }
}

function normalizeGates(config: GarageConfig, issues: ValidationIssue[]): void {
  if (config.gateCount === 2 && config.width < MIN_TWO_GATES_WIDTH) {
    config.gateCount = 1;
    issues.push({
      code: 'two-gates-width',
      severity: 'warning',
      field: 'gateCount',
      message: `Dwie bramy wymagają szerokości co najmniej ${formatMeters(MIN_TWO_GATES_WIDTH)}. Ustawiliśmy jedną bramę.`,
    });
  }

  config.gateHeight = round2(Math.max(MIN_GATE_HEIGHT, config.gateHeight));
  const heightLimit = maxGateHeight(config.wallHeight);
  if (config.gateHeight > heightLimit) {
    config.gateHeight = heightLimit;
    issues.push({
      code: 'gate-height',
      severity: 'warning',
      field: 'gateHeight',
      message: `Brama musi zmieścić się pod nadprożem. Obniżyliśmy ją do ${formatMeters(heightLimit, 2)}.`,
    });
  }

  config.gateWidth = round2(Math.max(MIN_GATE_WIDTH, config.gateWidth));
  const widthLimit = maxGateWidth(config.width, config.gateCount);
  if (config.gateWidth > widthLimit) {
    config.gateWidth = widthLimit;
    issues.push({
      code: 'gate-width',
      severity: 'warning',
      field: 'gateWidth',
      message: `Przy szerokości garażu ${formatMeters(config.width)} brama może mieć najwyżej ${formatMeters(widthLimit)}. Skorygowaliśmy wymiar.`,
    });
  }
}

function normalizeOpenings(config: GarageConfig, issues: ValidationIssue[]): void {
  const side = config.carportSide;
  if (side !== 'none') {
    const opposite: WallSide = side === 'left' ? 'right' : 'left';
    if (config.hasSideDoor && config.sideDoorWall === side) {
      config.sideDoorWall = opposite;
      issues.push({
        code: 'door-carport',
        severity: 'warning',
        field: 'sideDoorWall',
        message: `Drzwi kolidowały z wiatą. Nowe miejsce: ściana ${wallName(opposite)}.`,
      });
    }
    if (config.hasWindow && config.windowWall === side) {
      const doorOnOpposite = config.hasSideDoor && config.sideDoorWall === opposite;
      const target: WallSide = doorOnOpposite ? 'back' : opposite;
      config.windowWall = target;
      issues.push({
        code: 'window-carport',
        severity: 'warning',
        field: 'windowWall',
        message: `Okno kolidowało z wiatą. Nowe miejsce: ściana ${wallName(target)}.`,
      });
    }
  }

  const sameWall = config.hasSideDoor && config.hasWindow && config.sideDoorWall === config.windowWall;
  if (sameWall && wallLength(config, config.windowWall) < SHARED_WALL_MIN_LENGTH) {
    const candidates: WallSide[] = ['back', 'right', 'left'];
    const target = candidates.find((wall) => wall !== config.sideDoorWall && wall !== side);
    if (target) {
      config.windowWall = target;
      issues.push({
        code: 'door-window-collision',
        severity: 'warning',
        field: 'windowWall',
        message: `Drzwi i okno nie mieszczą się na jednej ścianie. Nowe miejsce okna: ściana ${wallName(target)}.`,
      });
    }
  }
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
    width: clampToStep(input.width, 3, 9, 0.5),
    length: clampToStep(input.length, 4, 8, 0.5),
    wallHeight: nearestWallHeight(input.wallHeight),
  };

  // Kolejność ma znaczenie: wiata może podnieść ściany, a od nich zależy wysokość bramy.
  ensureCarportClearance(config, issues);
  normalizeGates(config, issues);
  normalizeOpenings(config, issues);
  normalizeHiddenRoof(config, issues);

  return { config, issues };
}
