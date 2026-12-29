import * as THREE from 'three';
import { createSheetMaterial, getGroundTextures } from './textures';
import type { GarageConfig } from './types';

/** Grubość ściany z blachy i odstępy, które wykluczają migotanie nakładających się płaszczyzn. */
export const WALL = 0.04;
export const SKIN = 0.012;
export const ROOF_THICKNESS = 0.045;
export const PROFILE = 0.05;
/** Szczelina między skrzydłem bramy a podłożem. */
export const LEAF_GAP = 0.008;
export const INNER = WALL + PROFILE / 2 + 0.008;

export interface Materials {
  wall: THREE.MeshStandardMaterial;
  roof: THREE.MeshStandardMaterial;
  roofUnderside: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  gateSmooth: THREE.MeshStandardMaterial;
  gateSheet: THREE.MeshStandardMaterial;
  slat: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  lining: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  floor: THREE.MeshStandardMaterial;
}

export function createMaterials(config: GarageConfig): Materials {
  const { wallFinish, roofFinish, gateFinish, trimFinish, ribDirection } = config;
  const roofKind = config.roofCover === 'tile' ? 'tile' : 'ribbed';
  const roofUnderside = config.hasAntiCondensation
    ? new THREE.MeshStandardMaterial({ color: '#B4B6B6', roughness: 1 })
    : new THREE.MeshStandardMaterial({ color: '#8D9498', roughness: 0.6, metalness: 0.4 });
  const galvanized = config.structureType === 'closedGalvanized';
  const lining = createSheetMaterial('ral9010', {
    kind: 'ribbed',
    direction: ribDirection,
    side: THREE.BackSide,
  });
  lining.color.set('#8F9599');
  lining.envMapIntensity = 0.55;
  return {
    wall: createSheetMaterial(wallFinish, { direction: ribDirection }),
    roof: createSheetMaterial(roofFinish, { kind: roofKind, direction: 'vertical', matte: true }),
    roofUnderside,
    trim: createSheetMaterial(trimFinish, { kind: 'smooth' }),
    gateSmooth: createSheetMaterial(gateFinish, { kind: 'smooth' }),
    gateSheet: createSheetMaterial(gateFinish, { direction: ribDirection }),
    slat: createSheetMaterial(wallFinish, { kind: 'smooth' }),
    steel: new THREE.MeshStandardMaterial({
      color: galvanized ? '#B8BEC2' : '#6C7377',
      metalness: galvanized ? 0.75 : 0.35,
      roughness: galvanized ? 0.36 : 0.6,
    }),
    lining,
    rubber: new THREE.MeshStandardMaterial({ color: '#141516', roughness: 0.8 }),
    metal: new THREE.MeshStandardMaterial({ color: '#C3C8CB', metalness: 0.85, roughness: 0.3 }),
    floor: createGroundMaterial('concrete'),
  };
}

export function createGroundMaterial(style: GarageConfig['groundStyle']): THREE.MeshStandardMaterial {
  const textures = getGroundTextures(style);
  return new THREE.MeshStandardMaterial({
    map: textures.map,
    bumpMap: textures.bumpMap,
    bumpScale: style === 'grass' ? 1.6 : 1,
    roughnessMap: textures.roughnessMap,
    roughness: 1,
    metalness: 0,
    envMapIntensity: 0.75,
  });
}
