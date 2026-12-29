import * as THREE from 'three';

export type Point3 = readonly [number, number, number];

/** Prostopadłościan z UV w metrach. Słoje i przetłoczenia biegną wzdłuż dłuższej krawędzi ściany. */
export function metricBox(width: number, height: number, depth: number, uvShift = 0): THREE.BoxGeometry {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const uv = geometry.getAttribute('uv');
  const faces: readonly (readonly [number, number])[] = [
    [depth, height],
    [depth, height],
    [width, depth],
    [width, depth],
    [width, height],
    [width, height],
  ];
  faces.forEach(([faceU, faceV], face) => {
    for (let i = face * 4; i < face * 4 + 4; i++) {
      const u = uv.getX(i) * faceU;
      const v = uv.getY(i) * faceV;
      if (faceU >= faceV) uv.setXY(i, u + uvShift * 0.37, v + uvShift);
      else uv.setXY(i, v + uvShift * 0.37, u + uvShift);
    }
  });
  return geometry;
}

export interface BoxOptions {
  uvShift?: number;
  castShadow?: boolean;
}

export function box(
  size: Point3,
  position: Point3,
  material: THREE.Material,
  { uvShift = 0, castShadow = true }: BoxOptions = {},
): THREE.Mesh {
  const mesh = new THREE.Mesh(metricBox(size[0], size[1], size[2], uvShift), material);
  mesh.position.set(...position);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  return mesh;
}

/** Belka o przekroju `width` x `height` poprowadzona między dwoma punktami. */
export function beam(
  from: Point3,
  to: Point3,
  width: number,
  height: number,
  material: THREE.Material,
): THREE.Mesh {
  const start = new THREE.Vector3(...from);
  const end = new THREE.Vector3(...to);
  const direction = end.clone().sub(start);
  const length = direction.length();
  const mesh = new THREE.Mesh(metricBox(width, height, length), material);
  mesh.position.copy(start).addScaledVector(direction, 0.5);
  if (Math.hypot(direction.x, direction.z) < 1e-4) mesh.rotation.x = Math.PI / 2;
  else mesh.lookAt(end);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Rura okrągła między dwoma punktami. */
export function pipe(from: Point3, to: Point3, radius: number, material: THREE.Material): THREE.Mesh {
  const start = new THREE.Vector3(...from);
  const direction = new THREE.Vector3(...to).sub(start);
  const length = direction.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 14), material);
  mesh.position.copy(start).addScaledVector(direction, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  mesh.castShadow = true;
  return mesh;
}

export interface SlabOptions {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  heightAt: (x: number, z: number) => number;
  thickness: number;
  /** Oś, wzdłuż której opada połać. Decyduje o kierunku przetłoczeń. */
  slopeAxis: 'x' | 'z';
  /** Czy połać rośnie w stronę dodatnich wartości osi spadku. */
  risesPositive: boolean;
}

/** Płaska połać dachu o stałej grubości. Grupy materiałów: 0 góra, 1 spód, 2 krawędzie. */
export function roofSlab(options: SlabOptions): THREE.BufferGeometry {
  const { x0, x1, z0, z1, heightAt, thickness, slopeAxis, risesPositive } = options;
  const corners: readonly (readonly [number, number])[] = [
    [x0, z1],
    [x1, z1],
    [x1, z0],
    [x0, z0],
  ];
  const bottom = corners.map(([x, z]): Point3 => [x, heightAt(x, z), z]);
  const top = bottom.map(([x, y, z]): Point3 => [x, y + thickness, z]);
  const rise = slopeAxis === 'x' ? heightAt(x1, z0) - heightAt(x0, z0) : heightAt(x0, z1) - heightAt(x0, z0);
  const run = slopeAxis === 'x' ? x1 - x0 : z1 - z0;
  const stretch = Math.hypot(rise, run) / run;
  const sign = risesPositive ? 1 : -1;
  const planarUv = ([x, , z]: Point3): [number, number] =>
    slopeAxis === 'x' ? [z, x * stretch * sign] : [x, z * stretch * sign];

  const positions: number[] = [];
  const uvs: number[] = [];
  const geometry = new THREE.BufferGeometry();
  const quad = (points: readonly Point3[], coords: readonly (readonly [number, number])[]): void => {
    for (const index of [0, 1, 2, 0, 2, 3]) {
      positions.push(...points[index]!);
      uvs.push(...coords[index]!);
    }
  };

  quad(top, top.map(planarUv));
  const reversed = [...bottom].reverse();
  quad(reversed, reversed.map(planarUv));
  for (let i = 0; i < 4; i++) {
    const a = bottom[i]!;
    const b = bottom[(i + 1) % 4]!;
    const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
    quad(
      [a, b, top[(i + 1) % 4]!, top[i]!],
      [
        [0, 0],
        [length, 0],
        [length, thickness],
        [0, thickness],
      ],
    );
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.addGroup(0, 6, 0);
  geometry.addGroup(6, 6, 1);
  geometry.addGroup(12, 24, 2);
  geometry.computeVertexNormals();
  return geometry;
}

/** Zwalnia geometrie i materiały. Tekstury zostają w cache i służą kolejnym modelom. */
export function disposeTree(root: THREE.Object3D): void {
  const materials = new Set<THREE.Material>();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    const material = object.material as THREE.Material | THREE.Material[];
    for (const entry of Array.isArray(material) ? material : [material]) materials.add(entry);
  });
  for (const material of materials) material.dispose();
  root.clear();
}
