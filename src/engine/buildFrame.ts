import * as THREE from 'three';
import { getWallOpenings, isGableRoof, roofHeightAt, wallLength, wallPoint } from './geometry';
import { INNER, PROFILE } from './materials';
import type { Materials } from './materials';
import { beam } from './meshHelpers';
import type { Point3 } from './meshHelpers';
import type { AllWallSide, GarageConfig } from './types';

interface Interval {
  from: number;
  to: number;
}

/** Dzieli odcinek na części, które omijają otwory. */
function subtractIntervals(total: Interval, blocked: Interval[]): Interval[] {
  let segments = [total];
  for (const gap of blocked) {
    segments = segments.flatMap((segment) => {
      if (gap.to <= segment.from || gap.from >= segment.to) return [segment];
      return [
        { from: segment.from, to: gap.from },
        { from: gap.to, to: segment.to },
      ];
    });
  }
  return segments.filter((segment) => segment.to - segment.from > 0.08);
}

/** Dzieli odcinek na równe części nie dłuższe niż `maxStep` i zwraca punkty podziału z końcami. */
export function evenly(from: number, to: number, maxStep: number): number[] {
  const count = Math.max(1, Math.ceil((to - from) / maxStep - 1e-6));
  return Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
}

const WALLS: readonly AllWallSide[] = ['front', 'back', 'left', 'right'];

/** Szkielet z profili: słupki i rygle czterech ścian, wieniec oraz więźba dla danego dachu. */
export function buildFrame(config: GarageConfig, m: Materials): THREE.Group {
  const frame = new THREE.Group();
  const halfW = config.width / 2 - INNER;
  const halfL = config.length / 2 - INNER;
  const height = (x: number, z: number): number => roofHeightAt(config, x, z);
  const add = (from: Point3, to: Point3, size = PROFILE): void => {
    frame.add(beam(from, to, size, size, m.steel));
  };
  const post = (x: number, z: number): void => add([x, 0, z], [x, height(x, z) - 0.03, z]);

  const frameWall = (wall: AllWallSide): void => {
    const openings = getWallOpenings(config, wall);
    const half = wallLength(config, wall) / 2 - INNER;
    const toPoint = (u: number): readonly [number, number] => wallPoint(config, wall, u, INNER);
    const blocked = openings.map((o) => {
      // Panele bramy segmentowej wystają za krawędź otworu, więc jej słupki stoją dalej.
      const margin = o.kind === 'gate' ? 0.05 : PROFILE / 2 + 0.01;
      return { from: o.center - o.width / 2 - margin, to: o.center + o.width / 2 + margin };
    });
    const inner = evenly(-half, half, 1.5).slice(1, -1);
    const posts = inner.filter((u) => !blocked.some((b) => u > b.from - PROFILE && u < b.to + PROFILE));
    for (const b of blocked) posts.push(b.from, b.to);
    for (const u of posts) post(...toPoint(u));

    for (const level of [0.06, 1.05]) {
      const crossing = openings.filter((o) => level > o.bottom - 0.05 && level < o.bottom + o.height + 0.05);
      const gaps = crossing.map((o) => ({ from: o.center - o.width / 2 - 0.05, to: o.center + o.width / 2 + 0.05 }));
      for (const { from, to } of subtractIntervals({ from: -half, to: half }, gaps)) {
        const [x0, z0] = toPoint(from);
        const [x1, z1] = toPoint(to);
        add([x0, level, z0], [x1, level, z1]);
      }
    }
  };
  for (const x of [-halfW, halfW]) for (const z of [-halfL, halfL]) post(x, z);
  WALLS.forEach(frameWall);

  // Górny wieniec biegnie po krawędzi ścian i załamuje się w kalenicy.
  const drop = 0.035;
  const { roofType } = config;
  const stopsX = roofType === 'gable' ? [-halfW, 0, halfW] : [-halfW, halfW];
  const stopsZ = roofType === 'gableFrontBack' ? [-halfL, 0, halfL] : [-halfL, halfL];
  const under = (x: number, z: number, gap = drop): Point3 => [x, height(x, z) - gap, z];
  for (const z of [-halfL, halfL]) {
    for (let i = 1; i < stopsX.length; i++) add(under(stopsX[i - 1]!, z), under(stopsX[i]!, z));
  }
  for (const x of [-halfW, halfW]) {
    for (let i = 1; i < stopsZ.length; i++) add(under(x, stopsZ[i - 1]!), under(x, stopsZ[i]!));
  }

  // Oś `across` biegnie w poprzek kalenicy albo wzdłuż spadu, a `along` wzdłuż okapu.
  const isAcrossX = roofType === 'gable' || roofType === 'left' || roofType === 'right';
  const halfAcross = isAcrossX ? halfW : halfL;
  const halfAlong = isAcrossX ? halfL : halfW;
  const at = (across: number, along: number, gap = drop): Point3 =>
    isAcrossX ? under(across, along, gap) : under(along, across, gap);
  const level = (point: Point3, y: number): Point3 => [point[0], y, point[2]];

  const rafters = evenly(-halfAlong, halfAlong, config.hasPvReinforcement ? 0.75 : 1.4).slice(1, -1);
  if (isGableRoof(roofType)) {
    for (const along of rafters) {
      const ridge = at(0, along);
      const eave = at(halfAcross, along)[1];
      add(at(-halfAcross, along), ridge);
      add(at(halfAcross, along), ridge);
      add(at(-halfAcross, along), at(halfAcross, along));
      add(level(ridge, eave), ridge, 0.035);
      for (const side of [-1, 1]) {
        const middle = at((side * halfAcross) / 2, along);
        add(level(ridge, eave), middle, 0.035);
        add(level(middle, eave), middle, 0.035);
      }
    }
  } else {
    for (const along of rafters) add(at(-halfAcross, along), at(halfAcross, along));
  }
  const purlins = isGableRoof(roofType)
    ? [-halfAcross / 2, 0, halfAcross / 2]
    : evenly(-halfAcross, halfAcross, 1.2).slice(1, -1);
  for (const across of purlins) add(at(across, -halfAlong, 0.02), at(across, halfAlong, 0.02), 0.035);
  return frame;
}
