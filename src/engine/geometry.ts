import type { AllWallSide, GarageConfig, GateItem, OpeningItem, RoofType } from './types';

/**
 * Wspólna geometria garażu, używana przez reguły, cenę, rzut 2D i model 3D.
 * Układ: x w prawo (patrząc na front), y w górę, z w stronę patrzącego.
 * Front stoi na z = +length / 2, środek garażu leży w punkcie (0, 0, 0).
 */

/** Różnica wysokości dachu jednospadowego w przód lub w tył oraz w bok. */
export const DEPTH_RISE = 0.25;
export const SIDE_RISE = 0.3;
export const HIDDEN_RISE = 0.15;
/** Wysokość górnej krawędzi attyki ponad `wallHeight`. */
export const PARAPET_RISE = 0.32;

export const LIMITS = {
  width: { min: 3, max: 12, step: 0.5 },
  length: { min: 3, max: 10, step: 0.5 },
  gableRise: { min: 0.45, max: 1.2, step: 0.05 },
  gateWidth: { min: 2, max: 5.5, step: 0.1 },
  gateHeight: { min: 1.9, max: 3.1, step: 0.1 },
  doorHeight: { min: 2, max: 2.2, step: 0.1 },
} as const;

export const MAX_GATES = 3;
export const MAX_DOORS = 4;
export const MAX_WINDOWS = 6;
export const DOOR_WIDTHS: readonly number[] = [0.9, 1];

/** Najmniejsza odległość otworu od narożnika ściany. */
export const CORNER_MARGIN = 0.25;
/** Najmniejszy odstęp między otworami oraz między dwiema bramami. */
export const OPENING_GAP = 0.2;
export const GATE_GAP = 0.25;
/** Miejsce na nadproże nad bramą oraz nad drzwiami i oknem. */
export const GATE_HEADROOM = 0.13;
export const OPENING_HEADROOM = 0.08;
/** Najniższa dopuszczalna wysokość zewnętrznej krawędzi wiaty. */
export const MIN_CARPORT_CLEARANCE = 1.75;

/** Tolerancja porównań w metrach. */
export const EPS = 1e-6;

/** Usuwa błędy zaokrągleń typu 2.3000000000000003. */
export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export const toCm = (meters: number): number => Math.round(meters * 100);

const floorToStep = (value: number): number => Math.floor(value * 10 + EPS) / 10;

export const isGableRoof = (roofType: RoofType): boolean => roofType === 'gable' || roofType === 'gableFrontBack';

/** Wysokość połaci (linia górnej krawędzi ściany). Działa także poza obrysem, pod wiatą. */
export function roofHeightAt(config: GarageConfig, x: number, z: number): number {
  const { width, length, wallHeight, roofType, gableRise } = config;
  /** 0 przy tylnej ścianie, 1 przy froncie. */
  const frontRatio = (z + length / 2) / length;
  /** 0 przy lewej ścianie, 1 przy prawej. */
  const rightRatio = (x + width / 2) / width;
  switch (roofType) {
    case 'hidden':
      return wallHeight + HIDDEN_RISE * frontRatio;
    case 'gable':
      return wallHeight + gableRise * (1 - Math.abs(x) / (width / 2));
    case 'gableFrontBack':
      return wallHeight + gableRise * (1 - Math.abs(z) / (length / 2));
    case 'rear':
      return wallHeight + DEPTH_RISE * frontRatio;
    case 'front':
      return wallHeight + DEPTH_RISE * (1 - frontRatio);
    case 'right':
      return wallHeight + SIDE_RISE * (1 - rightRatio);
    case 'left':
      return wallHeight + SIDE_RISE * rightRatio;
  }
}

/** Najwyższy punkt garażu razem z attyką. */
export function peakHeight(config: GarageConfig): number {
  const { roofType, wallHeight } = config;
  if (roofType === 'hidden') return wallHeight + PARAPET_RISE;
  if (isGableRoof(roofType)) return wallHeight + config.gableRise;
  return wallHeight + (roofType === 'left' || roofType === 'right' ? SIDE_RISE : DEPTH_RISE);
}

export interface Footprint {
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
}

/** Obrys całości, razem z wiatą. */
export function getFootprint(config: GarageConfig): Footprint {
  const { width, length, carportSide, carportWidth } = config;
  return {
    xMin: -width / 2 - (carportSide === 'left' ? carportWidth : 0),
    xMax: width / 2 + (carportSide === 'right' ? carportWidth : 0),
    zMin: -length / 2,
    zMax: length / 2,
  };
}

/** Najniższy punkt zewnętrznej krawędzi wiaty. Bez wiaty zwraca nieskończoność. */
export function carportEdgeHeight(config: GarageConfig): number {
  if (config.carportSide === 'none') return Infinity;
  const { xMin, xMax, zMin, zMax } = getFootprint(config);
  const x = config.carportSide === 'left' ? xMin : xMax;
  return Math.min(roofHeightAt(config, x, zMin), roofHeightAt(config, x, zMax));
}

/* ---------- Bramy i otwory na ścianach ---------- */

export function wallLength(config: GarageConfig, wall: AllWallSide): number {
  return wall === 'front' || wall === 'back' ? config.width : config.length;
}

/**
 * Punkt na ścianie w rzucie z góry. `u` to odległość od środka ściany w prawo, patrząc z zewnątrz.
 * `inset` przesuwa punkt do wnętrza garażu.
 */
export function wallPoint(config: GarageConfig, wall: AllWallSide, u: number, inset = 0): readonly [number, number] {
  const x = config.width / 2 - inset;
  const z = config.length / 2 - inset;
  switch (wall) {
    case 'front':
      return [u, z];
    case 'back':
      return [-u, -z];
    case 'right':
      return [x, -u];
    case 'left':
      return [-x, u];
  }
}

/** Otwór w układzie ściany: `center` liczymy od środka ściany, patrząc z zewnątrz. */
export interface WallOpening {
  kind: 'gate' | 'door' | 'window';
  center: number;
  width: number;
  height: number;
  bottom: number;
}

const centerOf = (length: number, item: { offsetM: number; width: number }): number =>
  item.offsetM + item.width / 2 - length / 2;

export function gateCenter(config: GarageConfig, gate: GateItem): number {
  return centerOf(config.width, gate);
}

export function openingCenter(config: GarageConfig, opening: OpeningItem): number {
  return centerOf(wallLength(config, opening.wall), opening);
}

/** Wszystkie otwory jednej ściany, razem z bramami na froncie. */
export function getWallOpenings(config: GarageConfig, wall: AllWallSide): WallOpening[] {
  const gates =
    wall === 'front'
      ? config.gates.map((gate): WallOpening => ({
          kind: 'gate',
          center: gateCenter(config, gate),
          width: gate.width,
          height: gate.height,
          bottom: 0,
        }))
      : [];
  const openings = config.openings
    .filter((opening) => opening.wall === wall)
    .map((opening): WallOpening => ({
      kind: opening.kind,
      center: openingCenter(config, opening),
      width: opening.width,
      height: opening.height,
      bottom: opening.bottom,
    }));
  return [...gates, ...openings];
}

/**
 * Najwyższa brama pod danym okapem. Liczymy od najniższego punktu dachu, bo prowadnice
 * bramy biegną w głąb garażu na stałej wysokości.
 */
export function maxGateHeight(wallHeight: number): number {
  return Math.min(LIMITS.gateHeight.max, floorToStep(wallHeight - GATE_HEADROOM));
}

export function maxDoorHeight(wallHeight: number): number {
  return Math.min(LIMITS.doorHeight.max, floorToStep(wallHeight - OPENING_HEADROOM));
}

/** Łączna szerokość dostępna dla podanej liczby bram. */
export function freeGateWidth(width: number, gateCount: number): number {
  return round2(width - 2 * CORNER_MARGIN - (gateCount - 1) * GATE_GAP);
}

/** Ile bram o najmniejszej szerokości mieści się na froncie. */
export function maxGateCount(width: number): number {
  let count = 1;
  while (count < MAX_GATES && freeGateWidth(width, count + 1) >= (count + 1) * LIMITS.gateWidth.min - EPS) count++;
  return count;
}

/** Największa szerokość bramy przy niezmienionych pozostałych bramach. */
export function maxGateWidth(config: GarageConfig, gateId: string): number {
  const others = config.gates.filter((gate) => gate.id !== gateId);
  const taken = others.reduce((sum, gate) => sum + gate.width, 0);
  const free = freeGateWidth(config.width, config.gates.length) - taken;
  return Math.min(LIMITS.gateWidth.max, floorToStep(free));
}

/**
 * Klucz wyglądu modelu 3D. Pomija województwo i kotwiczenie, bo zmieniają tylko cenę.
 * Wzmocnienie pod PV zostaje w kluczu: zagęszcza płatwie widoczne po zdjęciu dachu.
 */
export function visualKey(config: GarageConfig): string {
  return JSON.stringify({ ...config, voivodeship: undefined, hasAnchoring: undefined });
}
