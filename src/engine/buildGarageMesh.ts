import * as THREE from 'three';
import { buildCar } from './buildCar';
import { buildFrame, evenly } from './buildFrame';
import { addGateFrame, buildGate } from './buildGates';
import type { GateSetter } from './buildGates';
import {
  PARAPET_RISE,
  gateCenter,
  getFootprint,
  getWallOpenings,
  isGableRoof,
  openingCenter,
  roofHeightAt,
} from './geometry';
import type { WallOpening } from './geometry';
import { ROOF_THICKNESS, SKIN, WALL, createFinishMaterials, createGroundMaterial, createMaterials } from './materials';
import type { LeafMaterials, Materials } from './materials';
import { beam, box, disposeTree, metricBox, pipe, roofSlab } from './meshHelpers';
import type { Point3 } from './meshHelpers';
import type { AllWallSide, CarportWallFill, GarageConfig, OpeningItem } from './types';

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
  /** Bramy i drzwi są wcięciami od podłoża, a okna dziurami. */
  openings: readonly WallOpening[];
}

/** Obrys ściany patrząc z zewnątrz. Otwory od ziemi są wcięciami, a okna dziurami. */
function wallShape(spec: WallSpec): THREE.Shape {
  const half = spec.length / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-half, 0);
  const notches = spec.openings.filter((opening) => opening.kind !== 'window');
  for (const { center, width, height } of notches.sort((a, b) => a.center - b.center)) {
    shape.lineTo(center - width / 2, 0);
    shape.lineTo(center - width / 2, height);
    shape.lineTo(center + width / 2, height);
    shape.lineTo(center + width / 2, 0);
  }
  shape.lineTo(half, 0);
  for (const u of spec.topStops) shape.lineTo(u, spec.topAt(u));
  shape.closePath();
  for (const { kind, center, width, height, bottom } of spec.openings) {
    if (kind !== 'window') continue;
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

/** Okno PVC. Uchylne ma osobne skrzydło i klamkę u góry, a FIX samą ramę z szybą. */
function addWindow(
  wall: THREE.Group,
  opening: OpeningItem,
  center: number,
  frameMaterial: THREE.Material,
  materials: Materials,
): void {
  const { width, height, bottom } = opening;
  const middle = bottom + height / 2;
  const isTilt = opening.windowVariant !== 'fix50x150';
  const border = (inset: number, bar: number, depth: number, z: number): void => {
    const w = width - 2 * inset;
    const h = height - 2 * inset;
    wall.add(
      box([w, bar, depth], [center, middle - h / 2 + bar / 2, z], frameMaterial),
      box([w, bar, depth], [center, middle + h / 2 - bar / 2, z], frameMaterial),
      box([bar, h - 2 * bar, depth], [center - w / 2 + bar / 2, middle, z], frameMaterial),
      box([bar, h - 2 * bar, depth], [center + w / 2 - bar / 2, middle, z], frameMaterial),
    );
  };
  const frame = 0.05;
  const sash = isTilt ? 0.04 : 0;
  border(0, frame, 0.07, -0.01);
  if (isTilt) {
    border(frame + 0.004, sash, 0.05, -0.012);
    wall.add(box([0.1, 0.02, 0.02], [center, bottom + height - frame - 0.024, 0.022], materials.metal));
  }
  wall.add(box([width + 0.1, 0.02, 0.09], [center, bottom - 0.012, 0.03], materials.trim));
  const glazing = 2 * (frame + sash);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(width - glazing, height - glazing), materials.glass);
  glass.position.set(center, middle, -0.012);
  wall.add(glass);
}

/** Drzwi z ościeżnicą. Klamka leży po stronie przeciwnej do zawiasów. */
function addDoor(
  wall: THREE.Group,
  opening: OpeningItem,
  center: number,
  leaf: LeafMaterials,
  materials: Materials,
): void {
  const { width, height } = opening;
  const jamb = 0.06;
  const leafWidth = width - 2 * jamb - 0.01;
  const leafHeight = height - jamb - 0.02;
  const handleSide = opening.hinge === 'right' ? -1 : 1;
  const handleEdge = center + (handleSide * leafWidth) / 2;
  const hingeX = center - handleSide * (leafWidth / 2 + 0.004);
  wall.add(
    box([jamb, height, 0.075], [center - width / 2 + jamb / 2, height / 2, -0.012], materials.trim),
    box([jamb, height, 0.075], [center + width / 2 - jamb / 2, height / 2, -0.012], materials.trim),
    box([width - 2 * jamb, jamb, 0.075], [center, height - jamb / 2, -0.012], materials.trim),
    box([leafWidth, leafHeight, 0.035], [center, 0.012 + leafHeight / 2, -0.024], leaf.sheet),
    box([0.04, 0.2, 0.012], [handleEdge - handleSide * 0.07, 1.02, 0.001], materials.rubber),
    box([0.13, 0.022, 0.022], [handleEdge - handleSide * 0.115, 1.05, 0.034], materials.metal),
    box([0.02, 0.02, 0.04], [handleEdge - handleSide * 0.06, 1.05, 0.02], materials.metal),
  );
  for (const y of [0.25, leafHeight - 0.3]) {
    wall.add(pipe([hingeX, y, 0.03], [hingeX, y + 0.11, 0.03], 0.011, materials.metal));
  }
}

/* ---------- Dach ---------- */

interface Overhangs {
  x: number;
  front: number;
  back: number;
}

/** Stromy dach dostaje krótszy okap, żeby jego krawędź nie zeszła przed bramę i drzwi. */
function overhangs(config: GarageConfig): Overhangs {
  const eave = (run: number): number => Math.min(0.18, Math.max(0.07, 0.045 / (config.gableRise / (run / 2))));
  switch (config.roofType) {
    case 'gable':
      return { x: eave(config.width), front: 0.15, back: 0.12 };
    case 'gableFrontBack': {
      const overhang = eave(config.length);
      return { x: 0.14, front: overhang, back: overhang };
    }
    case 'right':
    case 'left':
      return { x: 0.12, front: 0.12, back: 0.08 };
    case 'rear':
    case 'front':
      return { x: 0.08, front: 0.14, back: 0.14 };
    case 'hidden':
      return { x: 0, front: 0, back: 0 };
  }
}

/** Czy połać rośnie w stronę dodatnich wartości osi spadku. */
const RISES_POSITIVE = { hidden: true, rear: true, front: false, right: false, left: true } as const;

function buildRoof(config: GarageConfig, m: Materials): THREE.Group {
  const roof = new THREE.Group();
  const { roofType } = config;
  const { xMin, xMax, zMin, zMax } = getFootprint(config);
  const over = overhangs(config);
  const x0 = xMin - over.x;
  const x1 = xMax + over.x;
  const z0 = zMin - over.back;
  const z1 = zMax + over.front;
  const heightAt = (x: number, z: number): number => roofHeightAt(config, x, z) + 0.004;

  const slab = (bounds: { x0: number; x1: number; z0: number; z1: number }, slopeAxis: 'x' | 'z', risesPositive: boolean): void => {
    const geometry = roofSlab({ ...bounds, heightAt, thickness: ROOF_THICKNESS, slopeAxis, risesPositive });
    const mesh = new THREE.Mesh(geometry, [m.roof, m.roofUnderside, m.trim]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    roof.add(mesh);
  };

  if (roofType === 'gable') {
    slab({ x0, x1: 0, z0, z1 }, 'x', true);
    slab({ x0: 0, x1, z0, z1 }, 'x', false);
  } else if (roofType === 'gableFrontBack') {
    slab({ x0, x1, z0, z1: 0 }, 'z', true);
    slab({ x0, x1, z0: 0, z1 }, 'z', false);
  } else {
    slab({ x0, x1, z0, z1 }, roofType === 'left' || roofType === 'right' ? 'x' : 'z', RISES_POSITIVE[roofType]);
  }
  if (roofType === 'hidden') return roof;

  // Wiatrownice i obróbki okapu tuż za krawędzią połaci.
  const edgeHeight = 0.15;
  const offset = 0.014;
  const center = ROOF_THICKNESS - edgeHeight / 2 + 0.012;
  const edge = (ax: number, az: number, bx: number, bz: number): void => {
    roof.add(
      beam([ax, heightAt(ax, az) + center, az], [bx, heightAt(bx, bz) + center, bz], 0.026, edgeHeight, m.trim),
    );
  };
  const stopsX = roofType === 'gable' ? [x0 - offset, 0, x1 + offset] : [x0 - offset, x1 + offset];
  const stopsZ = roofType === 'gableFrontBack' ? [z0, 0, z1] : [z0, z1];
  for (const z of [z0 - offset, z1 + offset]) {
    for (let i = 1; i < stopsX.length; i++) edge(stopsX[i - 1]!, z, stopsX[i]!, z);
  }
  for (const x of [x0 - offset, x1 + offset]) {
    for (let i = 1; i < stopsZ.length; i++) edge(x, stopsZ[i - 1]!, x, stopsZ[i]!);
  }

  if (isGableRoof(roofType)) {
    // Gąsior: dwa pasy blachy wzdłuż kalenicy i wałek na ich styku.
    const isAlongZ = roofType === 'gable';
    const ridgeY = heightAt(0, 0) + ROOF_THICKNESS;
    const reach = 0.17;
    const [from, to] = isAlongZ ? [z0, z1] : [x0, x1];
    for (const side of [-1, 1]) {
      const d = side * reach;
      const drop = heightAt(0, 0) - (isAlongZ ? heightAt(d, 0) : heightAt(0, d));
      const slope = Math.hypot(reach, drop);
      const angle = side * Math.atan2(drop, reach);
      const size = isAlongZ ? ([slope, 0.014, to - from + 0.06] as const) : ([to - from + 0.06, 0.014, slope] as const);
      const cap = new THREE.Mesh(metricBox(...size), m.trim);
      const y = ridgeY - drop / 2 + 0.018;
      if (isAlongZ) {
        cap.position.set(d / 2, y, (from + to) / 2);
        cap.rotation.z = -angle;
      } else {
        cap.position.set((from + to) / 2, y, d / 2);
        cap.rotation.x = angle;
      }
      cap.castShadow = true;
      roof.add(cap);
    }
    const y = ridgeY + 0.014;
    roof.add(
      isAlongZ
        ? pipe([0, y, from - 0.03], [0, y, to + 0.03], 0.032, m.trim)
        : pipe([from - 0.03, y, 0], [to + 0.03, y, 0], 0.032, m.trim),
    );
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

interface CarportWall {
  fill: CarportWallFill;
  spec: Omit<WallSpec, 'openings'>;
}

/** Poziome lamele z przerwami, przycięte od góry do połaci dachu. */
function buildSlatWall({ length, topAt, topStops, position, rotationY }: CarportWall['spec'], m: Materials): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...position);
  group.rotation.y = rotationY;
  const slat = 0.11;
  const pitch = 0.16;
  const clearance = 0.12;
  const stops = [...topStops].sort((a, b) => a - b);
  const peak = Math.max(...stops.map(topAt)) - clearance;
  for (let y = 0.1 + slat / 2, index = 0; y + slat / 2 <= peak; y += pitch, index++) {
    const needed = y + slat / 2 + clearance;
    // Górna krawędź jest wypukła, więc lamela zajmuje jeden ciągły odcinek pod dachem.
    const reach: number[] = [];
    for (let i = 1; i < stops.length; i++) {
      const [a, b] = [stops[i - 1]!, stops[i]!];
      const [ha, hb] = [topAt(a), topAt(b)];
      if (ha >= needed) reach.push(a);
      if (hb >= needed) reach.push(b);
      if (ha >= needed !== hb >= needed) reach.push(a + ((b - a) * (needed - ha)) / (hb - ha));
    }
    const from = Math.min(...reach);
    const to = Math.max(...reach);
    if (to - from < 0.1) continue;
    group.add(box([to - from, slat, 0.022], [(from + to) / 2, y, -0.02], m.slat, { uvShift: 0.2 * index }));
  }
  const half = length / 2;
  for (const u of evenly(-half + 0.03, half - 0.03, 1.2)) {
    const top = topAt(u) - 0.1;
    group.add(box([0.05, top, 0.03], [u, top / 2, -0.047], m.trim));
  }
  return group;
}

function buildCarport(config: GarageConfig, m: Materials): THREE.Group {
  const carport = new THREE.Group();
  if (config.carportSide === 'none') return carport;
  const side = config.carportSide === 'left' ? -1 : 1;
  const wallX = (side * config.width) / 2;
  const outerX = wallX + side * config.carportWidth;
  const postSize = 0.1;
  const postX = outerX - side * (postSize / 2 + 0.05);
  const halfL = config.length / 2;
  const postL = halfL - postSize / 2 - 0.05;
  const nearX = wallX + side * 0.03;
  const height = (x: number, z: number): number => roofHeightAt(config, x, z);
  const beamDrop = 0.055;
  const isRidgeAcross = config.roofType === 'gableFrontBack';

  // Parzysta liczba pól stawia słupek pod kalenicą, gdy ta biegnie nad wiatą w poprzek.
  const rows = evenly(-postL, 0, 2.6);
  const postRows = [...rows, ...rows.slice(0, -1).map((z) => -z)].sort((a, b) => a - b);
  for (const z of postRows) {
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

  /** Belka wzdłuż garażu. Pod kalenicą poprzeczną łamie się na dwie części. */
  const lengthwise = (x: number, end: number, drop: number, size: readonly [number, number], material: THREE.Material): void => {
    const stops = isRidgeAcross ? [-end, 0, end] : [-end, end];
    for (let i = 1; i < stops.length; i++) {
      const [a, b] = [stops[i - 1]!, stops[i]!];
      carport.add(beam([x, height(x, a) - drop, a], [x, height(x, b) - drop, b], ...size, material));
    }
  };
  lengthwise(postX, postL + postSize / 2, beamDrop, [0.08, 0.1], m.trim);
  for (const x of evenly(nearX, postX, 1.05).slice(1, -1)) lengthwise(x, postL, 0.024, [0.04, 0.04], m.steel);

  // Ściany wiaty: przód i tył stoją na przedłużeniu ścian garażu, bok między nimi.
  const span = config.carportWidth;
  const cx = (wallX + outerX) / 2;
  const sideLength = config.length - 2 * WALL;
  const walls: readonly CarportWall[] = [
    {
      fill: config.carportFrontWall,
      spec: {
        length: span,
        topAt: (u) => height(cx + u, halfL),
        topStops: [span / 2, -span / 2],
        position: [cx, 0, halfL],
        rotationY: 0,
      },
    },
    {
      fill: config.carportBackWall,
      spec: {
        length: span,
        topAt: (u) => height(cx - u, -halfL),
        topStops: [span / 2, -span / 2],
        position: [cx, 0, -halfL],
        rotationY: Math.PI,
      },
    },
    {
      fill: config.carportSideWall,
      spec: {
        length: sideLength,
        topAt: (u) => height(outerX, -side * u),
        topStops: isRidgeAcross ? [sideLength / 2, 0, -sideLength / 2] : [sideLength / 2, -sideLength / 2],
        position: [outerX, 0, 0],
        rotationY: (side * Math.PI) / 2,
      },
    },
  ];
  for (const { fill, spec } of walls) {
    if (fill === 'solid') carport.add(buildWall({ ...spec, openings: [] }, m));
    if (fill === 'slats') carport.add(buildSlatWall(spec, m));
  }

  // Kątownik zamyka zewnętrzny narożnik, gdy schodzi się w nim pełna blacha.
  for (const [sz, fill] of [
    [1, config.carportFrontWall],
    [-1, config.carportBackWall],
  ] as const) {
    if (fill === 'solid' || config.carportSideWall === 'solid') addCorner(carport, config, outerX, side, sz, m);
  }
  return carport;
}

/** Narożnik z dwóch pasów blachy tworzących kątownik. `sx` i `sz` wskazują na zewnątrz. */
function addCorner(group: THREE.Group, config: GarageConfig, x: number, sx: number, sz: number, m: Materials): void {
  const flange = 0.11;
  const z = (sz * config.length) / 2;
  const top = Math.min(
    roofHeightAt(config, x, z),
    roofHeightAt(config, x + sx * SKIN, z),
    roofHeightAt(config, x + sx * SKIN, z - sz * flange),
    roofHeightAt(config, x - sx * flange, z + sz * SKIN),
  );
  group.add(
    box([flange + SKIN, top, SKIN], [x + sx * (SKIN - (flange + SKIN) / 2), top / 2, z + sz * (SKIN / 2)], m.trim),
    box([SKIN, top, flange], [x + sx * (SKIN / 2), top / 2, z - sz * (flange / 2)], m.trim),
  );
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

  /** Rynna na okapie bocznym. Rura schodzi przy tylnym narożniku. */
  const alongLength = (side: -1 | 1): void => {
    const wallX = side === -1 ? xMin : xMax;
    const edgeX = wallX + side * over.x;
    const x = edgeX + side * (0.028 + radius);
    const y = roofHeightAt(config, edgeX, 0) - 0.01;
    channel([x, y, zMin - over.back], [x, y, zMax + over.front]);
    const isOpenCarport = config.carportSide === (side === -1 ? 'left' : 'right') && config.carportSideWall === 'open';
    const pipeX = isOpenCarport ? wallX + side * 0.02 : wallX + side * 0.055;
    downpipe([x, y, zMin + 0.12], [pipeX, zMin + 0.12]);
  };
  /**
   * Rynna na okapie przednim albo tylnym. Rura schodzi 8 cm od narożnika garażu,
   * czyli zawsze poza bramą i oknami, które zaczynają się 25 cm od narożnika.
   */
  const alongWidth = (side: -1 | 1): void => {
    const isHidden = config.roofType === 'hidden';
    const wallZ = side === 1 ? zMax : zMin;
    const edgeZ = wallZ + side * (side === 1 ? over.front : over.back);
    const z = isHidden ? wallZ + side * (0.055 + radius) : edgeZ + side * (0.028 + radius);
    const y = isHidden ? config.wallHeight - 0.07 : roofHeightAt(config, 0, edgeZ) - 0.01;
    channel([xMin - over.x, y, z], [xMax + over.x, y, z]);
    const pipeX = (config.carportSide === 'left' ? 1 : -1) * (config.width / 2 - 0.08);
    downpipe([pipeX, y, z], [pipeX, wallZ + side * 0.055]);
  };

  // Rynny wiszą na najniższym okapie, a przy dachu dwuspadowym na obu.
  const byRoof: Record<GarageConfig['roofType'], () => void> = {
    gable: () => {
      alongLength(-1);
      alongLength(1);
    },
    gableFrontBack: () => {
      alongWidth(-1);
      alongWidth(1);
    },
    front: () => alongWidth(1),
    rear: () => alongWidth(-1),
    hidden: () => alongWidth(-1),
    right: () => alongLength(1),
    left: () => alongLength(-1),
  };
  byRoof[config.roofType]();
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
  const { width, length, wallHeight, roofType } = config;
  const group = new THREE.Group();
  const m = createMaterials(config);
  const finishes = createFinishMaterials(config);
  const halfW = width / 2;
  const halfL = length / 2;
  const isHidden = roofType === 'hidden';
  const wallTop = (x: number, z: number): number =>
    isHidden ? wallHeight + PARAPET_RISE - 0.01 : roofHeightAt(config, x, z);
  // Od strony wiaty ściana kończy się pod dachem, bo attyka biegnie wtedy po obrysie całości.
  const sideTop = (side: 'left' | 'right', x: number, z: number): number =>
    config.carportSide === side ? roofHeightAt(config, x, z) : wallTop(x, z);
  /** Górna krawędź od prawej do lewej. Ściana szczytowa ma dodatkowe załamanie w kalenicy. */
  const stops = (half: number, isGableEnd: boolean): number[] => (isGableEnd ? [half, 0, -half] : [half, -half]);
  const widthStops = stops(halfW, roofType === 'gable');

  // Ściany boczne stoją między frontem a tyłem, więc naroża nie nakładają się na siebie.
  const sideLength = length - 2 * WALL;
  const sideStops = stops(sideLength / 2, roofType === 'gableFrontBack');
  const specs: Record<AllWallSide, Omit<WallSpec, 'openings'>> = {
    front: {
      length: width,
      topAt: (u) => wallTop(u, halfL),
      topStops: widthStops,
      position: [0, 0, halfL],
      rotationY: 0,
    },
    back: {
      length: width,
      topAt: (u) => wallTop(-u, -halfL),
      topStops: widthStops,
      position: [0, 0, -halfL],
      rotationY: Math.PI,
    },
    right: {
      length: sideLength,
      topAt: (u) => sideTop('right', halfW, -u),
      topStops: sideStops,
      position: [halfW, 0, 0],
      rotationY: Math.PI / 2,
    },
    left: {
      length: sideLength,
      topAt: (u) => sideTop('left', -halfW, u),
      topStops: sideStops,
      position: [-halfW, 0, 0],
      rotationY: -Math.PI / 2,
    },
  };
  const makeWall = (side: AllWallSide): THREE.Group => {
    const wall = buildWall({ ...specs[side], openings: getWallOpenings(config, side) }, m);
    group.add(wall);
    return wall;
  };
  const walls: Record<AllWallSide, THREE.Group> = {
    front: makeWall('front'),
    back: makeWall('back'),
    left: makeWall('left'),
    right: makeWall('right'),
  };

  for (const opening of config.openings) {
    const wall = walls[opening.wall];
    const center = openingCenter(config, opening);
    if (opening.kind === 'door') addDoor(wall, opening, center, finishes.leaf(opening.finish ?? config.wallFinish), m);
    else addWindow(wall, opening, center, finishes.frame(opening.frameColor ?? 'anthracite'), m);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addCorner(group, config, sx * halfW, sx, sz, m);

  const gateSetters = config.gates.map((item): GateSetter => {
    const { front } = walls;
    const center = gateCenter(config, item);
    addGateFrame(front, center, item.width, item.height, m);
    const [gate, set] = buildGate(item, finishes.leaf(item.finish), m);
    gate.position.x = center;
    front.add(gate);
    if (item.hasAutomation) {
      const y = item.height + 0.02;
      const railLength = Math.min(length - 0.6, item.height + 0.7);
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
