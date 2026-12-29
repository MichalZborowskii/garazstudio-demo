import * as THREE from 'three';
import { LEAF_GAP, SKIN, WALL } from './materials';
import type { LeafMaterials, Materials } from './materials';
import { box, pipe } from './meshHelpers';
import type { GateItem } from './types';

/** Ustawia bramę: 0 to zamknięta, 1 to otwarta. */
export type GateSetter = (progress: number) => void;

type GateBuilder = (gate: GateItem, leaf: LeafMaterials, m: Materials) => [THREE.Group, GateSetter];

/** Czarna uszczelka i obróbka wokół otworu bramy. */
export function addGateFrame(front: THREE.Group, center: number, width: number, height: number, m: Materials): void {
  const trim = 0.09;
  const seal = 0.022;
  const half = width / 2;
  front.add(
    box([trim, height + trim, SKIN], [center - half - trim / 2, (height + trim) / 2, SKIN / 2], m.trim),
    box([trim, height + trim, SKIN], [center + half + trim / 2, (height + trim) / 2, SKIN / 2], m.trim),
    box([width, trim, SKIN], [center, height + trim / 2, SKIN / 2], m.trim),
    box([seal, height, 0.05], [center - half + seal / 2, height / 2, -0.022], m.rubber),
    box([seal, height, 0.05], [center + half - seal / 2, height / 2, -0.022], m.rubber),
    box([width - 2 * seal, seal, 0.05], [center, height - seal / 2, -0.022], m.rubber),
  );
}

function darker(material: THREE.MeshStandardMaterial, factor: number): THREE.MeshStandardMaterial {
  const copy = material.clone();
  copy.color.setScalar(factor);
  return copy;
}

/** Punkt na prowadnicy bramy segmentowej: pion, łuk i odcinek poziomy pod dachem. */
function trackPoint(distance: number, height: number): readonly [number, number] {
  const radius = 0.1;
  const arc = (Math.PI / 2) * radius;
  if (distance <= height) return [distance, 0];
  if (distance <= height + arc) {
    const angle = (distance - height) / radius;
    return [height + Math.sin(angle) * radius, -(1 - Math.cos(angle)) * radius];
  }
  return [height + radius, -radius - (distance - height - arc)];
}

/** Rząd okienek w górnym panelu. Rama wystaje przed lico, a szyba leży tuż przed ramą. */
function addGlazing(panel: THREE.Group, width: number, pitch: number, front: number, m: Materials): void {
  const count = width < 3 ? 3 : 4;
  const paneWidth = Math.min(0.62, (width / count) * 0.68);
  const paneHeight = Math.min(0.3, pitch * 0.58);
  const frame = 0.03;
  for (let i = 0; i < count; i++) {
    const x = ((i + 0.5) / count - 0.5) * width;
    panel.add(box([paneWidth, paneHeight, 0.012], [x, 0, front + 0.004], m.rubber, { castShadow: false }));
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(paneWidth - 2 * frame, paneHeight - 2 * frame), m.glass);
    glass.position.set(x, 0, front + 0.012);
    panel.add(glass);
  }
}

const buildSectionalGate: GateBuilder = (item, leaf, m) => {
  const { height } = item;
  // Panele chowają się za krawędzią otworu, więc są szersze o luz po obu stronach.
  const width = item.width + 0.03;
  const gate = new THREE.Group();
  const count = Math.max(4, Math.round(height / 0.52));
  const pitch = height / count;
  const thickness = 0.04;
  const groove = darker(leaf.smooth, 0.42);
  const panels = Array.from({ length: count }, (_, index) => {
    const panel = new THREE.Group();
    panel.add(
      box([width, pitch - 0.012, thickness], [0, 0, 0], leaf.smooth, { uvShift: 0.2 * index + 0.03 }),
      box([width, 0.014, thickness - 0.014], [0, pitch / 2, 0], m.rubber, { castShadow: false }),
      box([width, 0.006, 0.002], [0, 0, thickness / 2 + 0.0005], groove, { castShadow: false }),
    );
    gate.add(panel);
    return panel;
  });
  panels[0]?.add(
    box([0.2, 0.035, 0.03], [0, -pitch / 2 + 0.16, thickness / 2 + 0.015], m.rubber),
    box([width, 0.03, thickness], [0, -pitch / 2 + 0.01, 0], m.rubber),
  );
  const top = panels[count - 1];
  if (item.hasGlazing && top) addGlazing(top, width, pitch, thickness / 2, m);
  const set: GateSetter = (progress) => {
    const travel = progress * (height + 0.12);
    panels.forEach((panel, index) => {
      const [y0, z0] = trackPoint(index * pitch + travel, height);
      const [y1, z1] = trackPoint((index + 1) * pitch + travel, height);
      panel.position.set(0, (y0 + y1) / 2, (z0 + z1) / 2);
      panel.rotation.x = Math.atan2(z1 - z0, y1 - y0);
    });
  };
  gate.position.z = -WALL - thickness / 2 - 0.004;
  return [gate, set];
};

function gateHandle(m: Materials): THREE.Group {
  const handle = new THREE.Group();
  handle.add(
    box([0.05, 0.16, 0.012], [0, 0, 0.006], m.rubber),
    box([0.14, 0.024, 0.024], [0, 0.02, 0.045], m.metal),
    box([0.024, 0.024, 0.04], [0, 0.02, 0.026], m.metal),
  );
  return handle;
}

/** Skrzydło z blachy z przetłoczeniem w ramie. Lokalne (0, 0) to lewy dolny róg. */
function buildLeaf(width: number, height: number, { smooth, sheet }: LeafMaterials): THREE.Group {
  const leaf = new THREE.Group();
  const rail = 0.05;
  leaf.add(
    box([width - 2 * rail, height - 2 * rail, 0.024], [width / 2, height / 2, 0], sheet),
    box([width, rail, 0.036], [width / 2, rail / 2, 0], smooth),
    box([width, rail, 0.036], [width / 2, height - rail / 2, 0], smooth),
    box([rail, height - 2 * rail, 0.036], [rail / 2, height / 2, 0], smooth),
    box([rail, height - 2 * rail, 0.036], [width - rail / 2, height / 2, 0], smooth),
  );
  return leaf;
}

/** Furtka w skrzydle: ciemna szczelina, rama w kolorze bramy, zawiasy i klamka. */
function addWicket(leaf: THREE.Group, leafWidth: number, leafHeight: number, { smooth }: LeafMaterials, m: Materials): void {
  const width = Math.min(0.85, leafWidth - 0.2);
  const height = Math.min(1.9, leafHeight - 0.14);
  const bottom = 0.07;
  const x = leafWidth / 2;
  const middle = bottom + height / 2;
  const rail = 0.045;
  const seam = 0.014;
  for (const [inset, bar, depth, material] of [
    [0, seam, 0.04, m.rubber],
    [seam, rail, 0.05, smooth],
  ] as const) {
    const w = width - 2 * inset;
    const h = height - 2 * inset;
    leaf.add(
      box([w, bar, depth], [x, middle - h / 2 + bar / 2, 0], material),
      box([w, bar, depth], [x, middle + h / 2 - bar / 2, 0], material),
      box([bar, h - 2 * bar, depth], [x - w / 2 + bar / 2, middle, 0], material),
      box([bar, h - 2 * bar, depth], [x + w / 2 - bar / 2, middle, 0], material),
    );
  }
  for (const y of [bottom + 0.25, bottom + height - 0.35]) {
    leaf.add(pipe([x - width / 2, y, 0.028], [x - width / 2, y + 0.1, 0.028], 0.012, m.metal));
  }
  const handle = gateHandle(m);
  handle.position.set(x + width / 2 - 0.13, 1.02, 0.013);
  leaf.add(handle);
}

const buildUpAndOverGate: GateBuilder = (item, materials, m) => {
  const { width, height } = item;
  const gate = new THREE.Group();
  const seal = 0.026;
  const leafWidth = width - 2 * seal;
  const leafHeight = height - seal - LEAF_GAP;
  const hinge = new THREE.Group();
  const leaf = buildLeaf(leafWidth, leafHeight, materials);
  leaf.position.set(-leafWidth / 2, -leafHeight, 0);
  hinge.add(leaf);
  if (item.hasWicket) {
    addWicket(leaf, leafWidth, leafHeight, materials, m);
  } else {
    const handle = gateHandle(m);
    handle.position.set(0, -leafHeight + 0.95, 0.018);
    hinge.add(handle);
  }
  gate.add(hinge);
  gate.position.z = -0.026;
  const set: GateSetter = (progress) => {
    const angle = (progress * Math.PI) / 2;
    // Górna krawędź cofa się pod sufit, a dolna wychodzi przed lico o jedną czwartą wysokości.
    hinge.position.set(0, height - seal, -Math.sin(angle) * leafHeight * 0.75);
    hinge.rotation.x = -angle;
  };
  return [gate, set];
};

const buildDoubleLeafGate: GateBuilder = (item, materials, m) => {
  const { width, height } = item;
  const gate = new THREE.Group();
  const seal = 0.026;
  const gap = 0.008;
  const leafWidth = (width - 2 * seal - gap) / 2;
  const leafHeight = height - seal - LEAF_GAP;
  const makeHinge = (side: -1 | 1): THREE.Group => {
    const hinge = new THREE.Group();
    const leaf = buildLeaf(leafWidth, leafHeight, materials);
    leaf.position.set(side === -1 ? 0 : -leafWidth, LEAF_GAP, 0);
    // Furtka siedzi w prawym skrzydle i przejmuje klamkę bramy.
    if (item.hasWicket && side === 1) addWicket(leaf, leafWidth, leafHeight, materials, m);
    hinge.add(leaf);
    for (const y of [0.3, leafHeight - 0.25]) {
      hinge.add(pipe([0, y, 0.022], [0, y + 0.12, 0.022], 0.013, m.metal));
    }
    hinge.position.set(side * (width / 2 - seal), 0, 0);
    gate.add(hinge);
    return hinge;
  };
  const left = makeHinge(-1);
  const right = makeHinge(1);
  if (!item.hasWicket) {
    const handle = gateHandle(m);
    handle.position.set(-leafWidth + 0.11, 1.02, 0.018);
    right.add(handle);
  }
  gate.position.z = -0.018;
  const set: GateSetter = (progress) => {
    const angle = progress * Math.PI * 0.58;
    left.rotation.y = -angle;
    right.rotation.y = angle;
  };
  return [gate, set];
};

const BUILDERS: Record<GateItem['type'], GateBuilder> = {
  sectional: buildSectionalGate,
  upAndOver: buildUpAndOverGate,
  doubleLeaf: buildDoubleLeafGate,
};

export function buildGate(item: GateItem, leaf: LeafMaterials, m: Materials): [THREE.Group, GateSetter] {
  return BUILDERS[item.type](item, leaf, m);
}
