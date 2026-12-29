import * as THREE from 'three';
import { getFootprint } from './geometry';
import type { GarageConfig, YardPlacement } from './types';

/** Dopasowanie światła garażu do zdjęcia. Wartość neutralna: 1, 1, 0. */
export interface LightMatch {
  brightness: number;
  contrast: number;
  warmth: number;
}

export const NEUTRAL_LIGHT: LightMatch = { brightness: 1, contrast: 1, warmth: 0 };
export const DEFAULT_PLACEMENT: YardPlacement = { x: 0, y: -0.25, scale: 0.9, rotation: 28, cameraHeight: 1.7 };

export interface LightTransfer {
  gain: readonly [number, number, number];
  offset: number;
}

/** Jedna funkcja liniowa na kanał. Używa jej podgląd (filtr SVG) i eksport do pliku. */
export function lightTransfer({ brightness, contrast, warmth }: LightMatch): LightTransfer {
  const base = brightness * contrast;
  return {
    gain: [base * (1 + 0.12 * warmth), base * (1 + 0.02 * warmth), base * (1 - 0.14 * warmth)],
    offset: 0.5 * (1 - contrast),
  };
}

export function applyLightTransfer(pixels: Uint8ClampedArray, { gain, offset }: LightTransfer): void {
  const shift = offset * 255;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] === 0) continue;
    pixels[i] = pixels[i]! * gain[0] + shift;
    pixels[i + 1] = pixels[i + 1]! * gain[1] + shift;
    pixels[i + 2] = pixels[i + 2]! * gain[2] + shift;
  }
}

const CAMERA_DISTANCE = 13;
const CAMERA_FOV = 35;

export function createPhotoCamera(): THREE.PerspectiveCamera {
  return new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 100);
}

/**
 * Kamera patrzy poziomo, więc pionowe krawędzie zostają pionowe jak na zdjęciu.
 * Położenie i skala działają na gotowym rzucie: przesuwają obraz bez zmiany perspektywy.
 */
export function placeOnPhoto(
  camera: THREE.PerspectiveCamera,
  pivot: THREE.Object3D,
  config: GarageConfig,
  placement: YardPlacement,
  aspect: number,
): void {
  const { xMin, xMax } = getFootprint(config);
  pivot.rotation.y = THREE.MathUtils.degToRad(placement.rotation);
  pivot.children[0]?.position.setX(-(xMin + xMax) / 2);

  camera.aspect = aspect;
  camera.position.set(0, placement.cameraHeight, CAMERA_DISTANCE);
  camera.lookAt(0, placement.cameraHeight, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();

  const middle = new THREE.Vector3(0, config.wallHeight / 2, 0).project(camera);
  const { scale, x, y } = placement;
  const shift = new THREE.Matrix4().set(
    scale, 0, 0, x,
    0, scale, 0, y - scale * middle.y,
    0, 0, 1, 0,
    0, 0, 0, 1,
  );
  camera.projectionMatrix.premultiply(shift);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}
