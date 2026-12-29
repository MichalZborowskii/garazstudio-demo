import * as THREE from 'three';
import { createSheetMaterial, getGlassTexture, getGroundTextures } from './textures';
import type { CladdingFinish, GarageConfig, WindowFrameColor } from './types';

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
  slat: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  lining: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  floor: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
}

/** Blacha skrzydła: gładka na ramę i panele oraz z przetłoczeniem na wypełnienie. */
export interface LeafMaterials {
  smooth: THREE.MeshStandardMaterial;
  sheet: THREE.MeshStandardMaterial;
}

/** Materiały skrzydeł i ram okiennych. Elementy w tym samym kolorze dzielą jeden komplet. */
export interface FinishMaterials {
  leaf(finish: CladdingFinish): LeafMaterials;
  frame(color: WindowFrameColor): THREE.MeshStandardMaterial;
}

export function createFinishMaterials({ ribDirection, ribWidth }: GarageConfig): FinishMaterials {
  const leaves = new Map<CladdingFinish, LeafMaterials>();
  const frames = new Map<WindowFrameColor, THREE.MeshStandardMaterial>();
  return {
    leaf: (finish) => {
      const existing = leaves.get(finish);
      if (existing) return existing;
      const created = {
        smooth: createSheetMaterial(finish, { kind: 'smooth' }),
        sheet: createSheetMaterial(finish, { direction: ribDirection, ribWidth }),
      };
      leaves.set(finish, created);
      return created;
    },
    frame: (color) => {
      const existing = frames.get(color);
      if (existing) return existing;
      const created =
        color === 'goldenOak'
          ? createSheetMaterial('goldenOak', { kind: 'smooth' })
          : new THREE.MeshStandardMaterial({ color: color === 'white' ? '#F1F1EE' : '#30363A', roughness: 0.45 });
      frames.set(color, created);
      return created;
    },
  };
}

export function createMaterials(config: GarageConfig): Materials {
  const { wallFinish, roofFinish, trimFinish, ribDirection, ribWidth } = config;
  const roofKind = ({ trapez: 'ribbed', tile: 'tile', standingSeam: 'seam' } as const)[config.roofCover];
  const roofUnderside = config.hasAntiCondensation
    ? new THREE.MeshStandardMaterial({ color: '#B4B6B6', roughness: 1 })
    : new THREE.MeshStandardMaterial({ color: '#8D9498', roughness: 0.6, metalness: 0.4 });
  const galvanized = config.structureType === 'closedGalvanized';
  const lining = createSheetMaterial('ral9010', {
    kind: 'ribbed',
    direction: ribDirection,
    ribWidth,
    side: THREE.BackSide,
  });
  lining.color.set('#8F9599');
  lining.envMapIntensity = 0.55;
  return {
    wall: createSheetMaterial(wallFinish, { direction: ribDirection, ribWidth }),
    roof: createSheetMaterial(roofFinish, { kind: roofKind, direction: 'vertical', matte: true }),
    roofUnderside,
    trim: createSheetMaterial(trimFinish, { kind: 'smooth' }),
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
    glass: new THREE.MeshStandardMaterial({
      map: getGlassTexture(),
      transparent: true,
      opacity: 0.86,
      roughness: 0.06,
      metalness: 0.35,
      envMapIntensity: 1.4,
      side: THREE.DoubleSide,
    }),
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
