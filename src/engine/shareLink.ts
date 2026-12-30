import { validateAndNormalizeConfig } from './rules';
import {
  CARPORT_FILL_LABELS,
  DEFAULT_CONFIG,
  FINISH_CATALOG,
  FRAME_COLOR_LABELS,
  GATE_LABELS,
  RIB_WIDTH_LABELS,
  ROOF_COVER_LABELS,
  ROOF_LABELS,
  VOIVODESHIPS,
  WALL_LABELS,
  WINDOW_VARIANTS,
} from './types';
import type { CarportWidth, GarageConfig, GateItem, OpeningItem } from './types';

/** Link do projektu: cała konfiguracja siedzi w adresie, więc nie potrzebuje bazy ani serwera. */
export const SHARE_PARAM = 'cfg';
const VERSION = 1;
const MAX_TOKEN_LENGTH = 6000;
/**
 * Z adresu strony zostaje tylko to, bez czego WordPress bez "ładnych linków" otworzyłby stronę główną.
 * Lista dozwolonych, a nie zakazanych: nowe parametry reklam odpadają same.
 */
const PAGE_PARAMS: ReadonlySet<string> = new Set(['page_id', 'p']);

function toBase64Url(value: string): string {
  const binary = Array.from(new TextEncoder().encode(value), (byte) => String.fromCharCode(byte)).join('');
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(token: string): string {
  const binary = atob(token.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
}

const flag = (value: boolean): 0 | 1 => (value ? 1 : 0);

/** Zapis pozycyjny skraca link. Zmiana kolejności pól wymaga podniesienia `VERSION`. */
function pack(c: GarageConfig): unknown[] {
  return [
    VERSION,
    [c.width, c.length, c.wallHeight, c.gableRise],
    [c.roofType, c.roofCover, c.ribDirection, c.ribWidth],
    [c.wallFinish, c.roofFinish, c.trimFinish],
    c.gates.map((g) => [
      g.id,
      g.type,
      g.width,
      g.height,
      g.offsetM,
      g.finish,
      flag(g.hasAutomation),
      flag(g.hasWicket),
      flag(g.hasGlazing),
    ]),
    c.openings.map((o) =>
      o.kind === 'door'
        ? [o.id, 'door', o.wall, o.offsetM, o.width, o.height, o.hinge ?? 'left', o.finish ?? c.wallFinish]
        : [o.id, 'window', o.wall, o.offsetM, o.windowVariant ?? 'tilt80x60', o.frameColor ?? 'anthracite'],
    ),
    [c.carportSide, c.carportWidth, c.carportFrontWall, c.carportSideWall, c.carportBackWall],
    [flag(c.hasAnchoring), flag(c.hasGutters), flag(c.hasAntiCondensation), flag(c.hasPvReinforcement)],
    [c.structureType, c.voivodeship, c.groundStyle],
  ];
}

const list = (value: unknown): readonly unknown[] => (Array.isArray(value) ? value : []);
const num = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const keysOf = <T extends string>(record: Record<T, unknown>): readonly T[] => Object.keys(record) as T[];
/** Przepuszcza tylko wartości z listy, więc link nie wprowadzi nieznanego koloru ani typu. */
const oneOf = <T>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.find((option) => option === value) ?? fallback;
const itemId = (value: unknown): string => (typeof value === 'string' && /^[a-z0-9]{1,8}$/i.test(value) ? value : '');

const FINISHES = keysOf(FINISH_CATALOG);
const WALLS = keysOf(WALL_LABELS);
const FILLS = keysOf(CARPORT_FILL_LABELS);

function unpackGate(raw: unknown): GateItem {
  const [id, type, width, height, offset, finish, automation, wicket, glazing] = list(raw);
  return {
    id: itemId(id),
    type: oneOf(type, keysOf(GATE_LABELS), 'upAndOver'),
    width: num(width, 2.5),
    height: num(height, 2),
    offsetM: num(offset, 0),
    finish: oneOf(finish, FINISHES, 'ral7016'),
    hasAutomation: automation === 1,
    hasWicket: wicket === 1,
    hasGlazing: glazing === 1,
  };
}

function unpackOpening(raw: unknown): OpeningItem[] {
  const [id, kind, wall, offset, ...rest] = list(raw);
  const base = { id: itemId(id), wall: oneOf(wall, WALLS, 'right'), offsetM: num(offset, 0) };
  if (kind === 'door') {
    const [width, height, hinge, finish] = rest;
    return [
      {
        ...base,
        kind,
        width: num(width, 0.9),
        height: num(height, 2),
        bottom: 0,
        hinge: hinge === 'right' ? 'right' : 'left',
        finish: oneOf(finish, FINISHES, 'ral7016'),
      },
    ];
  }
  if (kind !== 'window') return [];
  const windowVariant = oneOf(rest[0], keysOf(WINDOW_VARIANTS), 'tilt80x60');
  const { width, height, bottom } = WINDOW_VARIANTS[windowVariant];
  const frameColor = oneOf(rest[1], keysOf(FRAME_COLOR_LABELS), 'anthracite');
  return [{ ...base, kind, width, height, bottom, windowVariant, frameColor }];
}

function unpack(raw: unknown): GarageConfig | null {
  const [version, size, shape, finishes, gates, openings, carport, extras, other] = list(raw);
  if (version !== VERSION || !Array.isArray(size) || !Array.isArray(gates)) return null;
  const d = DEFAULT_CONFIG;
  const [width, length, wallHeight, gableRise] = list(size);
  const [roofType, roofCover, ribDirection, ribWidth] = list(shape);
  const [wallFinish, roofFinish, trimFinish] = list(finishes);
  const [carportSide, carportWidth, frontWall, sideWall, backWall] = list(carport);
  const [anchoring, gutters, antiCondensation, pv] = list(extras);
  const [structureType, voivodeship, groundStyle] = list(other);
  return {
    width: num(width, d.width),
    length: num(length, d.length),
    wallHeight: num(wallHeight, d.wallHeight),
    gableRise: num(gableRise, d.gableRise),
    roofType: oneOf(roofType, keysOf(ROOF_LABELS), d.roofType),
    roofCover: oneOf(roofCover, keysOf(ROOF_COVER_LABELS), d.roofCover),
    ribDirection: oneOf(ribDirection, ['horizontal', 'vertical'], d.ribDirection),
    ribWidth: oneOf(ribWidth, keysOf(RIB_WIDTH_LABELS), d.ribWidth),
    wallFinish: oneOf(wallFinish, FINISHES, d.wallFinish),
    roofFinish: oneOf(roofFinish, FINISHES, d.roofFinish),
    trimFinish: oneOf(trimFinish, FINISHES, d.trimFinish),
    gates: gates.map(unpackGate),
    openings: list(openings).flatMap(unpackOpening),
    carportSide: oneOf(carportSide, ['none', 'left', 'right'], 'none'),
    carportWidth: oneOf<CarportWidth>(carportWidth, [2, 3, 4], d.carportWidth),
    carportFrontWall: oneOf(frontWall, FILLS, 'open'),
    carportSideWall: oneOf(sideWall, FILLS, 'open'),
    carportBackWall: oneOf(backWall, FILLS, 'open'),
    hasAnchoring: anchoring === 1,
    hasGutters: gutters === 1,
    hasAntiCondensation: antiCondensation === 1,
    hasPvReinforcement: pv === 1,
    structureType: oneOf(structureType, ['standard', 'closedGalvanized'], d.structureType),
    voivodeship: oneOf(
      voivodeship,
      VOIVODESHIPS.map((v) => v.id),
      d.voivodeship,
    ),
    groundStyle: oneOf(groundStyle, ['paving', 'concrete', 'grass'], d.groundStyle),
  };
}

/** Zwraca gotowy fragment adresu, np. `?cfg=WzEsWzYs...`. */
export function encodeConfigToQuery(config: GarageConfig): string {
  return `?${SHARE_PARAM}=${toBase64Url(JSON.stringify(pack(config)))}`;
}

/** Czyta konfigurację z adresu. Uszkodzony link daje null, a niemożliwe wymiary poprawiają reguły. */
export function decodeConfigFromQuery(search: string): GarageConfig | null {
  const token = new URLSearchParams(search).get(SHARE_PARAM);
  if (!token || token.length > MAX_TOKEN_LENGTH) return null;
  try {
    const config = unpack(JSON.parse(fromBase64Url(token)));
    return config && validateAndNormalizeConfig(config).config;
  } catch {
    return null;
  }
}

/** Czysty adres bieżącej strony z samą konfiguracją, bez parametrów reklam i kotwicy. */
export function buildShareUrl(config: GarageConfig, href: string): string {
  const url = new URL(href);
  for (const key of [...url.searchParams.keys()]) if (!PAGE_PARAMS.has(key)) url.searchParams.delete(key);
  url.searchParams.set(SHARE_PARAM, new URLSearchParams(encodeConfigToQuery(config)).get(SHARE_PARAM) ?? '');
  url.hash = '';
  return url.toString();
}
