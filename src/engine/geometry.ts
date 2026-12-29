import type { GarageConfig, WallSide } from './types';

/**
 * Wspólna geometria garażu, używana przez reguły, cenę i model 3D.
 * Układ: x w prawo (patrząc na bramę), y w górę, z w stronę patrzącego.
 * Front stoi na z = +length / 2, środek garażu leży w punkcie (0, 0, 0).
 */

export const REAR_RISE = 0.25;
export const RIGHT_RISE = 0.3;
export const GABLE_RISE = 0.55;
export const HIDDEN_RISE = 0.15;
/** Wysokość górnej krawędzi attyki ponad `wallHeight`. */
export const PARAPET_RISE = 0.32;

export const GATE_SIDE_MARGIN = 0.25;
export const GATE_GAP = 0.3;
export const GATE_HEADROOM = 0.13;
export const MIN_GATE_WIDTH = 2;
export const MIN_GATE_HEIGHT = 1.9;
export const MIN_TWO_GATES_WIDTH = 5.5;
/** Najniższa dopuszczalna wysokość zewnętrznej krawędzi wiaty. */
export const MIN_CARPORT_CLEARANCE = 1.75;

export const DOOR_WIDTH = 0.9;
export const DOOR_HEIGHT = 2;
export const WINDOW_WIDTH = 0.9;
export const WINDOW_HEIGHT = 0.6;
export const WINDOW_SILL = 1.25;
/** Od tej długości ściany mieszczą się na niej drzwi i okno obok siebie. */
export const SHARED_WALL_MIN_LENGTH = 4.5;

/** Usuwa błędy zaokrągleń typu 2.3000000000000003. */
export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Wysokość połaci (linia górnej krawędzi ściany). Działa także poza obrysem, pod wiatą. */
export function roofHeightAt(config: GarageConfig, x: number, z: number): number {
  const { width, length, wallHeight, roofType } = config;
  const frontRatio = (z + length / 2) / length;
  switch (roofType) {
    case 'rear':
      return wallHeight + REAR_RISE * frontRatio;
    case 'hidden':
      return wallHeight + HIDDEN_RISE * frontRatio;
    case 'right':
      return wallHeight + RIGHT_RISE * ((width / 2 - x) / width);
    case 'gable':
      return wallHeight + GABLE_RISE * (1 - Math.abs(x) / (width / 2));
  }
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

export function maxGateHeight(wallHeight: number): number {
  return round2(wallHeight - GATE_HEADROOM);
}

/** Największa szerokość jednej bramy, zaokrąglona w dół do 10 cm. */
export function maxGateWidth(width: number, gateCount: 1 | 2): number {
  const free = width - 2 * GATE_SIDE_MARGIN - (gateCount - 1) * GATE_GAP;
  return Math.floor((free / gateCount) * 10 + 1e-6) / 10;
}

/** Środki bram na osi x. */
export function getGateCenters(config: GarageConfig): number[] {
  if (config.gateCount === 1) return [0];
  const free = config.width - 2 * config.gateWidth;
  const gap = Math.max(GATE_GAP, free / 3);
  const offset = (gap + config.gateWidth) / 2;
  return [-offset, offset];
}

export interface WallOpening {
  kind: 'door' | 'window';
  /** Środek otworu względem środka ściany, patrząc z zewnątrz. */
  center: number;
  width: number;
  height: number;
  bottom: number;
}

export function wallLength(config: GarageConfig, wall: WallSide): number {
  return wall === 'back' ? config.width : config.length;
}

export function getWallOpenings(config: GarageConfig, wall: WallSide): WallOpening[] {
  const length = wallLength(config, wall);
  const hasDoor = config.hasSideDoor && config.sideDoorWall === wall;
  const hasWindow = config.hasWindow && config.windowWall === wall;
  const shift = hasDoor && hasWindow ? length / 4 : 0;
  const openings: WallOpening[] = [];
  if (hasDoor) {
    openings.push({ kind: 'door', center: -shift, width: DOOR_WIDTH, height: DOOR_HEIGHT, bottom: 0 });
  }
  if (hasWindow) {
    openings.push({
      kind: 'window',
      center: shift,
      width: WINDOW_WIDTH,
      height: WINDOW_HEIGHT,
      bottom: WINDOW_SILL,
    });
  }
  return openings;
}

/**
 * Klucz wyglądu modelu 3D. Pomija województwo, bo zmienia ono tylko transport w cenie.
 * Wzmocnienie pod PV zostaje w kluczu: zagęszcza płatwie widoczne po zdjęciu dachu.
 */
export function visualKey(config: GarageConfig): string {
  return JSON.stringify({ ...config, voivodeship: undefined });
}
