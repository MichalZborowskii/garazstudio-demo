import * as THREE from 'three';
import { LEAF_GAP, SKIN, WALL } from './materials';
import type { Materials } from './materials';
import { box, pipe } from './meshHelpers';

/** Ustawia bramę: 0 to zamknięta, 1 to otwarta. */
export type GateSetter = (progress: number) => void;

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

export function buildSectionalGate(width: number, height: number, m: Materials): [THREE.Group, GateSetter] {
  const gate = new THREE.Group();
  const count = Math.max(4, Math.round(height / 0.52));
  const pitch = height / count;
  const thickness = 0.04;
  const groove = darker(m.gateSmooth, 0.42);
  const panels = Array.from({ length: count }, (_, index) => {
    const panel = new THREE.Group();
    panel.add(
      box([width, pitch - 0.012, thickness], [0, 0, 0], m.gateSmooth, { uvShift: 0.2 * index + 0.03 }),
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
}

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
function buildLeaf(width: number, height: number, m: Materials): THREE.Group {
  const leaf = new THREE.Group();
  const rail = 0.05;
  leaf.add(
    box([width - 2 * rail, height - 2 * rail, 0.024], [width / 2, height / 2, 0], m.gateSheet),
    box([width, rail, 0.036], [width / 2, rail / 2, 0], m.gateSmooth),
    box([width, rail, 0.036], [width / 2, height - rail / 2, 0], m.gateSmooth),
    box([rail, height - 2 * rail, 0.036], [rail / 2, height / 2, 0], m.gateSmooth),
    box([rail, height - 2 * rail, 0.036], [width - rail / 2, height / 2, 0], m.gateSmooth),
  );
  return leaf;
}

export function buildUpAndOverGate(width: number, height: number, m: Materials): [THREE.Group, GateSetter] {
  const gate = new THREE.Group();
  const seal = 0.026;
  const leafWidth = width - 2 * seal;
  const leafHeight = height - seal - LEAF_GAP;
  const hinge = new THREE.Group();
  const leaf = buildLeaf(leafWidth, leafHeight, m);
  leaf.position.set(-leafWidth / 2, -leafHeight, 0);
  const handle = gateHandle(m);
  handle.position.set(0, -leafHeight + 0.95, 0.018);
  hinge.add(leaf, handle);
  gate.add(hinge);
  gate.position.z = -0.026;
  const set: GateSetter = (progress) => {
    const angle = (progress * Math.PI) / 2;
    // Górna krawędź cofa się pod sufit, a dolna wychodzi przed lico o jedną czwartą wysokości.
    hinge.position.set(0, height - seal, -Math.sin(angle) * leafHeight * 0.75);
    hinge.rotation.x = -angle;
  };
  return [gate, set];
}

export function buildDoubleLeafGate(width: number, height: number, m: Materials): [THREE.Group, GateSetter] {
  const gate = new THREE.Group();
  const seal = 0.026;
  const gap = 0.008;
  const leafWidth = (width - 2 * seal - gap) / 2;
  const leafHeight = height - seal - LEAF_GAP;
  const makeHinge = (side: -1 | 1): THREE.Group => {
    const hinge = new THREE.Group();
    const leaf = buildLeaf(leafWidth, leafHeight, m);
    leaf.position.set(side === -1 ? 0 : -leafWidth, LEAF_GAP, 0);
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
  const handle = gateHandle(m);
  handle.position.set(-leafWidth + 0.11, 1.02, 0.018);
  right.add(handle);
  gate.position.z = -0.018;
  const set: GateSetter = (progress) => {
    const angle = progress * Math.PI * 0.58;
    left.rotation.y = -angle;
    right.rotation.y = angle;
  };
  return [gate, set];
}
