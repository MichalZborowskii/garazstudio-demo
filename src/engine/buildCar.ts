import * as THREE from 'three';
import { box } from './meshHelpers';

/** Wymiary auta dla skali: długość, szerokość, wysokość w metrach. */
export const CAR_SIZE = { length: 4.4, width: 1.85, height: 1.55 } as const;

const WHEEL_RADIUS = 0.34;
const AXLE = 1.33;

/** Wyciąga profil boczny (długość, wysokość) na szerokość auta. Przód auta patrzy w +z. */
function extrudeProfile(shape: THREE.Shape, width: number, bevel: number): THREE.ExtrudeGeometry {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: width - 2 * bevel,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 4,
    curveSegments: 20,
  });
  geometry.translate(0, 0, -(width - 2 * bevel) / 2);
  geometry.rotateY(-Math.PI / 2);
  return geometry;
}

function bodyShape(): THREE.Shape {
  const shape = new THREE.Shape();
  const arch = WHEEL_RADIUS + 0.06;
  shape.moveTo(-2.12, 0.3);
  shape.lineTo(-AXLE - arch, 0.27);
  shape.absarc(-AXLE, 0.33, arch, Math.PI, 0, true);
  shape.lineTo(AXLE - arch, 0.27);
  shape.absarc(AXLE, 0.33, arch, Math.PI, 0, true);
  shape.lineTo(2.1, 0.3);
  shape.quadraticCurveTo(2.2, 0.36, 2.2, 0.55);
  shape.quadraticCurveTo(2.19, 0.76, 2.02, 0.82);
  shape.quadraticCurveTo(1.6, 0.94, 1.02, 1);
  shape.lineTo(-2.02, 1.02);
  shape.quadraticCurveTo(-2.2, 0.98, -2.2, 0.72);
  shape.lineTo(-2.19, 0.42);
  shape.quadraticCurveTo(-2.18, 0.32, -2.12, 0.3);
  return shape;
}

function cabinShape(): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(1.12, 0.96);
  shape.quadraticCurveTo(0.62, 1.32, 0.22, 1.5);
  shape.lineTo(-1.5, 1.52);
  shape.quadraticCurveTo(-1.78, 1.48, -2.04, 0.98);
  shape.closePath();
  return shape;
}

function roofShape(): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(0.26, 1.49);
  shape.quadraticCurveTo(-0.4, 1.555, -1.1, CAR_SIZE.height);
  shape.quadraticCurveTo(-1.6, 1.54, -1.72, 1.5);
  shape.lineTo(-1.6, 1.49);
  shape.lineTo(0.1, 1.49);
  shape.closePath();
  return shape;
}

/** Uproszczona sylwetka kombi/SUV. Służy wyłącznie do oceny skali garażu. */
export function buildCar(): THREE.Group {
  const car = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: '#9BA3A8', metalness: 0.55, roughness: 0.34 });
  const glass = new THREE.MeshStandardMaterial({ color: '#1A2126', metalness: 0.3, roughness: 0.12 });
  const rubber = new THREE.MeshStandardMaterial({ color: '#17181A', roughness: 0.85 });
  const rim = new THREE.MeshStandardMaterial({ color: '#B9BEC2', metalness: 0.8, roughness: 0.35 });
  const headlight = new THREE.MeshStandardMaterial({ color: '#E8EEF1', metalness: 0.1, roughness: 0.15 });
  const taillight = new THREE.MeshStandardMaterial({ color: '#7E1A14', roughness: 0.3 });

  const add = (geometry: THREE.BufferGeometry, material: THREE.Material): void => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    car.add(mesh);
  };
  add(extrudeProfile(bodyShape(), CAR_SIZE.width - 0.05, 0.07), paint);
  add(extrudeProfile(cabinShape(), CAR_SIZE.width - 0.3, 0.09), glass);
  add(extrudeProfile(roofShape(), CAR_SIZE.width - 0.34, 0.02), paint);

  for (const side of [-1, 1]) {
    for (const z of [-AXLE, AXLE]) {
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, 0.22, 28), rubber);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.23, 10), rim);
      for (const part of [tire, hub]) {
        part.rotation.z = Math.PI / 2;
        part.position.set(side * (CAR_SIZE.width / 2 - 0.14), WHEEL_RADIUS, z);
        part.castShadow = true;
        car.add(part);
      }
    }
    // Słupek między szybami i lusterko.
    car.add(box([0.02, 0.46, 0.07], [side * 0.77, 1.22, -0.42], paint));
    car.add(box([0.17, 0.11, 0.09], [side * 0.93, 1.03, 0.72], paint));
    car.add(box([0.42, 0.1, 0.1], [side * 0.6, 0.7, 2.12], headlight, { castShadow: false }));
    car.add(box([0.36, 0.12, 0.08], [side * 0.62, 0.84, -2.15], taillight, { castShadow: false }));
  }
  car.add(box([1.1, 0.16, 0.05], [0, 0.45, 2.17], rubber, { castShadow: false }));
  return car;
}
