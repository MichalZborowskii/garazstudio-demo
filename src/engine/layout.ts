import {
  CORNER_MARGIN,
  DOOR_WIDTHS,
  EPS,
  GATE_GAP,
  LIMITS,
  MAX_DOORS,
  MAX_GATES,
  MAX_WINDOWS,
  OPENING_GAP,
  freeGateWidth,
  maxGateCount,
  round2,
  wallLength,
} from './geometry';
import { WINDOW_VARIANTS } from './types';
import type { AllWallSide, GarageConfig, GateItem, OpeningItem, OpeningKind } from './types';

/**
 * Układanie bram, drzwi i okien wzdłuż ściany. Pozycje to odległości lewej krawędzi
 * od lewego narożnika, patrząc z zewnątrz. Funkcje nie zmieniają obiektów wejściowych.
 */

interface Block {
  from: number;
  to: number;
  gap: number;
}

type Span = Pick<GateItem, 'offsetM' | 'width'>;

const toBlock = ({ offsetM, width }: Span, gap: number): Block => ({ from: offsetM, to: offsetM + width, gap });

/** Wolne miejsce najbliższe pozycji `desired` albo null, gdy element się nie mieści. */
export function findSlot(length: number, width: number, desired: number, blocks: readonly Block[]): number | null {
  const min = CORNER_MARGIN;
  const max = length - CORNER_MARGIN - width;
  if (max < min - EPS) return null;
  const wanted = Number.isFinite(desired) ? desired : min;
  const candidates = [
    Math.min(max, Math.max(min, wanted)),
    ...blocks.flatMap((block) => [block.from - block.gap - width, block.to + block.gap]),
  ].map(round2);
  const isFree = (offset: number): boolean =>
    offset >= min - EPS &&
    offset <= max + EPS &&
    blocks.every((b) => offset + width <= b.from - b.gap + EPS || offset >= b.to + b.gap - EPS);
  return candidates
    .filter(isFree)
    .reduce<number | null>(
      (best, offset) => (best === null || Math.abs(offset - wanted) < Math.abs(best - wanted) ? offset : best),
      null,
    );
}

/** Zajęte miejsca na ścianie: bramy na froncie i podane drzwi oraz okna. */
export function wallBlocks(
  gates: readonly GateItem[],
  openings: readonly OpeningItem[],
  wall: AllWallSide,
): Block[] {
  return [
    ...(wall === 'front' ? gates.map((gate) => toBlock(gate, OPENING_GAP)) : []),
    ...openings.filter((opening) => opening.wall === wall).map((opening) => toBlock(opening, OPENING_GAP)),
  ];
}

/** Rozsuwa bramy najmniejszym możliwym ruchem. Zakłada, że ich łączna szerokość mieści się na froncie. */
export function spreadGates(gates: readonly GateItem[], width: number): GateItem[] {
  const sorted = [...gates].sort((a, b) => a.offsetM - b.offsetM);
  const offsets = sorted.map((gate) => gate.offsetM);
  let edge = CORNER_MARGIN;
  sorted.forEach((gate, i) => {
    offsets[i] = Math.max(offsets[i]!, edge);
    edge = offsets[i]! + gate.width + GATE_GAP;
  });
  edge = width - CORNER_MARGIN;
  for (let i = sorted.length - 1; i >= 0; i--) {
    offsets[i] = round2(Math.min(offsets[i]!, edge - sorted[i]!.width));
    edge = offsets[i]! - GATE_GAP;
  }
  const byId = new Map(sorted.map((gate, i) => [gate.id, offsets[i]!]));
  return gates.map((gate) => ({ ...gate, offsetM: byId.get(gate.id) ?? gate.offsetM }));
}

/** Zwęża najszersze bramy, aż wszystkie zmieszczą się na froncie. */
export function shrinkGates(gates: readonly GateItem[], width: number): GateItem[] {
  const free = freeGateWidth(width, gates.length);
  let cap: number = LIMITS.gateWidth.max;
  const total = (): number => gates.reduce((sum, gate) => sum + Math.min(gate.width, cap), 0);
  while (total() > free + EPS && cap > LIMITS.gateWidth.min) cap = round2(cap - LIMITS.gateWidth.step);
  return gates.map((gate) => (gate.width > cap ? { ...gate, width: cap } : gate));
}

/* ---------- Zmiany z panelu ---------- */

function freeId(prefix: string, items: readonly { id: string }[]): string {
  let index = 1;
  while (items.some((item) => item.id === `${prefix}${index}`)) index++;
  return `${prefix}${index}`;
}

type Patch = Partial<GarageConfig>;

/** Zmienia wymiary garażu i zachowuje położenie otworów względem środka ścian. */
export function resizeGarage(config: GarageConfig, size: Partial<Pick<GarageConfig, 'width' | 'length'>>): Patch {
  const next = { ...config, ...size };
  const shift = (wall: AllWallSide): number => (wallLength(next, wall) - wallLength(config, wall)) / 2;
  return {
    ...size,
    gates: config.gates.map((gate) => ({ ...gate, offsetM: round2(gate.offsetM + shift('front')) })),
    openings: config.openings.map((o) => ({ ...o, offsetM: round2(o.offsetM + shift(o.wall)) })),
  };
}

/** Dodaje bramę i rozkłada wszystkie równomiernie na froncie. */
export function addGate(config: GarageConfig): Patch {
  const { gates, width } = config;
  const template = gates[gates.length - 1];
  if (!template || gates.length >= MAX_GATES || gates.length >= maxGateCount(width)) return {};
  const added: GateItem = { ...template, id: freeId('g', gates), width: Math.min(template.width, 2.5) };
  const next = shrinkGates([...gates, added], width);
  const taken = next.reduce((sum, gate) => sum + gate.width, 0);
  const gap = (width - taken) / (next.length + 1);
  let edge = gap;
  const spaced = next.map((gate) => {
    const placed = { ...gate, offsetM: round2(edge) };
    edge += gate.width + gap;
    return placed;
  });
  return { gates: spreadGates(spaced, width) };
}

export function removeGate(config: GarageConfig, id: string): Patch {
  if (config.gates.length <= 1) return {};
  const gates = config.gates.filter((gate) => gate.id !== id);
  const [only] = gates;
  // Jedyna brama wraca na środek frontu.
  if (gates.length === 1 && only) return { gates: [{ ...only, offsetM: round2((config.width - only.width) / 2) }] };
  return { gates };
}

/** Zmienia bramę. Nowa szerokość rośnie i maleje względem środka bramy. */
export function updateGate(config: GarageConfig, id: string, patch: Partial<GateItem>): Patch {
  return {
    gates: config.gates.map((gate) => {
      if (gate.id !== id) return gate;
      const next = { ...gate, ...patch };
      if (patch.width !== undefined && patch.offsetM === undefined) {
        next.offsetM = round2(gate.offsetM + (gate.width - patch.width) / 2);
      }
      return next;
    }),
  };
}

/** Przesuwa bramę do najbliższego wolnego miejsca, bez ruszania sąsiadów. */
export function moveGate(config: GarageConfig, id: string, offsetM: number): Patch {
  const gate = config.gates.find((g) => g.id === id);
  if (!gate) return {};
  const others = config.gates.filter((g) => g.id !== id);
  const blocks = [
    ...others.map((other) => toBlock(other, GATE_GAP)),
    ...wallBlocks([], config.openings, 'front'),
  ];
  const slot = findSlot(config.width, gate.width, offsetM, blocks);
  return slot === null ? {} : updateGate(config, id, { offsetM: slot });
}

/** Stawia bramę na środku miejsca między sąsiednimi bramami albo narożnikami. */
export function centerGate(config: GarageConfig, id: string): Patch {
  const gate = config.gates.find((g) => g.id === id);
  if (!gate) return {};
  const others = config.gates.filter((g) => g.id !== id);
  const left = Math.max(0, ...others.filter((g) => g.offsetM < gate.offsetM).map((g) => g.offsetM + g.width));
  const right = Math.min(config.width, ...others.filter((g) => g.offsetM > gate.offsetM).map((g) => g.offsetM));
  return updateGate(config, id, { offsetM: round2((left + right - gate.width) / 2) });
}

export const WALL_ORDER: readonly AllWallSide[] = ['right', 'left', 'back', 'front'];

export function countOpenings(config: GarageConfig, kind: OpeningKind): number {
  return config.openings.filter((opening) => opening.kind === kind).length;
}

export const openingLimit = (kind: OpeningKind): number => (kind === 'door' ? MAX_DOORS : MAX_WINDOWS);

/** Dodaje drzwi albo okno w pierwszym wolnym miejscu. Zwraca null, gdy nie ma już miejsca. */
export function addOpening(config: GarageConfig, kind: OpeningKind): { patch: Patch; id: string } | null {
  if (countOpenings(config, kind) >= openingLimit(kind)) return null;
  const id = freeId(kind === 'door' ? 'd' : 'w', config.openings);
  const { width, height, bottom } = WINDOW_VARIANTS.tilt80x60;
  const base =
    kind === 'door'
      ? ({ width: DOOR_WIDTHS[0]!, height: LIMITS.doorHeight.min, bottom: 0, hinge: 'left', finish: config.wallFinish } as const)
      : ({ width, height, bottom, windowVariant: 'tilt80x60', frameColor: 'anthracite' } as const);
  for (const wall of WALL_ORDER) {
    const length = wallLength(config, wall);
    const desired = kind === 'door' ? CORNER_MARGIN : round2((length - base.width) / 2);
    const slot = findSlot(length, base.width, desired, wallBlocks(config.gates, config.openings, wall));
    if (slot === null) continue;
    return { id, patch: { openings: [...config.openings, { id, kind, wall, offsetM: slot, ...base }] } };
  }
  return null;
}

export function removeOpening(config: GarageConfig, id: string): Patch {
  return { openings: config.openings.filter((opening) => opening.id !== id) };
}

/**
 * Zmienia drzwi albo okno i szuka wolnego miejsca najbliżej żądanej pozycji.
 * Zmieniany element ustępuje pozostałym, więc suwak nie rozpycha sąsiadów.
 */
export function updateOpening(config: GarageConfig, id: string, patch: Partial<OpeningItem>): Patch {
  const current = config.openings.find((opening) => opening.id === id);
  if (!current) return {};
  const next: OpeningItem = { ...current, ...patch };
  if (patch.windowVariant) Object.assign(next, sizeOfWindow(patch.windowVariant));
  const others = config.openings.filter((opening) => opening.id !== id);
  const slot = findSlot(
    wallLength(config, next.wall),
    next.width,
    next.offsetM,
    wallBlocks(config.gates, others, next.wall),
  );
  // Bez wolnego miejsca zostawiamy element, a reguły znajdą mu inną ścianę i to wyjaśnią.
  if (slot !== null) next.offsetM = slot;
  return { openings: config.openings.map((opening) => (opening.id === id ? next : opening)) };
}

export function sizeOfWindow(variant: NonNullable<OpeningItem['windowVariant']>): Pick<OpeningItem, 'width' | 'height' | 'bottom'> {
  const { width, height, bottom } = WINDOW_VARIANTS[variant];
  return { width, height, bottom };
}
