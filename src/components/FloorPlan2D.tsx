import type { CSSProperties, ReactNode } from 'react';
import { listPlanItems } from '../engine/describe';
import { formatMeters } from '../engine/format';
import { getFootprint, isGableRoof, wallLength, wallPoint } from '../engine/geometry';
import type { AllWallSide, CarportWallFill, GarageConfig, GateItem, OpeningItem } from '../engine/types';

/**
 * Rzut z góry. Jedna jednostka rysunku to 1 cm, front leży u dołu.
 * Otwory rysujemy w układzie ściany: x w prawo patrząc z zewnątrz, y na zewnątrz.
 */

const CM = 100;
/** Grubość ściany na rysunku. Prawdziwa blacha byłaby niewidoczna. */
const WALL = 12;
const INK = '#111820';
const MUTED = '#4A5663';
const LIGHT = '#B5C0CB';

/** Kierunek "w prawo" i kierunek na zewnątrz dla każdej ściany. */
const AXES: Record<AllWallSide, readonly [number, number, number, number]> = {
  front: [1, 0, 0, 1],
  back: [-1, 0, 0, -1],
  right: [0, -1, 1, 0],
  left: [0, 1, -1, 0],
};

interface DoorSwingProps {
  width: number;
  hinge: 'left' | 'right';
}

/** Skrzydło otwarte na zewnątrz i łuk, po którym się porusza. */
function DoorSwing({ width, hinge }: DoorSwingProps) {
  const pivot = hinge === 'left' ? 0 : width;
  const free = width - pivot;
  return (
    <>
      <path d={`M${pivot} 0V${width}`} stroke={INK} strokeWidth="4" />
      <path d={`M${pivot} ${width}A${width} ${width} 0 0 ${hinge === 'left' ? 0 : 1} ${free} 0`} stroke={MUTED} strokeWidth="1.5" />
    </>
  );
}

function GateSymbol({ gate }: { gate: GateItem }) {
  const w = gate.width * CM;
  const h = gate.height * CM;
  const dashed = { stroke: MUTED, strokeWidth: 1.5, strokeDasharray: '10 7' };
  const wicket = gate.hasWicket && (
    <path
      d={gate.type === 'doubleLeaf' ? `M${w * 0.75 - 38} ${-WALL / 2}h76` : `M${w / 2 - 42} ${-WALL / 2}h84`}
      stroke="#1D4ED8"
      strokeWidth="8"
    />
  );
  return (
    <>
      <path d={`M0 ${-WALL / 2}H${w}`} stroke={INK} strokeWidth="4" />
      {/* Segmentowa chowa się pod sufit, a uchylna wychodzi dołem przed lico. */}
      {gate.type === 'sectional' && <rect x="0" y={-WALL - h} width={w} height={h} {...dashed} />}
      {gate.type === 'upAndOver' && <rect x="0" y={-h * 0.75} width={w} height={h} {...dashed} />}
      {gate.type === 'doubleLeaf' && (
        <>
          <DoorSwing width={w / 2} hinge="left" />
          <g transform={`translate(${w / 2} 0)`}>
            <DoorSwing width={w / 2} hinge="right" />
          </g>
        </>
      )}
      {wicket}
    </>
  );
}

function OpeningSymbol({ opening }: { opening: OpeningItem }) {
  const w = opening.width * CM;
  if (opening.kind === 'door') return <DoorSwing width={w} hinge={opening.hinge ?? 'left'} />;
  return (
    <>
      <path d={`M0 0H${w}M0 ${-WALL}H${w}`} stroke={INK} strokeWidth="2" />
      <path d={`M0 ${-WALL / 2}H${w}`} stroke={MUTED} strokeWidth="2.5" />
    </>
  );
}

/** Jak daleko od ściany sięga najszersze otwarte skrzydło. */
function swingReach(config: GarageConfig, wall: AllWallSide): number {
  const gates = wall === 'front' ? config.gates : [];
  const reaches = [
    ...gates.map((gate) => {
      if (gate.type === 'doubleLeaf') return gate.width / 2;
      return gate.type === 'upAndOver' ? gate.height * 0.25 : 0;
    }),
    ...config.openings.filter((o) => o.wall === wall && o.kind === 'door').map((o) => o.width),
  ];
  return Math.max(0, ...reaches) * CM;
}

const FILL_STROKES: Record<CarportWallFill, { stroke: string; strokeWidth: number; strokeDasharray?: string }> = {
  open: { stroke: LIGHT, strokeWidth: 2 },
  slats: { stroke: INK, strokeWidth: 6, strokeDasharray: '16 10' },
  solid: { stroke: INK, strokeWidth: WALL },
};

function CarportPlan({ config }: { config: GarageConfig }) {
  if (config.carportSide === 'none') return null;
  const side = config.carportSide === 'left' ? -1 : 1;
  const wall = (side * config.width * CM) / 2;
  const outer = wall + side * config.carportWidth * CM;
  const half = (config.length * CM) / 2;
  const inset = WALL / 2;
  const post = 14;
  const postX = outer - side * (WALL + post / 2 + 1);
  return (
    <>
      <rect x={Math.min(wall, outer)} y={-half} width={config.carportWidth * CM} height={2 * half} fill="#EEF2F7" />
      <path d={`M${wall} ${half - inset}H${outer}`} {...FILL_STROKES[config.carportFrontWall]} />
      <path d={`M${wall} ${inset - half}H${outer}`} {...FILL_STROKES[config.carportBackWall]} />
      <path d={`M${outer - side * inset} ${-half}V${half}`} {...FILL_STROKES[config.carportSideWall]} />
      {[-half + WALL + post, 0, half - WALL - post].map((z) => (
        <rect key={z} x={postX - post / 2} y={z - post / 2} width={post} height={post} fill={INK} />
      ))}
    </>
  );
}

interface ArrowProps {
  from: readonly [number, number];
  to: readonly [number, number];
  unit: number;
}

function Arrow({ from, to, unit }: ArrowProps) {
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const wing = (turn: number): string =>
    `${to[0] - Math.cos(angle + turn) * unit * 0.9} ${to[1] - Math.sin(angle + turn) * unit * 0.9}`;
  return (
    <path
      d={`M${from[0]} ${from[1]}L${to[0]} ${to[1]}M${wing(0.45)}L${to[0]} ${to[1]}L${wing(-0.45)}`}
      stroke={MUTED}
      strokeWidth="2.5"
    />
  );
}

interface RoofMarksProps {
  config: GarageConfig;
  unit: number;
  text: (content: string, x: number, y: number, options?: TextOptions) => ReactNode;
}

/** Strzałki spadku, a przy dachu dwuspadowym także linia kalenicy. */
function RoofMarks({ config, unit, text }: RoofMarksProps) {
  const { xMin, xMax } = getFootprint(config);
  const halfL = (config.length * CM) / 2;
  const z = -halfL * 0.45;
  const run = Math.min(config.width, config.length) * CM * 0.13;
  const ridge = { stroke: MUTED, strokeWidth: 2, strokeDasharray: '26 8 5 8' };
  const near = unit * 1.1;
  switch (config.roofType) {
    case 'gable':
      return (
        <>
          <path d={`M0 ${-halfL}V${halfL}`} {...ridge} />
          <Arrow from={[-near, z]} to={[-near - run, z]} unit={unit} />
          <Arrow from={[near, z]} to={[near + run, z]} unit={unit} />
          {text('kalenica', near * 0.6, z - unit * 1.1, { anchor: 'start' })}
        </>
      );
    case 'gableFrontBack':
      return (
        <>
          <path d={`M${xMin * CM} 0H${xMax * CM}`} {...ridge} />
          <Arrow from={[0, -near]} to={[0, -near - run]} unit={unit} />
          <Arrow from={[0, near]} to={[0, near + run]} unit={unit} />
          {text('kalenica', near, -unit * 0.8, { anchor: 'start' })}
        </>
      );
    default: {
      const [dx, dz] = { hidden: [0, -1], rear: [0, -1], front: [0, 1], right: [1, 0], left: [-1, 0] }[config.roofType] as [
        number,
        number,
      ];
      const isVertical = dx === 0;
      return (
        <>
          <Arrow from={[-dx * run, z - dz * run]} to={[dx * run, z + dz * run]} unit={unit} />
          {text('spad', isVertical ? near : 0, isVertical ? z : z - unit, { anchor: isVertical ? 'start' : 'middle' })}
        </>
      );
    }
  }
}

interface TextOptions {
  anchor?: 'start' | 'middle' | 'end';
  isStrong?: boolean;
  rotate?: number;
}

interface PlanDrawingProps {
  config: GarageConfig;
}

/** Sam rysunek SVG, bez tabeli. */
export function PlanDrawing({ config }: PlanDrawingProps) {
  const footprint = getFootprint(config);
  const [xMin, xMax, zMin, zMax] = [footprint.xMin, footprint.xMax, footprint.zMin, footprint.zMax].map(
    (value) => value * CM,
  ) as [number, number, number, number];
  const halfW = (config.width * CM) / 2;
  const halfL = zMax;
  const hasCarport = config.carportSide !== 'none';

  // Jednostka pisma: tekst ma podobny rozmiar na ekranie dla garażu 3 x 3 m i 12 x 10 m.
  const unit = Math.max((xMax - xMin + 300) / 46, (zMax - zMin + 300) / 30);
  // Drzwi pod wiatą otwierają się wewnątrz jej obrysu, więc odsuwają wymiar tylko po drugiej stronie.
  const leftReach = config.carportSide === 'left' ? 0 : swingReach(config, 'left');
  const rightReach = config.carportSide === 'right' ? 0 : swingReach(config, 'right');
  const dimX = xMin - leftReach - unit * 2;
  const dimZ = zMax + swingReach(config, 'front') + unit * 2;
  const totalZ = dimZ + unit * 2.6;
  const view = {
    x: dimX - unit * 2.4,
    y: zMin - swingReach(config, 'back') - unit * 2.6,
    right: xMax + rightReach + unit * 1.5,
    bottom: (hasCarport ? totalZ : dimZ) + unit * 2.6,
  };

  const text = (content: string, x: number, y: number, options: TextOptions = {}): ReactNode => {
    const { anchor = 'middle', isStrong = false, rotate } = options;
    return (
      <text
        x={x}
        y={y}
        textAnchor={anchor}
        dominantBaseline="central"
        fontWeight={isStrong ? 600 : 400}
        fill={isStrong ? INK : MUTED}
        transform={rotate === undefined ? undefined : `rotate(${rotate} ${x} ${y})`}
      >
        {content}
      </text>
    );
  };

  /** Linia wymiarowa z ukośnymi znacznikami i liniami pomocniczymi. */
  const dimension = (from: number, to: number, at: number, edge: number, isVertical: boolean, label: string): ReactNode => {
    const tick = unit * 0.4;
    const line = (a: number, b: number, c: number, d: number): string =>
      isVertical ? `M${b} ${a}L${d} ${c}` : `M${a} ${b}L${c} ${d}`;
    const away = Math.sign(at - edge);
    return (
      <>
        <path
          d={[
            line(from, at, to, at),
            ...[from, to].flatMap((p) => [
              line(p, edge + away * unit * 0.4, p, at + away * tick),
              line(p - tick, at + tick, p + tick, at - tick),
            ]),
          ].join('')}
          stroke={INK}
          strokeWidth="1.5"
        />
        {isVertical
          ? text(label, at - unit * 0.9, (from + to) / 2, { isStrong: true, rotate: -90 })
          : text(label, (from + to) / 2, at + unit, { isStrong: true })}
      </>
    );
  };

  const items = listPlanItems(config);
  const sources = [...config.gates, ...config.openings];
  const label = (meters: number): string => formatMeters(meters, 2);

  return (
    <svg
      className="plan-drawing"
      viewBox={`${view.x} ${view.y} ${view.right - view.x} ${view.bottom - view.y}`}
      role="img"
      aria-label={`Rzut z góry: garaż ${label(config.width)} na ${label(config.length)}`}
      fill="none"
      style={{ '--plan-font': `${unit}px` } as CSSProperties}
    >
      <CarportPlan config={config} />
      <rect
        x={-halfW + WALL / 2}
        y={-halfL + WALL / 2}
        width={2 * halfW - WALL}
        height={2 * halfL - WALL}
        fill="#FFFFFF"
        stroke={INK}
        strokeWidth={WALL}
      />
      <RoofMarks config={config} unit={unit} text={text} />

      {items.map((item, index) => {
        const source = sources[index]!;
        const left = source.offsetM - wallLength(config, item.wall) / 2;
        const [x, z] = wallPoint(config, item.wall, left);
        const width = source.width * CM;
        const [labelX, labelZ] = wallPoint(config, item.wall, left + source.width / 2, (WALL + unit * 1.1) / CM);
        return (
          <g key={`${item.symbol}-${item.id}`}>
            <g transform={`matrix(${AXES[item.wall].join(' ')} ${x * CM} ${z * CM})`}>
              <rect x="0" y={-WALL - 1} width={width} height={WALL + 2} fill="#FFFFFF" />
              <path d={`M0 0V${-WALL}M${width} 0V${-WALL}`} stroke={INK} strokeWidth="3" />
              {'type' in source ? <GateSymbol gate={source} /> : <OpeningSymbol opening={source} />}
            </g>
            {text(item.symbol, labelX * CM, labelZ * CM, { isStrong: true })}
          </g>
        );
      })}

      {dimension(-halfW, halfW, dimZ, zMax, false, label(config.width))}
      {config.carportSide === 'left' && dimension(xMin, -halfW, dimZ, zMax, false, label(config.carportWidth))}
      {config.carportSide === 'right' && dimension(halfW, xMax, dimZ, zMax, false, label(config.carportWidth))}
      {hasCarport && dimension(xMin, xMax, totalZ, zMax, false, label(config.width + config.carportWidth))}
      {dimension(zMin, zMax, dimX, xMin, true, label(config.length))}
      {hasCarport &&
        text('wiata', ((config.carportSide === 'left' ? xMin : xMax) + (config.carportSide === 'left' ? -halfW : halfW)) / 2, halfL * 0.6)}
      {text('TYŁ', 0, view.y + unit)}
      {text('FRONT', -halfW + unit * 0.2, view.bottom - unit, { anchor: 'start' })}
    </svg>
  );
}

interface FloorPlan2DProps {
  config: GarageConfig;
  /** Dodaje kolumnę z typem, kolorem i wyposażeniem. Na wydruku zastępuje osobną listę otworów. */
  hasDetails?: boolean;
}

/** Rzut techniczny z tabelą położenia każdej bramy, drzwi i okna. */
export function FloorPlan2D({ config, hasDetails = false }: FloorPlan2DProps) {
  const items = listPlanItems(config);
  return (
    <div className="floor-plan" style={{ '--plan-rows': items.length } as CSSProperties}>
      <PlanDrawing config={config} />
      <div className="plan-table-wrap">
        <table className="plan-table mono">
          <caption className="sr-only">Położenie bram, drzwi i okien</caption>
          <thead>
            <tr>
              <th scope="col">Element</th>
              <th scope="col">Ściana</th>
              <th scope="col">Wymiary</th>
              <th scope="col">Od lewego narożnika</th>
              {hasDetails && <th scope="col">Wykonanie</th>}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={`${item.symbol}-${item.id}`}>
                <th scope="row">
                  <b>{item.symbol}</b> {item.name}
                </th>
                <td>{item.wallLabel}</td>
                <td>{item.size} cm</td>
                <td>{item.offsetCm} cm</td>
                {hasDetails && <td className="plan-details">{item.details}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="plan-note">
        Odległość mierzymy od lewego narożnika ściany do lewej krawędzi otworu, patrząc z zewnątrz.
        {isGableRoof(config.roofType) && ` Wysokość szczytu ponad okap: ${formatMeters(config.gableRise, 2)}.`}
      </p>
    </div>
  );
}
