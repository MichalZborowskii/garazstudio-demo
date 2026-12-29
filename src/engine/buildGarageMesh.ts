import * as THREE from 'three';
import { buildCar } from './buildCar';
import { buildFrame } from './buildFrame';
import { addGateFrame, buildDoubleLeafGate, buildSectionalGate, buildUpAndOverGate } from './buildGates';
import type { GateSetter } from './buildGates';
import {
  PARAPET_RISE,
  getFootprint,
  getGateCenters,
  getWallOpenings,
  roofHeightAt,
} from './geometry';
import type { WallOpening } from './geometry';
import { ROOF_THICKNESS, SKIN, WALL, createGroundMaterial, createMaterials } from './materials';
import type { Materials } from './materials';
import { beam, box, disposeTree, metricBox, pipe, roofSlab } from './meshHelpers';
import type { Point3 } from './meshHelpers';
import { getGlassTexture } from './textures';
import type { GarageConfig, WallSide } from './types';

export interface BuildOptions {
  openProgress?: number;
  hideRoof?: boolean;
  showCar?: boolean;
  hideGround?: boolean;
}

export interface GarageModel {
  group: THREE.Group;
  setGateOpen(progress: number): void;
  setRoofVisible(visible: boolean): void;
  setCarVisible(visible: boolean): void;
  dispose(): void;
}

/* ---------- Ściany ---------- */

interface WallSpec {
  length: number;
  /** Wysokość górnej krawędzi w lokalnej współrzędnej u (środek ściany = 0). */
  topAt: (u: number) => number;
  /** Punkty załamania górnej krawędzi, od prawej do lewej. */
  topStops: number[];
  position: Point3;
  rotationY: number;
  /** Otwory od podłoża (bramy i drzwi), od lewej do prawej. */
  notches: { center: number; width: number; height: number }[];
  windows: WallOpening[];
}

/** Obrys ściany patrząc z zewnątrz. Otwory od ziemi są wcięciami, a okna dziurami. */
function wallShape(spec: WallSpec): THREE.Shape {
  const half = spec.length / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-half, 0);
  for (const { center, width, height } of [...spec.notches].sort((a, b) => a.center - b.center)) {
    shape.lineTo(center - width / 2, 0);
    shape.lineTo(center - width / 2, height);
    shape.lineTo(center + width / 2, height);
    shape.lineTo(center + width / 2, 0);
  }
  shape.lineTo(half, 0);
  for (const u of spec.topStops) shape.lineTo(u, spec.topAt(u));
  shape.closePath();
  for (const { center, width, height, bottom } of spec.windows) {
    const hole = new THREE.Path();
    hole.moveTo(center - width / 2, bottom);
    hole.lineTo(center - width / 2, bottom + height);
    hole.lineTo(center + width / 2, bottom + height);
    hole.lineTo(center + width / 2, bottom);
    hole.closePath();
    shape.holes.push(hole);
  }
  return shape;
}

/** Lokalne z = 0 to zewnętrzne lico ściany, a +z wskazuje na zewnątrz. */
function buildWall(spec: WallSpec, materials: Materials): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...spec.position);
  group.rotation.y = spec.rotationY;
  const shape = wallShape(spec);

  const sheet = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: WALL, bevelEnabled: false }),
    materials.wall,
  );
  sheet.position.z = -WALL;
  sheet.castShadow = true;
  sheet.receiveShadow = true;
  group.add(sheet);

  const lining = new THREE.Mesh(new THREE.ShapeGeometry(shape), materials.lining);
  lining.position.z = -WALL - 0.004;
  lining.receiveShadow = true;
  group.add(lining);
  return group;
}

function addWindow(wall: THREE.Group, opening: WallOpening, config: GarageConfig, materials: Materials): void {
  const { center, width, height, bottom } = opening;
  const middle = bottom + height / 2;
  const frameMaterial = new THREE.MeshStandardMaterial({
    color: config.trimFinish === 'ral9010' ? '#F1F1EE' : '#30363A',
    roughness: 0.45,
  });
  const frame = 0.055;
  const depth = 0.07;
  wall.add(
    box([width, frame, depth], [center, bottom + frame / 2, -0.01], frameMaterial),
    box([width, frame, depth], [center, bottom + height - frame / 2, -0.01], frameMaterial),
    box([frame, height - 2 * frame, depth], [center - width / 2 + frame / 2, middle, -0.01], frameMaterial),
    box([frame, height - 2 * frame, depth], [center + width / 2 - frame / 2, middle, -0.01], frameMaterial),
    box([0.022, height - 2 * frame, 0.03], [center, middle, 0], frameMaterial),
    box([width + 0.1, 0.02, 0.09], [center, bottom - 0.012, 0.03], materials.trim),
    box([0.1, 0.02, 0.02], [center, bottom + height - frame - 0.012, 0.034], materials.metal),
  );
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(width - 2 * frame, height - 2 * frame),
    new THREE.MeshStandardMaterial({
      map: getGlassTexture(),
      transparent: true,
      opacity: 0.86,
      roughness: 0.06,
      metalness: 0.35,
      envMapIntensity: 1.4,
      side: THREE.DoubleSide,
    }),
  );
  glass.position.set(center, middle, -0.012);
  wall.add(glass);
}

function addSideDoor(wall: THREE.Group, opening: WallOpening, materials: Materials): void {
  const { center, width, height } = opening;
  const jamb = 0.06;
  const leafWidth = width - 2 * jamb - 0.01;
  const leafHeight = height - jamb - 0.02;
  wall.add(
    box([jamb, height, 0.075], [center - width / 2 + jamb / 2, height / 2, -0.012], materials.trim),
    box([jamb, height, 0.075], [center + width / 2 - jamb / 2, height / 2, -0.012], materials.trim),
    box([width - 2 * jamb, jamb, 0.075], [center, height - jamb / 2, -0.012], materials.trim),
    box([leafWidth, leafHeight, 0.035], [center, 0.012 + leafHeight / 2, -0.024], materials.gateSheet),
    box([0.04, 0.2, 0.012], [center + leafWidth / 2 - 0.07, 1.02, 0.001], materials.rubber),
    box([0.13, 0.022, 0.022], [center + leafWidth / 2 - 0.115, 1.05, 0.034], materials.metal),
    box([0.02, 0.02, 0.04], [center + leafWidth / 2 - 0.06, 1.05, 0.02], materials.metal),
  );
}

/* ---------- Dach ---------- */

function overhangs(config: GarageConfig): { x: number; front: number; back: number } {
  switch (config.roofType) {
    case 'gable':
      return { x: 0.18, front: 0.15, back: 0.12 };
    case 'right':
      return { x: 0.12, front: 0.12, back: 0.08 };
    case 'rear':
      return { x: 0.08, front: 0.14, back: 0.14 };
    case 'hidden':
      return { x: 0, front: 0, back: 0 };
  }
}

function buildRoof(config: GarageConfig, m: Materials): THREE.Group {
  const roof = new THREE.Group();
  const { xMin, xMax, zMin, zMax } = getFootprint(config);
  const over = overhangs(config);
  const x0 = xMin - over.x;
  const x1 = xMax + over.x;
  const z0 = zMin - over.back;
  const z1 = zMax + over.front;
  const heightAt = (x: number, z: number): number => roofHeightAt(config, x, z) + 0.004;

  const addSlab = (from: number, to: number, slopeAxis: 'x' | 'z', risesPositive: boolean): void => {
    const geometry = roofSlab({
      x0: from,
      x1: to,
      z0,
      z1,
      heightAt,
      thickness: ROOF_THICKNESS,
      slopeAxis,
      risesPositive,
    });
    const slab = new THREE.Mesh(geometry, [m.roof, m.roofUnderside, m.trim]);
    slab.castShadow = true;
    slab.receiveShadow = true;
    roof.add(slab);
  };

  const isGable = config.roofType === 'gable';
  if (isGable) {
    addSlab(x0, 0, 'x', true);
    addSlab(0, x1, 'x', false);
  } else if (config.roofType === 'right') {
    addSlab(x0, x1, 'x', false);
  } else {
    addSlab(x0, x1, 'z', true);
  }
  if (config.roofType === 'hidden') return roof;

  // Wiatrownice i obróbki okapu tuż za krawędzią połaci.
  const edgeHeight = 0.15;
  const offset = 0.014;
  const center = ROOF_THICKNESS - edgeHeight / 2 + 0.012;
  const edge = (ax: number, az: number, bx: number, bz: number): void => {
    roof.add(
      beam([ax, heightAt(ax, az) + center, az], [bx, heightAt(bx, bz) + center, bz], 0.026, edgeHeight, m.trim),
    );
  };
  const stops = isGable ? [x0 - offset, 0, x1 + offset] : [x0 - offset, x1 + offset];
  for (const z of [z0 - offset, z1 + offset]) {
    for (let i = 0; i < stops.length - 1; i++) edge(stops[i]!, z, stops[i + 1]!, z);
  }
  edge(x0 - offset, z0, x0 - offset, z1);
  edge(x1 + offset, z0, x1 + offset, z1);

  if (isGable) {
    const ridgeY = heightAt(0, 0) + ROOF_THICKNESS;
    for (const side of [-1, 1]) {
      const x = side * 0.17;
      const drop = heightAt(0, 0) - heightAt(x, 0);
      const cap = new THREE.Mesh(metricBox(Math.hypot(0.17, drop), 0.014, z1 - z0 + 0.06), m.trim);
      cap.position.set(x / 2, ridgeY - drop / 2 + 0.018, (z0 + z1) / 2);
      cap.rotation.z = -side * Math.atan2(drop, 0.17);
      cap.castShadow = true;
      roof.add(cap);
    }
    roof.add(pipe([0, ridgeY + 0.014, z0 - 0.03], [0, ridgeY + 0.014, z1 + 0.03], 0.032, m.trim));
  }
  return roof;
}

/** Attyka ze wszystkich czterech stron, także nad wiatą. */
function buildParapet(config: GarageConfig, m: Materials): THREE.Group {
  const parapet = new THREE.Group();
  const { xMin, xMax, zMin, zMax } = getFootprint(config);
  const thickness = 0.05;
  const top = config.wallHeight + PARAPET_RISE;
  const bottom = config.wallHeight - 0.02;
  const height = top - bottom;
  const y = (top + bottom) / 2;
  const cx = (xMin + xMax) / 2;
  const spanX = xMax - xMin + 2 * thickness;
  const spanZ = zMax - zMin;
  // Pas attyki zachodzi 5 mm w głąb lica ściany, więc krawędzie nie zostawiają szpary.
  const inset = 0.005;
  for (const [z, direction] of [
    [zMax, 1],
    [zMin, -1],
  ] as const) {
    parapet.add(box([spanX, height, thickness], [cx, y, z + direction * (thickness / 2 - inset)], m.trim));
    parapet.add(box([spanX + 0.05, 0.022, 0.13], [cx, top + 0.011, z + direction * 0.005], m.trim));
  }
  for (const [x, direction] of [
    [xMax, 1],
    [xMin, -1],
  ] as const) {
    parapet.add(
      box([thickness, height, spanZ - 0.01], [x + direction * (thickness / 2 - inset), y, 0], m.trim),
    );
    parapet.add(box([0.13, 0.022, spanZ - 0.11], [x + direction * 0.005, top + 0.011, 0], m.trim));
  }
  // Wewnętrzna strona attyki, widoczna z góry ponad ukrytym dachem.
  const innerHeight = height - 0.03;
  const innerY = top - innerHeight / 2;
  const skin = 0.016;
  const depth = WALL + 0.006 + skin / 2;
  for (const direction of [-1, 1]) {
    const x = direction === 1 ? xMax : xMin;
    const z = direction === 1 ? zMax : zMin;
    parapet.add(box([xMax - xMin - 2 * WALL, innerHeight, skin], [cx, innerY, z - direction * depth], m.trim));
    parapet.add(box([skin, innerHeight, spanZ - 2 * WALL], [x - direction * depth, innerY, 0], m.trim));
  }
  // Kapinos u dołu pasa porządkuje styk ze ścianą i bramą.
  parapet.add(box([spanX, 0.016, 0.012], [cx, bottom + 0.008, zMax + thickness], m.trim));
  return parapet;
}

/* ---------- Wiata, rynny, podłoże ---------- */

function buildCarport(config: GarageConfig, m: Materials): THREE.Group {
  const carport = new THREE.Group();
  if (config.carportSide === 'none') return carport;
  const side = config.carportSide === 'left' ? -1 : 1;
  const wallX = (side * config.width) / 2;
  const outerX = wallX + side * config.carportWidth;
  const postSize = 0.1;
  const postX = outerX - side * (postSize / 2 + 0.03);
  const halfL = config.length / 2 - postSize / 2 - 0.02;
  const nearX = wallX + side * 0.03;
  const height = (x: number, z: number): number => roofHeightAt(config, x, z);
  const beamDrop = 0.055;

  for (const z of [-halfL, 0, halfL]) {
    const top = height(postX, z) - 0.09;
    carport.add(box([postSize, top, postSize], [postX, top / 2, z], m.trim));
    carport.add(box([0.22, 0.014, 0.22], [postX, 0.007, z], m.steel));
    for (const dx of [-0.08, 0.08]) {
      for (const dz of [-0.08, 0.08]) {
        carport.add(pipe([postX + dx, 0.01, z + dz], [postX + dx, 0.034, z + dz], 0.011, m.metal));
      }
    }
    carport.add(
      beam([nearX, height(nearX, z) - beamDrop, z], [postX, height(postX, z) - beamDrop, z], 0.06, 0.1, m.trim),
    );
  }
  carport.add(
    beam(
      [postX, height(postX, -halfL) - beamDrop, -halfL - postSize / 2],
      [postX, height(postX, halfL) - beamDrop, halfL + postSize / 2],
      0.08,
      0.1,
      m.trim,
    ),
  );
  const purlins = config.carportWidth === 3 ? [1 / 3, 2 / 3] : [1 / 2];
  for (const ratio of purlins) {
    const x = nearX + (postX - nearX) * ratio;
    carport.add(beam([x, height(x, -halfL) - 0.024, -halfL], [x, height(x, halfL) - 0.024, halfL], 0.04, 0.04, m.steel));
  }

  if (config.carportBackWall) {
    const inner = wallX + side * 0.05;
    const outer = postX - side * (postSize / 2);
    const span = Math.abs(outer - inner);
    const cx = (inner + outer) / 2;
    const limit = Math.min(height(inner, -halfL), height(outer, -halfL)) - 0.14;
    const slat = 0.11;
    const pitch = 0.16;
    let index = 0;
    for (let y = 0.12 + slat / 2; y + slat / 2 <= limit; y += pitch) {
      carport.add(box([span, slat, 0.022], [cx, y, -halfL], m.slat, { uvShift: 0.2 * index++ }));
    }
    for (const x of [inner + side * 0.025, cx]) {
      carport.add(box([0.05, limit, 0.03], [x, limit / 2, -halfL - 0.028], m.trim));
    }
  }
  return carport;
}

function buildGutters(config: GarageConfig, m: Materials): THREE.Group {
  const gutters = new THREE.Group();
  const { xMin, xMax, zMin, zMax } = getFootprint(config);
  const over = overhangs(config);
  const radius = 0.062;
  const material = m.trim.clone();
  material.side = THREE.DoubleSide;

  const channel = (from: Point3, to: Point3): void => {
    const length = Math.hypot(to[0] - from[0], to[2] - from[2]);
    const geometry = new THREE.CylinderGeometry(radius, radius, length, 14, 1, true, Math.PI / 2, Math.PI);
    // Oś walca kładziemy poziomo tak, aby otwarta strona patrzyła w górę.
    geometry.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set((from[0] + to[0]) / 2, from[1], (from[2] + to[2]) / 2);
    if (Math.abs(to[0] - from[0]) > 0.01) mesh.rotation.y = Math.PI / 2;
    mesh.castShadow = true;
    gutters.add(mesh);
    for (const end of [from, to]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), material);
      cap.position.set(...end);
      gutters.add(cap);
    }
  };
  const downpipe = (start: Point3, wall: readonly [number, number]): void => {
    const elbowY = start[1] - 0.26;
    gutters.add(
      pipe([start[0], start[1] - radius + 0.01, start[2]], [wall[0], elbowY, wall[1]], 0.036, m.trim),
      pipe([wall[0], elbowY + 0.02, wall[1]], [wall[0], 0.05, wall[1]], 0.036, m.trim),
    );
    for (const y of [0.5, elbowY - 0.3]) {
      gutters.add(pipe([wall[0], y, wall[1]], [wall[0], y + 0.03, wall[1]], 0.045, m.steel));
    }
  };

  const alongLength = (side: -1 | 1): void => {
    const wallX = side === -1 ? xMin : xMax;
    const edgeX = wallX + side * over.x;
    const x = edgeX + side * (0.028 + radius);
    const y = roofHeightAt(config, edgeX, 0) - 0.01;
    channel([x, y, zMin - over.back], [x, y, zMax + over.front]);
    const isCarportSide = config.carportSide === (side === -1 ? 'left' : 'right');
    const pipeX = isCarportSide ? wallX + side * 0.02 : wallX + side * 0.055;
    downpipe([x, y, zMin + 0.12], [pipeX, zMin + 0.12]);
  };

  if (config.roofType === 'gable') {
    alongLength(-1);
    alongLength(1);
  } else if (config.roofType === 'right') {
    alongLength(1);
  } else {
    const isHidden = config.roofType === 'hidden';
    const z = isHidden ? zMin - 0.055 - radius : zMin - over.back - 0.028 - radius;
    const y = isHidden ? config.wallHeight - 0.07 : roofHeightAt(config, 0, zMin - over.back) - 0.01;
    channel([xMin, y, z], [xMax, y, z]);
    const pipeX = config.carportSide === 'left' ? config.width / 2 - 0.2 : -config.width / 2 + 0.2;
    downpipe([pipeX, y, z], [pipeX, zMin - 0.055]);
  }
  return gutters;
}

function buildGround(config: GarageConfig): THREE.Group {
  const ground = new THREE.Group();
  const { xMin, xMax, zMin, zMax } = getFootprint(config);
  const plane = (width: number, depth: number, position: Point3, material: THREE.Material): void => {
    const geometry = new THREE.PlaneGeometry(width, depth);
    geometry.rotateX(-Math.PI / 2);
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * width, uv.getY(i) * depth);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.receiveShadow = true;
    ground.add(mesh);
  };

  plane(140, 140, [0, -0.045, 0], createGroundMaterial('grass'));
  if (config.groundStyle === 'grass') return ground;

  const margin = 0.9;
  const driveway = 5.2;
  const width = xMax - xMin + 2 * margin;
  const depth = zMax - zMin + margin + driveway;
  const cx = (xMin + xMax) / 2;
  const cz = (zMin - margin + zMax + driveway) / 2;
  plane(width, depth, [cx, -0.004, cz], createGroundMaterial(config.groundStyle));

  const curb = new THREE.MeshStandardMaterial({ color: '#A3A5A4', roughness: 0.92 });
  const curbWidth = 0.08;
  for (const side of [-1, 1]) {
    ground.add(box([curbWidth, 0.09, depth + 2 * curbWidth], [cx + side * (width / 2 + curbWidth / 2), -0.03, cz], curb));
    ground.add(box([width, 0.09, curbWidth], [cx, -0.03, cz + side * (depth / 2 + curbWidth / 2)], curb));
  }
  return ground;
}

/* ---------- Całość ---------- */

export function buildGarage(config: GarageConfig, options: BuildOptions = {}): GarageModel {
  const { openProgress = 0, hideRoof = false, showCar = false, hideGround = false } = options;
  const { width, length, gateWidth, gateHeight, wallHeight } = config;
  const group = new THREE.Group();
  const m = createMaterials(config);
  const halfW = width / 2;
  const halfL = length / 2;
  const isHidden = config.roofType === 'hidden';
  const wallTop = (x: number, z: number): number =>
    isHidden ? wallHeight + PARAPET_RISE - 0.01 : roofHeightAt(config, x, z);
  // Od strony wiaty ściana kończy się pod dachem, bo attyka biegnie wtedy po obrysie całości.
  const sideTop = (side: 'left' | 'right', x: number, z: number): number =>
    config.carportSide === side ? roofHeightAt(config, x, z) : wallTop(x, z);
  const frontStops = config.roofType === 'gable' ? [halfW, 0, -halfW] : [halfW, -halfW];

  const openingsOf = (wall: WallSide): Pick<WallSpec, 'notches' | 'windows'> => {
    const openings = getWallOpenings(config, wall);
    return {
      notches: openings.filter((o) => o.kind === 'door'),
      windows: openings.filter((o) => o.kind === 'window'),
    };
  };
  const gateCenters = getGateCenters(config);
  const front = buildWall(
    {
      length: width,
      topAt: (u) => wallTop(u, halfL),
      topStops: frontStops,
      position: [0, 0, halfL],
      rotationY: 0,
      notches: gateCenters.map((center) => ({ center, width: gateWidth, height: gateHeight })),
      windows: [],
    },
    m,
  );
  group.add(front);

  // Ściany boczne stoją między frontem a tyłem, więc naroża nie nakładają się na siebie.
  const sideLength = length - 2 * WALL;
  const walls: Record<WallSide, THREE.Group> = {
    right: buildWall(
      {
        length: sideLength,
        topAt: (u) => sideTop('right', halfW, -u),
        topStops: [sideLength / 2, -sideLength / 2],
        position: [halfW, 0, 0],
        rotationY: Math.PI / 2,
        ...openingsOf('right'),
      },
      m,
    ),
    left: buildWall(
      {
        length: sideLength,
        topAt: (u) => sideTop('left', -halfW, u),
        topStops: [sideLength / 2, -sideLength / 2],
        position: [-halfW, 0, 0],
        rotationY: -Math.PI / 2,
        ...openingsOf('left'),
      },
      m,
    ),
    back: buildWall(
      {
        length: width,
        topAt: (u) => wallTop(-u, -halfL),
        topStops: frontStops,
        position: [0, 0, -halfL],
        rotationY: Math.PI,
        ...openingsOf('back'),
      },
      m,
    ),
  };
  for (const side of ['left', 'right', 'back'] as const) {
    const wall = walls[side];
    for (const opening of getWallOpenings(config, side)) {
      if (opening.kind === 'door') addSideDoor(wall, opening, m);
      else addWindow(wall, opening, config, m);
    }
    group.add(wall);
  }

  // Narożniki: dwa pasy blachy tworzące kątownik.
  const flange = 0.11;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const top = Math.min(
        roofHeightAt(config, sx * halfW, sz * halfL),
        roofHeightAt(config, sx * (halfW + SKIN), sz * (halfL - flange)),
      );
      group.add(
        box([flange + SKIN, top, SKIN], [sx * (halfW + SKIN - (flange + SKIN) / 2), top / 2, sz * (halfL + SKIN / 2)], m.trim),
        box([SKIN, top, flange], [sx * (halfW + SKIN / 2), top / 2, sz * (halfL - flange / 2)], m.trim),
      );
    }
  }

  // Bramy.
  const gateSetters = gateCenters.map((center): GateSetter => {
    addGateFrame(front, center, gateWidth, gateHeight, m);
    const build = {
      sectional: buildSectionalGate,
      upAndOver: buildUpAndOverGate,
      doubleLeaf: buildDoubleLeafGate,
    }[config.gateType];
    const clearance = config.gateType === 'sectional' ? 0.03 : 0;
    const [gate, set] = build(gateWidth + clearance, gateHeight, m);
    gate.position.x = center;
    front.add(gate);
    if (config.hasAutomation) {
      const y = gateHeight + 0.02;
      const railLength = Math.min(length - 0.6, gateHeight + 0.7);
      front.add(
        box([0.035, 0.03, railLength], [center, y, -WALL - 0.1 - railLength / 2], m.steel),
        box([0.2, 0.11, 0.34], [center, y - 0.05, -WALL - 0.1 - railLength], m.rubber),
      );
    }
    return set;
  });

  group.add(buildFrame(config, m));
  group.add(buildCarport(config, m));
  if (isHidden) group.add(buildParapet(config, m));
  const roof = buildRoof(config, m);
  // Rynny wiszą na okapie, więc znikają razem z dachem. Przy attyce trzymają się ściany.
  if (config.hasGutters) (isHidden ? group : roof).add(buildGutters(config, m));
  roof.visible = !hideRoof;
  group.add(roof);

  // Posadzka należy do budynku, dlatego zostaje także na zdjęciu działki.
  // Krawędź chowa się za skrzydłem bramy, inaczej przebija spod niego jasny pasek.
  const floorInset = WALL + 0.05;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width - 2 * floorInset, length - 2 * floorInset), m.floor);
  floor.geometry.rotateX(-Math.PI / 2);
  const floorUv = floor.geometry.getAttribute('uv');
  for (let i = 0; i < floorUv.count; i++) {
    floorUv.setXY(i, floorUv.getX(i) * width + 0.4, floorUv.getY(i) * length + 0.4);
  }
  floor.position.y = 0.006;
  floor.receiveShadow = true;
  group.add(floor);

  if (!hideGround) group.add(buildGround(config));

  let car: THREE.Group | null = null;
  const setCarVisible = (visible: boolean): void => {
    if (visible && !car) {
      car = buildCar();
      const { xMin } = getFootprint(config);
      if (config.carportSide === 'none') {
        car.position.set(xMin - 1.75, 0, halfL - 0.9);
      } else {
        const side = config.carportSide === 'left' ? -1 : 1;
        // Środek światła między ścianą a słupkami wiaty.
        car.position.set(side * (halfW + (config.carportWidth - 0.13) / 2), 0, 0.1);
      }
      group.add(car);
    }
    if (car) car.visible = visible;
  };
  setCarVisible(showCar);

  const setGateOpen = (progress: number): void => {
    const clamped = Math.min(1, Math.max(0, progress));
    for (const set of gateSetters) set(clamped);
  };
  setGateOpen(openProgress);

  return {
    group,
    setGateOpen,
    setRoofVisible: (visible) => {
      roof.visible = visible;
    },
    setCarVisible,
    dispose: () => {
      group.removeFromParent();
      disposeTree(group);
      for (const material of Object.values(m)) material.dispose();
    },
  };
}
