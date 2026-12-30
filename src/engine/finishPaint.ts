import { FINISH_CATALOG } from './types';
import type { CladdingFinish, WoodFinish } from './types';

/**
 * Rysowanie kolorów i przetłoczeń blachy bez Three.js. Korzysta z niego panel (kafelki kolorów)
 * oraz `textures.ts`. Import `three` w tym pliku wciągnąłby silnik 3D do startu strony.
 */

type Rgb = readonly [number, number, number];

/** Kolor (0-255), wysokość (0-1) i szorstkość (0-1) jednego piksela. */
export interface Texel {
  r: number;
  g: number;
  b: number;
  height: number;
  roughness: number;
}

export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (edge0: number, edge1: number, x: number): number => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

function hexToRgb(hex: string): Rgb {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Szum wartości powtarzalny co `px` na `py` oczek, dzięki czemu kafle łączą się bez szwu. */
export function noise(u: number, v: number, px: number, py: number, seed: number): number {
  const x = u * px;
  const y = v * py;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const wrap = (n: number, period: number): number => ((n % period) + period) % period;
  const ax = wrap(x0, px);
  const bx = wrap(x0 + 1, px);
  const ay = wrap(y0, py);
  const by = wrap(y0 + 1, py);
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  return mix(
    mix(hash(ax, ay, seed), hash(bx, ay, seed), sx),
    mix(hash(ax, by, seed), hash(bx, by, seed), sx),
    sy,
  );
}

export function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Przeglądarka nie udostępnia canvas 2D.');
  return [canvas, ctx];
}

export interface RibProfile {
  height: number;
  /** Mnożnik jasności, który utrwala cień i światło na załamaniach blachy. */
  shade: number;
}

/**
 * Przekrój blachy trapezowej: szeroki panel, wąski rowek i dwa skosy. `t` od 0 do 1.
 * `soft` poszerza załamania przy gęstych przetłoczeniach, żeby nie zginęły między pikselami.
 */
export function ribProfile(t: number, soft = 1): RibProfile {
  const height = smooth(0.0, 0.07 * soft, t) * (1 - smooth(0.87 - 0.07 * soft, 0.87, t));
  let shade = 0.84 + 0.16 * height;
  shade += 0.12 * Math.exp(-(((t - 0.075 * soft) / (0.022 * soft)) ** 2));
  shade -= 0.3 * Math.exp(-(((t - 0.865) / (0.028 * soft)) ** 2));
  return { height, shade };
}

interface WoodTone {
  dark: Rgb;
  mid: Rgb;
  light: Rgb;
}

const WOOD_TONES: Record<WoodFinish, WoodTone> = {
  goldenOak: { dark: [66, 40, 22], mid: [112, 72, 41], light: [143, 97, 58] },
  walnut: { dark: [32, 20, 14], mid: [60, 39, 28], light: [84, 57, 41] },
  winchester: { dark: [98, 62, 34], mid: [156, 110, 68], light: [190, 146, 98] },
  bogOak: { dark: [22, 17, 13], mid: [45, 35, 28], light: [72, 58, 47] },
};

interface Knot {
  u: number;
  v: number;
  size: number;
}

const KNOTS: readonly Knot[] = [
  { u: 0.18, v: 0.42, size: 1 },
  { u: 0.63, v: 0.1, size: 0.75 },
  { u: 0.82, v: 0.7, size: 1.1 },
  { u: 0.4, v: 0.88, size: 0.65 },
];

/** Słoje biegną wzdłuż u. Kafel ma 2 x 1 m, a każde przetłoczenie to deska o innym tonie. */
function woodColor(u: number, v: number, tone: WoodTone, boards: number, out: Texel): void {
  const board = Math.floor(v * boards);
  const seed = 11 + board * 7;
  let warp = (noise(u, v, 5, 10, seed) - 0.5) * 0.034 + (noise(u, v, 14, 20, seed + 1) - 0.5) * 0.008;
  let knotDark = 0;
  for (const knot of KNOTS) {
    if (Math.floor(knot.v * boards) !== board) continue;
    let du = Math.abs(u - knot.u);
    du = Math.min(du, 1 - du) * 2;
    const dv = v - knot.v;
    const d2 = (du / (0.075 * knot.size)) ** 2 + (dv / (0.022 * knot.size)) ** 2;
    warp += Math.sign(dv) * 0.014 * knot.size * Math.exp(-d2 * 0.45);
    knotDark = Math.max(knotDark, Math.exp(-d2 * 2.6));
  }
  const vv = v + warp;
  const rings = 0.5 + 0.5 * Math.sin((vv * 46 + noise(u, vv, 3, 24, seed + 2) * 2.2) * Math.PI * 2);
  const streak = noise(u, vv, 9, 150, seed + 3);
  const fiber = noise(u, vv, 40, 256, seed + 4);
  const cloud = noise(u, v, 4, 5, seed + 5);
  const boardTone = (hash(board, 3, 91) - 0.5) * 0.2;

  const t = clamp01(0.2 + rings * 0.26 + streak * 0.3 + fiber * 0.14 + cloud * 0.18 + boardTone - knotDark * 0.8);
  const { dark, mid, light } = tone;
  const lower = t < 0.5;
  const k = lower ? t * 2 : (t - 0.5) * 2;
  const from = lower ? dark : mid;
  const to = lower ? mid : light;
  out.r = mix(from[0], to[0], k);
  out.g = mix(from[1], to[1], k);
  out.b = mix(from[2], to[2], k);
  out.roughness = 0.72 - t * 0.1;
}

/**
 * Ocynk ogniowy: płaskie kryształy cynku o wielkości ok. 3 cm, każdy o innym tonie.
 * `cellsX` i `cellsY` to liczba kryształów na kafel, więc wzór łączy się bez szwu.
 */
function zincColor(u: number, v: number, cellsX: number, cellsY: number, out: Texel): void {
  const x = u * cellsX;
  const y = v * cellsY;
  const cellX = Math.floor(x);
  const cellY = Math.floor(y);
  let nearest = Infinity;
  let tone = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const ix = (cellX + dx + cellsX) % cellsX;
      const iy = (cellY + dy + cellsY) % cellsY;
      const px = cellX + dx + hash(ix, iy, 61) - x;
      const py = cellY + dy + hash(ix, iy, 62) - y;
      const distance = px * px + py * py;
      if (distance >= nearest) continue;
      nearest = distance;
      tone = hash(ix, iy, 63);
    }
  }
  const [r, g, b] = hexToRgb(FINISH_CATALOG.zinc.hex);
  const shade = 0.9 + tone * 0.2;
  out.r = Math.min(255, r * shade);
  out.g = Math.min(255, g * shade);
  out.b = Math.min(255, b * shade);
  out.roughness = 0.42 + tone * 0.18;
}

const isWoodFinish = (finish: CladdingFinish): finish is WoodFinish => FINISH_CATALOG[finish].isWood;

interface FinishDetail {
  /** Liczba ziaren lakieru na szerokość kafla, żeby ziarno miało stały rozmiar w metrach. */
  grainX?: number;
  boards?: number;
}

export function paintFinish(
  finish: CladdingFinish,
  u: number,
  v: number,
  out: Texel,
  { grainX = 128, boards = 5 }: FinishDetail = {},
): void {
  if (isWoodFinish(finish)) {
    woodColor(u, v, WOOD_TONES[finish], boards, out);
    return;
  }
  if (FINISH_CATALOG[finish].isZinc) {
    zincColor(u, v, grainX / 4, 32, out);
    return;
  }
  const [r, g, b] = hexToRgb(FINISH_CATALOG[finish].hex);
  const grain = 1 + (noise(u, v, grainX, 128, 5) - 0.5) * 0.035;
  out.r = r * grain;
  out.g = g * grain;
  out.b = b * grain;
  out.roughness = 0.6;
}

const SWATCH = { width: 96, height: 48, ribs: 3, ribsPerTile: 5 } as const;
const swatchCache = new Map<CladdingFinish, string>();
/** Jeden canvas dla wszystkich kafelków, bo przydział bufora kosztuje więcej niż samo rysowanie. */
let swatchContext: CanvasRenderingContext2D | null = null;

function createSwatchContext(): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = SWATCH.width;
  canvas.height = SWATCH.height;
  // Canvas w pamięci procesora: `toDataURL` nie czeka na odczyt z karty graficznej.
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Przeglądarka nie udostępnia canvas 2D.');
  return ctx;
}

/**
 * Mały podgląd wykończenia do kafelka w panelu. Rysuje tylko wycinek blachy w docelowym
 * rozmiarze, bez budowania pełnych tekstur.
 */
export function getSwatchUrl(finish: CladdingFinish): string {
  const existing = swatchCache.get(finish);
  if (existing) return existing;
  const { width, height, ribs, ribsPerTile } = SWATCH;
  swatchContext ??= createSwatchContext();
  const ctx = swatchContext;
  const image = ctx.createImageData(width, height);
  const { isWood, isZinc } = FINISH_CATALOG[finish];
  const texel: Texel = { r: 0, g: 0, b: 0, height: 0, roughness: 0 };
  // Kafel drewna ma 2 x 1 m, więc przy proporcji 2:1 oba kierunki obejmują ten sam ułamek kafla.
  const span = ribs / ribsPerTile;
  // Słoje są wydłużone w poziomie, więc wystarczy jeden odcinek na 4 px. Ocynk ma cętki, a kolor RAL jest jednolity.
  const segment = isWood ? 4 : isZinc ? 2 : width;
  for (let y = 0; y < height; y++) {
    const v = ((y + 0.5) / height) * span;
    const { shade } = ribProfile((v * ribsPerTile) % 1);
    for (let x = 0; x < width; x += segment) {
      paintFinish(finish, ((x + segment / 2) / width) * span, v, texel);
      for (let i = (y * width + x) * 4, end = i + segment * 4; i < end; i += 4) {
        image.data[i] = texel.r * shade;
        image.data[i + 1] = texel.g * shade;
        image.data[i + 2] = texel.b * shade;
        image.data[i + 3] = 255;
      }
    }
  }
  ctx.putImageData(image, 0, 0);
  const url = ctx.canvas.toDataURL('image/png');
  swatchCache.set(finish, url);
  return url;
}
