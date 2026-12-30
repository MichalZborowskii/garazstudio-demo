import * as THREE from 'three';
import { clamp01, createCanvas, hash, mix, noise, paintFinish, ribProfile, smooth } from './finishPaint';
import type { RibProfile, Texel } from './finishPaint';
import { FINISH_CATALOG } from './types';
import type { CladdingFinish, GroundStyle, RibDirection, RibWidth } from './types';

/**
 * Proceduralne tekstury PBR rysowane na canvasie. Każda powstaje raz i trafia do cache.
 * Współrzędne UV modelu są w metrach, więc `repeat` to odwrotność rozmiaru kafla.
 */

export interface TextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

const ANISOTROPY = 4;
/** Liczba przetłoczeń na metr: wąskie T-7 i szerokie T-17. */
const RIBS_PER_METER: Record<RibWidth, number> = { narrow: 8, wide: 4 };

function toTexture(canvas: HTMLCanvasElement, repeatX: number, repeatY: number, isColor: boolean) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = ANISOTROPY;
  if (isColor) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

interface PaintOptions {
  width: number;
  height: number;
  /** Rozmiar kafla w metrach. */
  tileX: number;
  tileY: number;
  /** Obraca kafel o 90 stopni (np. przetłoczenia pionowe). */
  rotate?: boolean;
  paint: (u: number, v: number, out: Texel) => void;
}

/** Wypełnia trzy mapy naraz. `v` rośnie w dół canvasu. */
function paintTextureSet({ width, height, tileX, tileY, rotate, paint }: PaintOptions): TextureSet {
  const layers = [0, 1, 2].map(() => new ImageData(width, height));
  const [color, bump, rough] = layers as [ImageData, ImageData, ImageData];
  const texel: Texel = { r: 0, g: 0, b: 0, height: 0, roughness: 0 };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      paint((x + 0.5) / width, (y + 0.5) / height, texel);
      const i = (y * width + x) * 4;
      color.data[i] = texel.r;
      color.data[i + 1] = texel.g;
      color.data[i + 2] = texel.b;
      const h = clamp01(texel.height) * 255;
      const r = clamp01(texel.roughness) * 255;
      bump.data.fill(h, i, i + 3);
      rough.data.fill(r, i, i + 3);
      color.data[i + 3] = bump.data[i + 3] = rough.data[i + 3] = 255;
    }
  }

  const build = (data: ImageData, isColor: boolean): THREE.CanvasTexture => {
    const [source, sourceCtx] = createCanvas(width, height);
    sourceCtx.putImageData(data, 0, 0);
    if (!rotate) return toTexture(source, 1 / tileX, 1 / tileY, isColor);
    const [turned, turnedCtx] = createCanvas(height, width);
    turnedCtx.translate(0, width);
    turnedCtx.rotate(-Math.PI / 2);
    turnedCtx.drawImage(source, 0, 0);
    return toTexture(turned, 1 / tileY, 1 / tileX, isColor);
  };

  return { map: build(color, true), bumpMap: build(bump, false), roughnessMap: build(rough, false) };
}

const cache = new Map<string, TextureSet>();

function cached(key: string, create: () => TextureSet): TextureSet {
  const existing = cache.get(key);
  if (existing) return existing;
  const created = create();
  cache.set(key, created);
  return created;
}

/* ---------- Blacha ---------- */

const RIB_SOFTNESS: Record<RibWidth, number> = { narrow: 1.5, wide: 0.85 };

const SEAMS_PER_METER = 2;

/** Rąbek stojący: gładki pas o szerokości 50 cm i ostry, wysoki szew z cieniem po jednej stronie. */
function seamProfile(t: number): RibProfile {
  const height = smooth(0.0, 0.012, t) * (1 - smooth(0.04, 0.052, t));
  let shade = 0.97 + 0.14 * height;
  shade -= 0.42 * Math.exp(-(((t - 0.066) / 0.016) ** 2));
  shade -= 0.12 * smooth(0.93, 1, t);
  return { height, shade };
}

const FLAT_PROFILE: RibProfile = { height: 0.5, shade: 1 };

/** Blacha z przetłoczeniami, gładka obróbka i panel bramy albo dach na rąbek stojący. */
export type SheetKind = 'ribbed' | 'smooth' | 'seam';

export function getSheetTextures(
  finish: CladdingFinish,
  kind: SheetKind,
  direction: RibDirection = 'horizontal',
  ribWidth: RibWidth = 'wide',
): TextureSet {
  // Gładka blacha i rąbek nie zależą od przetłoczeń, więc nie mnożymy dla nich tekstur.
  const variant = kind === 'ribbed' ? ribWidth : '-';
  return cached(`sheet:${finish}:${kind}:${direction}:${variant}`, () => {
    const isWood = FINISH_CATALOG[finish].isWood;
    const ribs = RIBS_PER_METER[ribWidth];
    const detail = { grainX: 64, boards: kind === 'ribbed' ? ribs : 5 };
    const profileAt = (v: number): RibProfile => {
      if (kind === 'ribbed') return ribProfile((v * ribs) % 1, RIB_SOFTNESS[ribWidth]);
      return kind === 'seam' ? seamProfile((v * SEAMS_PER_METER) % 1) : FLAT_PROFILE;
    };
    return paintTextureSet({
      // Przetłoczenia biegną wzdłuż u, więc jednolita blacha może mieć wąski kafel.
      width: isWood ? 512 : 128,
      height: 256,
      tileX: isWood ? 2 : 0.5,
      tileY: 1,
      rotate: direction === 'vertical',
      paint: (u, v, out) => {
        paintFinish(finish, u, v, out, detail);
        const profile = profileAt(v);
        out.r = Math.min(255, out.r * profile.shade);
        out.g = Math.min(255, out.g * profile.shade);
        out.b = Math.min(255, out.b * profile.shade);
        out.height = profile.height;
      },
    });
  });
}

const TILE_WAVES = 5;
const TILE_ROWS = 3;

/** Blachodachówka: fala w poprzek połaci i uskok co 35 cm wzdłuż spadu. */
export function getRoofTileTextures(finish: CladdingFinish): TextureSet {
  return cached(`tile:${finish}`, () =>
    paintTextureSet({
      width: 256,
      height: 256,
      tileX: 1,
      tileY: 1.05,
      paint: (u, v, out) => {
        paintFinish(finish, u, v, out);
        const wave = 0.5 + 0.5 * Math.cos(u * TILE_WAVES * Math.PI * 2);
        const crest = wave ** 0.7;
        const row = (v * TILE_ROWS + (1 - crest) * 0.1) % 1;
        const step = row * 0.45;
        const lip = Math.exp(-(((row - 0.965) / 0.03) ** 2));
        const underLip = Math.exp(-((row / 0.07) ** 2));
        const slope = -Math.sin(u * TILE_WAVES * Math.PI * 2);
        const shade = 0.72 + crest * 0.3 + slope * 0.1 + lip * 0.16 - underLip * 0.36;
        out.r = clamp01((out.r * shade) / 255) * 255;
        out.g = clamp01((out.g * shade) / 255) * 255;
        out.b = clamp01((out.b * shade) / 255) * 255;
        out.height = crest * 0.55 + step;
        out.roughness = 0.7;
      },
    }),
  );
}

/* ---------- Podłoże ---------- */

function paintPaving(u: number, v: number, out: Texel): void {
  const rows = 20;
  const columns = 10;
  const rowPosition = v * rows;
  const row = Math.floor(rowPosition);
  const columnPosition = u * columns + (row % 2) * 0.5;
  const column = Math.floor(columnPosition) % columns;
  const edgeX = Math.min(columnPosition % 1, 1 - (columnPosition % 1)) * 0.2;
  const edgeY = Math.min(rowPosition % 1, 1 - (rowPosition % 1)) * 0.1;
  const block = smooth(0.0025, 0.0085, Math.min(edgeX, edgeY));
  const tone = 132 + (hash(column, row, 21) - 0.5) * 40;
  const warm = (hash(column, row, 22) - 0.5) * 10;
  const grit = (noise(u, v, 256, 256, 23) - 0.5) * 22 + (noise(u, v, 7, 7, 24) - 0.5) * 16;
  const value = mix(82, tone + grit, block);
  out.r = value + warm;
  out.g = value + warm * 0.4;
  out.b = value - warm * 0.4 + 2;
  out.height = block;
  out.roughness = 0.9;
}

function paintConcrete(u: number, v: number, out: Texel): void {
  const stains = noise(u, v, 4, 4, 31) * 0.6 + noise(u, v, 11, 11, 32) * 0.4;
  const grit = noise(u, v, 256, 256, 33) - 0.5;
  const joint = Math.min(u, 1 - u, v, 1 - v) * 3;
  const slab = smooth(0.004, 0.012, joint);
  const value = mix(98, 158 + (stains - 0.5) * 26 + grit * 14, slab);
  out.r = value;
  out.g = value - 1;
  out.b = value - 5;
  out.height = mix(0, 0.85 + grit * 0.15, slab);
  out.roughness = 0.86 + (stains - 0.5) * 0.12;
}

function createGrass(): TextureSet {
  const size = 512;
  const tile = 4;
  const [color, ctx] = createCanvas(size, size);
  const [bump, bumpCtx] = createCanvas(size, size);
  ctx.fillStyle = '#58663B';
  ctx.fillRect(0, 0, size, size);
  bumpCtx.fillStyle = '#404040';
  bumpCtx.fillRect(0, 0, size, size);
  ctx.lineWidth = 1.1;
  bumpCtx.lineWidth = 1.1;
  // Kępa to cztery źdźbła w jednej ścieżce: gęstość murawy bez czterokrotnej liczby pociągnięć.
  for (let i = 0; i < 4500; i++) {
    const cx = hash(i, 1, 41) * size;
    const cy = hash(i, 2, 41) * size;
    const patch = noise(cx / size, cy / size, 5, 5, 42);
    const tone = hash(i, 5, 41);
    const hue = 70 + patch * 16 + tone * 8;
    const light = 23 + tone * 17 + (patch - 0.5) * 8;
    ctx.strokeStyle = `hsl(${hue} 22% ${light}%)`;
    bumpCtx.strokeStyle = `hsl(0 0% ${30 + tone * 60}%)`;
    const tuft = new Path2D();
    for (let k = 0; k < 4; k++) {
      const x = (cx + hash(i, 10 + k, 41) * 48) % size;
      const y = (cy + hash(i, 20 + k, 41) * 48) % size;
      const angle = hash(i, 30 + k, 41) * Math.PI * 2;
      const blade = 3 + hash(i, 40 + k, 41) * 5.5;
      const dx = Math.cos(angle) * blade;
      const dy = Math.sin(angle) * blade;
      tuft.moveTo(x, y);
      tuft.lineTo(x + dx, y + dy);
      // Źdźbła wychodzące poza krawędź rysujemy drugi raz po przeciwnej stronie.
      const shiftX = x + dx < 0 ? size : x + dx > size ? -size : 0;
      const shiftY = y + dy < 0 ? size : y + dy > size ? -size : 0;
      if (shiftX || shiftY) {
        tuft.moveTo(x + shiftX, y + shiftY);
        tuft.lineTo(x + dx + shiftX, y + dy + shiftY);
      }
    }
    ctx.stroke(tuft);
    bumpCtx.stroke(tuft);
  }
  const [rough, roughCtx] = createCanvas(4, 4);
  roughCtx.fillStyle = '#F2F2F2';
  roughCtx.fillRect(0, 0, 4, 4);
  return {
    map: toTexture(color, 1 / tile, 1 / tile, true),
    bumpMap: toTexture(bump, 1 / tile, 1 / tile, false),
    roughnessMap: toTexture(rough, 1, 1, false),
  };
}

export function getGroundTextures(style: GroundStyle): TextureSet {
  return cached(`ground:${style}`, () => {
    if (style === 'grass') return createGrass();
    const isPaving = style === 'paving';
    return paintTextureSet({
      width: 512,
      height: 512,
      tileX: isPaving ? 2 : 3,
      tileY: isPaving ? 2 : 3,
      paint: isPaving ? paintPaving : paintConcrete,
    });
  });
}

/** Szyba: jasne niebo u góry, ciemniejsza linia drzew u dołu. UV od 0 do 1. */
export function getGlassTexture(): THREE.CanvasTexture {
  return cached('glass', () => {
    const [canvas, ctx] = createCanvas(256, 256);
    const sky = ctx.createLinearGradient(0, 0, 40, 256);
    sky.addColorStop(0, '#C9D8E2');
    sky.addColorStop(0.55, '#93A9B8');
    sky.addColorStop(0.72, '#55656E');
    sky.addColorStop(1, '#2C363C');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(60, 0);
    ctx.lineTo(130, 0);
    ctx.lineTo(50, 256);
    ctx.lineTo(-20, 256);
    ctx.fill();
    const map = toTexture(canvas, 1, 1, true);
    return { map, bumpMap: map, roughnessMap: map };
  }).map;
}

/**
 * Miękki cień kontaktowy: ciemny prostokąt obrysu z rozmyciem i eliptycznym zanikiem.
 * `coverage` to udział obrysu garażu w boku tekstury.
 */
export const SHADOW_COVERAGE = 0.62;

export function getContactShadowTexture(): THREE.CanvasTexture {
  return cached('contact-shadow', () => {
    const size = 256;
    const [canvas, ctx] = createCanvas(size, size);
    const image = ctx.createImageData(size, size);
    const half = SHADOW_COVERAGE;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const nx = Math.abs(((x + 0.5) / size) * 2 - 1);
        const ny = Math.abs(((y + 0.5) / size) * 2 - 1);
        const outside = Math.hypot(Math.max(0, nx - half), Math.max(0, ny - half)) / (1 - half);
        const falloff = (1 - smooth(0, 1, outside)) ** 1.8;
        const ellipse = 1 - smooth(0.55, 1.3, Math.hypot(nx, ny));
        image.data[(y * size + x) * 4 + 3] = 255 * falloff * mix(0.75, 1, ellipse);
      }
    }
    ctx.putImageData(image, 0, 0);
    const map = toTexture(canvas, 1, 1, true);
    map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
    return { map, bumpMap: map, roughnessMap: map };
  }).map;
}

/* ---------- Materiały ---------- */

export interface SheetMaterialOptions {
  kind?: SheetKind | 'tile';
  direction?: RibDirection;
  ribWidth?: RibWidth;
  side?: THREE.Side;
  /** Matowa powłoka. Na dachu usuwa biały odblask przy patrzeniu pod światło. */
  matte?: boolean;
}

/** Wspólny materiał blachy, żeby ściany, dach, brama i obróbki odbijały światło tak samo. */
export function createSheetMaterial(
  finish: CladdingFinish,
  {
    kind = 'ribbed',
    direction = 'horizontal',
    ribWidth = 'wide',
    side = THREE.FrontSide,
    matte = false,
  }: SheetMaterialOptions = {},
): THREE.MeshStandardMaterial {
  const textures =
    kind === 'tile' ? getRoofTileTextures(finish) : getSheetTextures(finish, kind, direction, ribWidth);
  const { isWood, isZinc } = FINISH_CATALOG[finish];
  const metalness = isWood ? 0.05 : isZinc ? 0.5 : 0.25;
  return new THREE.MeshStandardMaterial({
    map: textures.map,
    roughnessMap: matte ? null : textures.roughnessMap,
    bumpMap: kind === 'smooth' ? null : textures.bumpMap,
    bumpScale: kind === 'tile' ? 0.5 : kind === 'seam' ? 0.7 : 0.4,
    metalness: matte ? 0.05 : metalness,
    roughness: matte ? 0.92 : 1,
    side,
  });
}
