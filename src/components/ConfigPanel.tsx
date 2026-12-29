import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { formatCompact, formatMeters, formatPln, formatRange } from '../engine/format';
import { MIN_GATE_HEIGHT, MIN_GATE_WIDTH, MIN_TWO_GATES_WIDTH, maxGateHeight, maxGateWidth } from '../engine/geometry';
import { getSwatchUrl } from '../engine/textures';
import {
  FINISH_CATALOG,
  FINISH_ORDER,
  GATE_LABELS,
  ROOF_LABELS,
  VOIVODESHIPS,
  WALL_HEIGHTS,
  WALL_LABELS,
} from '../engine/types';
import type {
  CladdingFinish,
  GarageConfig,
  PriceBreakdown,
  ValidationIssue,
  VoivodeshipId,
  WallSide,
} from '../engine/types';
import {
  ChevronIcon,
  GateDoubleIcon,
  GateSectionalIcon,
  GateUpIcon,
  InfoIcon,
  RoofGableIcon,
  RoofHiddenIcon,
  RoofRearIcon,
  RoofRightIcon,
} from './Icons';
import { Choice, Slider, Toggle } from './ui';

type SectionId = 'size' | 'colors' | 'gates' | 'extras';
type FinishTarget = 'wallFinish' | 'roofFinish' | 'gateFinish' | 'trimFinish';

interface ConfigPanelProps {
  config: GarageConfig;
  issues: readonly ValidationIssue[];
  price: PriceBreakdown;
  onChange: (patch: Partial<GarageConfig>) => void;
  onShowYard: () => void;
  onRequestQuote: () => void;
}

const SECTIONS: readonly { id: SectionId; label: string }[] = [
  { id: 'size', label: 'Wymiary i\u00a0dach' },
  { id: 'colors', label: 'Kolory i\u00a0blacha' },
  { id: 'gates', label: 'Bramy i\u00a0otwory' },
  { id: 'extras', label: 'Wiata i\u00a0dodatki' },
];

const FINISH_TARGETS = [
  { value: 'wallFinish', label: 'Ściany' },
  { value: 'roofFinish', label: 'Dach' },
  { value: 'gateFinish', label: 'Brama' },
  { value: 'trimFinish', label: 'Obróbki' },
] as const satisfies readonly { value: FinishTarget; label: string }[];

const ROOF_OPTIONS = [
  { value: 'hidden', label: ROOF_LABELS.hidden, icon: <RoofHiddenIcon /> },
  { value: 'gable', label: ROOF_LABELS.gable, icon: <RoofGableIcon /> },
  { value: 'rear', label: ROOF_LABELS.rear, icon: <RoofRearIcon /> },
  { value: 'right', label: ROOF_LABELS.right, icon: <RoofRightIcon /> },
] as const;

const GATE_OPTIONS = [
  { value: 'sectional', label: GATE_LABELS.sectional, icon: <GateSectionalIcon /> },
  { value: 'upAndOver', label: GATE_LABELS.upAndOver, icon: <GateUpIcon /> },
  { value: 'doubleLeaf', label: GATE_LABELS.doubleLeaf, icon: <GateDoubleIcon /> },
] as const;

const WALLS: readonly WallSide[] = ['left', 'right', 'back'];

interface WallChoiceProps {
  legend: string;
  value: WallSide;
  carportSide: GarageConfig['carportSide'];
  onChange: (wall: WallSide) => void;
}

function WallChoice({ legend, value, carportSide, onChange }: WallChoiceProps) {
  const options = WALLS.map((wall) => ({ value: wall, label: WALL_LABELS[wall], disabled: wall === carportSide }));
  return <Choice legend={legend} value={value} options={options} onChange={onChange} />;
}

interface FinishPickerProps {
  legend: string;
  value: CladdingFinish;
  onChange: (finish: CladdingFinish) => void;
}

function FinishPicker({ legend, value, onChange }: FinishPickerProps) {
  return (
    <fieldset className="field">
      <legend className="sr-only">{legend}</legend>
      <div className="finishes">
        {FINISH_ORDER.map((finish) => {
          const info = FINISH_CATALOG[finish];
          return (
            <label key={finish} className="finish">
              <input type="radio" name="finish" checked={finish === value} onChange={() => onChange(finish)} />
              <span className="finish-face">
                <span className="finish-swatch" style={{ backgroundImage: `url(${getSwatchUrl(finish)})` }} />
                <b>{info.name}</b>
                <small>{info.code}</small>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function ConfigPanel({ config, issues, price, onChange, onShowYard, onRequestQuote }: ConfigPanelProps) {
  const [section, setSection] = useState<SectionId>('size');
  const [finishTarget, setFinishTarget] = useState<FinishTarget>('wallFinish');
  const [isBreakdownOpen, setIsBreakdownOpen] = useState(false);

  // Kafelki kolorów powstają w tle po starcie, więc pierwsze otwarcie zakładki nie czeka na canvas.
  useEffect(() => {
    const timer = window.setTimeout(() => FINISH_ORDER.forEach(getSwatchUrl), 500);
    return () => window.clearTimeout(timer);
  }, []);

  const corrections = issues.filter((issue) => issue.severity === 'warning');
  const roofInfo = issues.find((issue) => issue.code === 'hidden-roof-info');
  const hasCarport = config.carportSide !== 'none';

  const sections: Record<SectionId, ReactNode> = {
    size: (
      <>
        <Slider
          label="Szerokość"
          value={config.width}
          min={3}
          max={9}
          step={0.5}
          format={formatMeters}
          onChange={(width) => onChange({ width })}
        />
        <Slider
          label="Długość"
          value={config.length}
          min={4}
          max={8}
          step={0.5}
          format={formatMeters}
          onChange={(length) => onChange({ length })}
        />
        <Choice
          legend="Wysokość ściany"
          value={config.wallHeight}
          options={WALL_HEIGHTS.map((height) => ({ value: height, label: formatMeters(height, 2) }))}
          onChange={(wallHeight) => onChange({ wallHeight })}
        />
        <Choice
          legend="Typ dachu"
          variant="tile"
          columns={2}
          value={config.roofType}
          options={ROOF_OPTIONS}
          onChange={(roofType) => onChange({ roofType })}
        />
        <Choice
          legend="Pokrycie dachu"
          value={config.roofCover}
          options={[
            { value: 'trapez', label: 'Blacha trapezowa' },
            { value: 'tile', label: 'Blachodachówka', disabled: config.roofType === 'hidden' },
          ]}
          onChange={(roofCover) => onChange({ roofCover })}
        />
        {roofInfo && <p className="hint">{roofInfo.message}</p>}
      </>
    ),
    colors: (
      <>
        <Choice legend="Element" value={finishTarget} options={FINISH_TARGETS} onChange={setFinishTarget} />
        <FinishPicker
          legend={`Kolor: ${FINISH_TARGETS.find((t) => t.value === finishTarget)?.label ?? ''}`}
          value={config[finishTarget]}
          onChange={(finish) => onChange({ [finishTarget]: finish })}
        />
        <Choice
          legend="Przetłoczenia blachy na ścianach"
          value={config.ribDirection}
          options={[
            { value: 'horizontal', label: 'Poziome' },
            { value: 'vertical', label: 'Pionowe' },
          ]}
          onChange={(ribDirection) => onChange({ ribDirection })}
        />
      </>
    ),
    gates: (
      <>
        <Choice
          legend="Liczba bram"
          value={config.gateCount}
          options={[
            { value: 1, label: 'Jedna' },
            { value: 2, label: 'Dwie' },
          ]}
          onChange={(gateCount) => onChange({ gateCount })}
        />
        {config.width < MIN_TWO_GATES_WIDTH && (
          <p className="hint">Dwie bramy zmieszczą się od szerokości {formatMeters(MIN_TWO_GATES_WIDTH)}.</p>
        )}
        <Choice
          legend="Typ bramy"
          variant="tile"
          value={config.gateType}
          options={GATE_OPTIONS}
          onChange={(gateType) => onChange({ gateType })}
        />
        <Slider
          label="Szerokość bramy"
          value={config.gateWidth}
          min={MIN_GATE_WIDTH}
          max={maxGateWidth(config.width, config.gateCount)}
          step={0.1}
          format={formatMeters}
          onChange={(gateWidth) => onChange({ gateWidth })}
        />
        <Slider
          label="Wysokość bramy"
          value={config.gateHeight}
          min={MIN_GATE_HEIGHT}
          max={maxGateHeight(config.wallHeight)}
          step={0.1}
          format={formatMeters}
          onChange={(gateHeight) => onChange({ gateHeight })}
        />
        <Toggle
          label="Automatyka bramy"
          hint="Napęd i 2 piloty"
          checked={config.hasAutomation}
          onChange={(hasAutomation) => onChange({ hasAutomation })}
        />
        <Toggle
          label="Drzwi boczne"
          hint="0,9 x 2,0 m"
          checked={config.hasSideDoor}
          onChange={(hasSideDoor) => onChange({ hasSideDoor })}
        />
        {config.hasSideDoor && (
          <WallChoice
            legend="Ściana z drzwiami"
            value={config.sideDoorWall}
            carportSide={config.carportSide}
            onChange={(sideDoorWall) => onChange({ sideDoorWall })}
          />
        )}
        <Toggle
          label="Okno uchylne"
          hint="0,9 x 0,6 m, PVC"
          checked={config.hasWindow}
          onChange={(hasWindow) => onChange({ hasWindow })}
        />
        {config.hasWindow && (
          <WallChoice
            legend="Ściana z oknem"
            value={config.windowWall}
            carportSide={config.carportSide}
            onChange={(windowWall) => onChange({ windowWall })}
          />
        )}
      </>
    ),
    extras: (
      <>
        <Choice
          legend="Wiata boczna"
          value={config.carportSide}
          options={[
            { value: 'none', label: 'Bez wiaty' },
            { value: 'left', label: 'Z lewej' },
            { value: 'right', label: 'Z prawej' },
          ]}
          onChange={(carportSide) => onChange({ carportSide })}
        />
        {hasCarport && (
          <>
            <Choice
              legend="Szerokość wiaty"
              value={config.carportWidth}
              options={[
                { value: 2, label: '2 m' },
                { value: 3, label: '3 m' },
              ]}
              onChange={(carportWidth) => onChange({ carportWidth })}
            />
            <Toggle
              label="Ścianka ażurowa z tyłu wiaty"
              checked={config.carportBackWall}
              onChange={(carportBackWall) => onChange({ carportBackWall })}
            />
          </>
        )}
        <Choice
          legend="Konstrukcja"
          value={config.structureType}
          options={[
            { value: 'standard', label: 'Standardowa' },
            { value: 'closedGalvanized', label: 'Profil ocynkowany' },
          ]}
          onChange={(structureType) => onChange({ structureType })}
        />
        <Toggle
          label="Rynny i rury spustowe"
          checked={config.hasGutters}
          onChange={(hasGutters) => onChange({ hasGutters })}
        />
        <Toggle
          label="Filc antykondensacyjny"
          hint="Chroni przed kapaniem z dachu"
          checked={config.hasAntiCondensation}
          onChange={(hasAntiCondensation) => onChange({ hasAntiCondensation })}
        />
        <Toggle
          label="Wzmocnienie pod PV"
          hint="Gęstsze krokwie pod panele"
          checked={config.hasPvReinforcement}
          onChange={(hasPvReinforcement) => onChange({ hasPvReinforcement })}
        />
        <div className="field">
          <label className="field-label" htmlFor="voivodeship">
            Województwo dostawy
          </label>
          <select
            id="voivodeship"
            value={config.voivodeship}
            onChange={(event) => onChange({ voivodeship: event.currentTarget.value as VoivodeshipId })}
          >
            {VOIVODESHIPS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} ({v.transportGross === 0 ? 'transport w cenie' : `transport ${formatPln(v.transportGross)}`})
              </option>
            ))}
          </select>
        </div>
      </>
    ),
  };

  return (
    <aside className="panel" aria-label="Ustawienia garażu">
      <div className="panel-head">
        <h3>
          Garaż {formatCompact(config.width)} x {formatCompact(config.length)} m
        </h3>
        <p>
          {ROOF_LABELS[config.roofType]}, {FINISH_CATALOG[config.wallFinish].name.toLowerCase()}
          {hasCarport && `, wiata ${config.carportWidth} m`}
        </p>
      </div>
      <div className="panel-tabs" role="tablist" aria-label="Grupy ustawień">
        {SECTIONS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={id === section}
            aria-controls="panel-section"
            onClick={() => setSection(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="panel-scroll" id="panel-section" role="tabpanel" aria-labelledby={`tab-${section}`} key={section}>
        <div aria-live="polite">
          {corrections.length > 0 && (
            <ul className="corrections">
              {corrections.map((issue) => (
                <li key={issue.code}>
                  <InfoIcon />
                  <span>{issue.message}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {sections[section]}
      </div>
      <div className="panel-foot">
        {isBreakdownOpen && (
          <div className="breakdown" id="price-breakdown">
            <dl>
              {price.items.map((item) => (
                <div key={item.id}>
                  <dt>{item.label}</dt>
                  <dd>{formatPln(item.amount)}</dd>
                </div>
              ))}
              <div className="breakdown-total">
                <dt>Razem brutto</dt>
                <dd>{formatPln(price.totalGross)}</dd>
              </div>
            </dl>
          </div>
        )}
        <button
          type="button"
          className="price-toggle"
          aria-expanded={isBreakdownOpen}
          aria-controls="price-breakdown"
          onClick={() => setIsBreakdownOpen((open) => !open)}
        >
          <span>
            <small>Orientacyjna cena brutto</small>
            <strong>{formatRange(price.rangeLow, price.rangeHigh)}</strong>
          </span>
          <span className="price-more">
            {isBreakdownOpen ? 'Zwiń' : 'Rozbicie'}
            <ChevronIcon className={isBreakdownOpen ? 'is-flipped' : undefined} />
          </span>
        </button>
        <div className="cta-row">
          <button type="button" className="button" onClick={onShowYard}>
            Przymierz na zdjęciu
          </button>
          <button type="button" className="button button-primary" onClick={onRequestQuote}>
            Odbierz wycenę
          </button>
        </div>
      </div>
    </aside>
  );
}
