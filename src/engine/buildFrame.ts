import * as THREE from 'three';
import { getGateCenters, getWallOpenings, roofHeightAt } from './geometry';
import type { WallOpening } from './geometry';
import { INNER, PROFILE } from './materials';
import type { Materials } from './materials';
import { beam } from './meshHelpers';
import type { Point3 } from './meshHelpers';
import type { GarageConfig } from './types';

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

function evenly(from: number, to: number, maxStep: number): number[] {
  const count = Math.max(1, Math.ceil((to - from) / maxStep - 1e-6));
  return Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
}

export function buildFrame(config: GarageConfig, m: Materials): THREE.Group {
  const frame = new THREE.Group();
  const halfW = config.width / 2 - INNER;
  const halfL = config.length / 2 - INNER;
  const height = (x: number, z: number): number => roofHeightAt(config, x, z);
  const add = (from: Point3, to: Point3, size = PROFILE): void => {
    frame.add(beam(from, to, size, size, m.steel));
  };
  const post = (x: number, z: number): void => add([x, 0, z], [x, height(x, z) - 0.03, z]);

  /** Słupki i rygle jednej ściany. `toPoint` zamienia u ze ściany na położenie w rzucie. */
  const frameWall = (
    halfLength: number,
    openings: WallOpening[],
    toPoint: (u: number) => readonly [number, number],
  ): void => {
    const margin = PROFILE / 2 + 0.01;
    const blocked = openings.map((o) => ({ from: o.center - o.width / 2 - margin, to: o.center + o.width / 2 + margin }));
    const inner = evenly(-halfLength, halfLength, 1.5).slice(1, -1);
    const posts = inner.filter((u) => !blocked.some((b) => u > b.from && u < b.to));
    for (const b of blocked) posts.push(b.from, b.to);
    for (const u of posts) post(...toPoint(u));

    for (const level of [0.06, 1.05]) {
      const crossing = openings.filter((o) => level > o.bottom - 0.05 && level < o.bottom + o.height + 0.05);
      const gaps = crossing.map((o) => ({ from: o.center - o.width / 2, to: o.center + o.width / 2 }));
      for (const { from, to } of subtractIntervals({ from: -halfLength, to: halfLength }, gaps)) {
        const [x0, z0] = toPoint(from);
        const [x1, z1] = toPoint(to);
        add([x0, level, z0], [x1, level, z1]);
      }
    }
  };

  for (const x of [-halfW, halfW]) for (const z of [-halfL, halfL]) post(x, z);
  frameWall(halfL, getWallOpenings(config, 'right'), (u) => [halfW, -u]);
  frameWall(halfL, getWallOpenings(config, 'left'), (u) => [-halfW, u]);
  frameWall(halfW, getWallOpenings(config, 'back'), (u) => [-u, -halfL]);

  // Słupki bramowe.
  for (const center of getGateCenters(config)) {
    for (const side of [-1, 1]) post(center + side * (config.gateWidth / 2 + 0.05), halfL);
  }

  // Górny wieniec biegnie po krawędzi ścian. Przy dachu dwuspadowym ma załamanie w kalenicy.
  const stopsX = config.roofType === 'gable' ? [-halfW, 0, halfW] : [-halfW, halfW];
  const drop = 0.035;
  for (const z of [-halfL, halfL]) {
    for (let i = 0; i < stopsX.length - 1; i++) {
      const a = stopsX[i]!;
      const b = stopsX[i + 1]!;
      add([a, height(a, z) - drop, z], [b, height(b, z) - drop, z]);
    }
  }
  for (const x of [-halfW, halfW]) {
    add([x, height(x, -halfL) - drop, -halfL], [x, height(x, halfL) - drop, halfL]);
  }

  const step = config.hasPvReinforcement ? 0.75 : 1.4;
  if (config.roofType === 'gable') {
    for (const z of evenly(-halfL, halfL, step).slice(1, -1)) {
      const eave = height(halfW, z) - drop;
      const ridge = height(0, z) - drop;
      add([-halfW, eave, z], [0, ridge, z]);
      add([halfW, eave, z], [0, ridge, z]);
      add([-halfW, eave, z], [halfW, eave, z]);
      add([0, eave, z], [0, ridge, z], 0.035);
      for (const side of [-1, 1]) {
        const x = (side * halfW) / 2;
        add([0, eave, z], [x, height(x, z) - drop, z], 0.035);
        add([x, eave, z], [x, height(x, z) - drop, z], 0.035);
      }
    }
    for (const x of [-halfW / 2, 0, halfW / 2]) {
      add([x, height(x, 0) - 0.02, -halfL], [x, height(x, 0) - 0.02, halfL], 0.035);
    }
  } else if (config.roofType === 'right') {
    for (const z of evenly(-halfL, halfL, step).slice(1, -1)) {
      add([-halfW, height(-halfW, z) - drop, z], [halfW, height(halfW, z) - drop, z]);
    }
    for (const x of evenly(-halfW, halfW, 1.2).slice(1, -1)) {
      add([x, height(x, 0) - 0.02, -halfL], [x, height(x, 0) - 0.02, halfL], 0.035);
    }
  } else {
    for (const x of evenly(-halfW, halfW, step).slice(1, -1)) {
      add([x, height(x, -halfL) - drop, -halfL], [x, height(x, halfL) - drop, halfL]);
    }
    for (const z of evenly(-halfL, halfL, 1.2).slice(1, -1)) {
      add([-halfW, height(0, z) - 0.02, z], [halfW, height(0, z) - 0.02, z], 0.035);
    }
  }
  return frame;
}
