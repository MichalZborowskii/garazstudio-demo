import * as THREE from 'three';
import { formatMeters } from './format';
import { getFootprint } from './geometry';
import type { Point3 } from './meshHelpers';
import type { GarageConfig } from './types';

const INK = '#111827';

function createLabel(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(8, 8, 240, 80);
    ctx.fillStyle = INK;
    ctx.font = '600 50px "Inter Variable", Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 51);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map, depthTest: false, sizeAttenuation: false, toneMapped: false, fog: false }),
  );
  sprite.scale.set(0.066, 0.0248, 1);
  sprite.renderOrder = 11;
  return sprite;
}

export interface DimensionOverlay {
  group: THREE.Group;
  dispose(): void;
}

/** Linie wymiarowe z ukośnymi znacznikami, jak na rysunku architektonicznym. */
export function buildDimensions(config: GarageConfig): DimensionOverlay {
  const group = new THREE.Group();
  const points: number[] = [];
  const line = (a: Point3, b: Point3): void => void points.push(...a, ...b);
  const { xMin, xMax } = getFootprint(config);
  const halfL = config.length / 2;
  const halfW = config.width / 2;
  const ground = 0.03;
  // Przy dużym garażu kamera stoi dalej, więc znaczniki i odsunięcie linii rosną razem z nim.
  const scale = Math.min(1.8, Math.max(1, Math.max(xMax - xMin, config.length) / 7));
  const tick = 0.13 * scale;
  const gap = 0.75 * scale;

  const label = (text: string, position: Point3): void => {
    const sprite = createLabel(text);
    sprite.position.set(...position);
    group.add(sprite);
  };

  const widthLine = (from: number, to: number): void => {
    const z = halfL + gap;
    line([from, ground, z], [to, ground, z]);
    for (const x of [from, to]) {
      line([x, ground, halfL + 0.12], [x, ground, z + 0.15]);
      line([x - tick, ground, z + tick], [x + tick, ground, z - tick]);
    }
    label(formatMeters(to - from), [(from + to) / 2, ground, z]);
  };
  widthLine(-halfW, halfW);
  if (config.carportSide === 'left') widthLine(xMin, -halfW);
  if (config.carportSide === 'right') widthLine(halfW, xMax);

  const sideX = xMax + 0.6 * scale;
  line([sideX, ground, -halfL], [sideX, ground, halfL]);
  for (const z of [-halfL, halfL]) {
    line([xMax + 0.12, ground, z], [sideX + 0.15, ground, z]);
    line([sideX - tick, ground, z + tick], [sideX + tick, ground, z - tick]);
  }
  label(formatMeters(config.length), [sideX, ground, 0]);

  // Wysokość pokazujemy przy ścianie garażu, nigdy przy słupku wiaty, bo tam okap jest niżej.
  const isCarportRight = config.carportSide === 'right';
  const heightX = isCarportRight ? -halfW - 0.45 * scale : xMax + 0.6 * scale;
  const heightZ = isCarportRight ? halfL : -halfL;
  const wallHeight = config.wallHeight;
  line([heightX, 0, heightZ], [heightX, wallHeight, heightZ]);
  for (const y of [ground, wallHeight]) {
    line([heightX - tick, y - tick, heightZ], [heightX + tick, y + tick, heightZ]);
  }
  label(formatMeters(wallHeight, 2), [heightX, wallHeight * 0.55, heightZ]);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const material = new THREE.LineBasicMaterial({ color: INK, fog: false, toneMapped: false });
  group.add(new THREE.LineSegments(geometry, material));

  return {
    group,
    dispose: () => {
      group.removeFromParent();
      geometry.dispose();
      material.dispose();
      for (const child of group.children) {
        if (child instanceof THREE.Sprite) {
          child.material.map?.dispose();
          child.material.dispose();
        }
      }
    },
  };
}
