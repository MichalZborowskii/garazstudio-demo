import { useEffect, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { listPlanItems } from '../engine/describe';
import { getSwatchUrl } from '../engine/finishPaint';
import {
  PRICE_CAPTIONS,
  formatCompact,
  formatDecimal,
  formatMeters,
  formatPln,
  formatPrice,
} from '../engine/format';
import {
  CORNER_MARGIN,
  DOOR_WIDTHS,
  LIMITS,
  MAX_GATES,
  isGableRoof,
  maxGateCount,
  maxGateHeight,
  maxGateWidth,
  toCm,
  wallLength,
} from '../engine/geometry';
import {
  addGate,
  addOpening,
  centerGate,
  countOpenings,
  moveGate,
  openingLimit,
  removeGate,
  removeOpening,
  resizeGarage,
  updateGate,
  updateOpening,
} from '../engine/layout';
import type { TenantConfig } from '../engine/tenantConfig';
import {
  CARPORT_FILL_LABELS,
  FINISH_CATALOG,
  FINISH_ORDER,
  FRAME_COLOR_LABELS,
  GATE_LABELS,
  METAL_FINISHES,
  RIB_WIDTH_LABELS,
  ROOF_LABELS,
  VOIVODESHIPS,
  WALL_HEIGHTS,
  WALL_LABELS,
  WINDOW_VARIANTS,
  WOOD_FINISHES,
} from '../engine/types';
import type {
  AllWallSide,
  CarportWallFill,
  CladdingFinish,
  GarageConfig,
  GateItem,
  OpeningItem,
  OpeningKind,
  PriceBreakdown,
  ValidationIssue,
  VoivodeshipId,
  WindowFrameColor,
  WindowVariant,
} from '../engine/types';
import {
  ChevronIcon,
  GateDoubleIcon,
  GateSectionalIcon,
  GateUpIcon,
  InfoIcon,
  PlusIcon,
  RoofFrontIcon,
  RoofGableIcon,
  RoofGableSideIcon,
  RoofHiddenIcon,
  RoofLeftIcon,
  RoofRearIcon,
  RoofRightIcon,
  TrashIcon,
} from './Icons';
import { Choice, Slider, Toggle } from './ui';

type SectionId = 'size' | 'colors' | 'gates' | 'extras';
type FinishTarget = 'wallFinish' | 'roofFinish' | 'gates' | 'trimFinish';

interface ConfigPanelProps {
  config: GarageConfig;
  issues: readonly ValidationIssue[];
  price: PriceBreakdown;
  tenant: TenantConfig;
  /** Strona sprzedażowa: przy cenie stoi informacja, że stawki są przykładowe. */
  isDemo?: boolean;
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
  { value: 'gates', label: 'Bramy' },
  { value: 'trimFinish', label: 'Obróbki' },
] as const satisfies readonly { value: FinishTarget; label: string }[];

const ROOF_OPTIONS = [
  { value: 'hidden', label: ROOF_LABELS.hidden, icon: <RoofHiddenIcon /> },
  { value: 'gable', label: ROOF_LABELS.gable, icon: <RoofGableIcon /> },
  { value: 'gableFrontBack', label: ROOF_LABELS.gableFrontBack, icon: <RoofGableSideIcon /> },
  { value: 'rear', label: ROOF_LABELS.rear, icon: <RoofRearIcon /> },
  { value: 'front', label: ROOF_LABELS.front, icon: <RoofFrontIcon /> },
  { value: 'right', label: ROOF_LABELS.right, icon: <RoofRightIcon /> },
  { value: 'left', label: ROOF_LABELS.left, icon: <RoofLeftIcon /> },
] as const;

const GATE_OPTIONS = [
  { value: 'sectional', label: GATE_LABELS.sectional, icon: <GateSectionalIcon /> },
  { value: 'upAndOver', label: GATE_LABELS.upAndOver, icon: <GateUpIcon /> },
  { value: 'doubleLeaf', label: GATE_LABELS.doubleLeaf, icon: <GateDoubleIcon /> },
] as const;

/** Zamienia słownik etykiet na opcje pola wyboru. */
const toOptions = <T extends string>(labels: Record<T, string>): { value: T; label: string }[] =>
  (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));

const WALL_OPTIONS = toOptions<AllWallSide>(WALL_LABELS);
const FILL_OPTIONS = toOptions<CarportWallFill>(CARPORT_FILL_LABELS);
const FRAME_OPTIONS = toOptions<WindowFrameColor>(FRAME_COLOR_LABELS);
const WINDOW_OPTIONS = (Object.keys(WINDOW_VARIANTS) as WindowVariant[]).map((value) => ({
  value,
  label: WINDOW_VARIANTS[value].label,
}));
const FINISH_GROUPS = [
  { label: 'RAL i ocynk', finishes: METAL_FINISHES },
  { label: 'Dekory drewna', finishes: WOOD_FINISHES },
] as const;

const formatCm = (value: number): string => `${Math.round(value)} cm`;

interface FinishPickerProps {
  legend: string;
  name: string;
  value: CladdingFinish | null;
  onChange: (finish: CladdingFinish) => void;
}

/** Pełna paleta z nazwami, podzielona na blachę i dekory drewna. */
function FinishPicker({ legend, name, value, onChange }: FinishPickerProps) {
  return FINISH_GROUPS.map((group) => (
    <fieldset key={group.label} className="field">
      <legend className="field-label">
        <span className="sr-only">{legend}, </span>
        {group.label}
      </legend>
      <div className="finishes">
        {group.finishes.map((finish) => {
          const info = FINISH_CATALOG[finish];
          return (
            <label key={finish} className="finish">
              <input type="radio" name={name} checked={finish === value} onChange={() => onChange(finish)} />
              <span className="finish-face">
                <span className="finish-swatch" style={{ backgroundImage: `url(${getSwatchUrl(finish)})` }} />
                <b>{info.name}</b>
                {!info.isWood && <small>{info.code}</small>}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  ));
}

/** Zwarta paleta bez podpisów dla jednej bramy albo drzwi. Nazwa wybranego koloru stoi w etykiecie. */
function SwatchRow({ legend, name, value, onChange }: FinishPickerProps) {
  return (
    <fieldset className="field">
      <legend className="field-label">
        {legend}
        {value && <span className="field-value">{FINISH_CATALOG[value].name}</span>}
      </legend>
      <div className="swatches">
        {FINISH_ORDER.map((finish) => {
          const { name: label, code } = FINISH_CATALOG[finish];
          return (
            <label key={finish} className="swatch" title={`${label}, ${code}`}>
              <input
                type="radio"
                name={name}
                aria-label={`${label}, ${code}`}
                checked={finish === value}
                onChange={() => onChange(finish)}
              />
              <span style={{ backgroundImage: `url(${getSwatchUrl(finish)})` }} />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

interface PositionSliderProps {
  wallLengthM: number;
  widthM: number;
  offsetM: number;
  onChange: (offsetM: number) => void;
}

function PositionSlider({ wallLengthM, widthM, offsetM, onChange }: PositionSliderProps) {
  return (
    <Slider
      label="Od lewego narożnika"
      value={toCm(offsetM)}
      min={toCm(CORNER_MARGIN)}
      max={toCm(wallLengthM - CORNER_MARGIN - widthM)}
      step={1}
      format={formatCm}
      onChange={(cm) => onChange(cm / 100)}
    />
  );
}

interface GateEditorProps {
  config: GarageConfig;
  onChange: (patch: Partial<GarageConfig>) => void;
}

function GateEditor({ config, onChange }: GateEditorProps) {
  const [activeId, setActiveId] = useState(config.gates[0]?.id ?? '');
  const gate = config.gates.find((g) => g.id === activeId) ?? config.gates[0];
  if (!gate) return null;
  const change = (patch: Partial<GateItem>): void => onChange(updateGate(config, gate.id, patch));
  const canAdd = config.gates.length < maxGateCount(config.width);

  const add = (): void => {
    const patch = addGate(config);
    const added = patch.gates?.find((g) => !config.gates.some((old) => old.id === g.id));
    if (!added) return;
    onChange(patch);
    setActiveId(added.id);
  };

  return (
    <section className="group" aria-label="Bramy">
      <div className="group-head">
        <h4>Bramy</h4>
        <button type="button" className="text-button" disabled={!canAdd} onClick={add}>
          <PlusIcon />
          Dodaj bramę
        </button>
      </div>
      {!canAdd && config.gates.length < MAX_GATES && (
        <p className="hint">
          Kolejna brama wymaga szerszego garażu. Przy {formatMeters(config.width)} mieści się {config.gates.length}.
        </p>
      )}
      {config.gates.length > 1 && (
        <Choice
          legend="Edytowana brama"
          hideLegend
          value={gate.id}
          options={config.gates.map(({ id }, index) => ({ value: id, label: `Brama ${index + 1}` }))}
          onChange={setActiveId}
        />
      )}
      <Choice
        legend="Typ bramy"
        variant="tile"
        value={gate.type}
        options={GATE_OPTIONS}
        onChange={(type) => change({ type })}
      />
      <Slider
        label="Szerokość bramy"
        value={gate.width}
        min={LIMITS.gateWidth.min}
        max={maxGateWidth(config, gate.id)}
        step={LIMITS.gateWidth.step}
        format={formatMeters}
        onChange={(width) => change({ width })}
      />
      <Slider
        label="Wysokość bramy"
        value={gate.height}
        min={LIMITS.gateHeight.min}
        max={maxGateHeight(config.wallHeight)}
        step={LIMITS.gateHeight.step}
        format={formatMeters}
        onChange={(height) => change({ height })}
      />
      <div className="position">
        <PositionSlider
          wallLengthM={config.width}
          widthM={gate.width}
          offsetM={gate.offsetM}
          onChange={(offsetM) => onChange(moveGate(config, gate.id, offsetM))}
        />
        <button type="button" className="button button-small" onClick={() => onChange(centerGate(config, gate.id))}>
          Wyśrodkuj
        </button>
      </div>
      <SwatchRow legend="Kolor bramy" name="gate-finish" value={gate.finish} onChange={(finish) => change({ finish })} />
      <Toggle
        label="Automatyka"
        hint="Napęd i 2 piloty"
        checked={gate.hasAutomation}
        onChange={(hasAutomation) => change({ hasAutomation })}
      />
      {gate.type === 'sectional' ? (
        <Toggle
          label="Przeszklenie"
          hint="Rząd okienek w górnym panelu"
          checked={gate.hasGlazing}
          onChange={(hasGlazing) => change({ hasGlazing })}
        />
      ) : (
        <Toggle
          label="Furtka w bramie"
          hint={gate.type === 'doubleLeaf' ? 'W prawym skrzydle' : 'Na środku skrzydła'}
          checked={gate.hasWicket}
          onChange={(hasWicket) => change({ hasWicket })}
        />
      )}
      {config.gates.length > 1 && (
        <button type="button" className="text-button" onClick={() => onChange(removeGate(config, gate.id))}>
          <TrashIcon />
          Usuń tę bramę
        </button>
      )}
    </section>
  );
}

interface OpeningCardProps {
  config: GarageConfig;
  opening: OpeningItem;
  onChange: (patch: Partial<OpeningItem>) => void;
}

function OpeningFields({ config, opening, onChange }: OpeningCardProps) {
  return (
    <>
      <Choice
        legend="Ściana"
        value={opening.wall}
        options={WALL_OPTIONS}
        onChange={(wall) => onChange({ wall })}
      />
      {opening.kind === 'door' ? (
        <>
          <div className="field-pair">
            <Choice
              legend="Szerokość"
              value={opening.width}
              options={DOOR_WIDTHS.map((width) => ({ value: width, label: formatCm(toCm(width)) }))}
              onChange={(width) => onChange({ width })}
            />
            <Choice
              legend="Zawiasy"
              value={opening.hinge ?? 'left'}
              options={[
                { value: 'left', label: 'Lewe' },
                { value: 'right', label: 'Prawe' },
              ]}
              onChange={(hinge) => onChange({ hinge })}
            />
          </div>
          <SwatchRow
            legend="Kolor drzwi"
            name={`finish-${opening.id}`}
            value={opening.finish ?? null}
            onChange={(finish) => onChange({ finish })}
          />
        </>
      ) : (
        <>
          <Choice
            legend="Rozmiar (cm)"
            value={opening.windowVariant ?? 'tilt80x60'}
            options={WINDOW_OPTIONS}
            onChange={(windowVariant) => onChange({ windowVariant })}
          />
          <Choice
            legend="Kolor ramy"
            value={opening.frameColor ?? 'anthracite'}
            options={FRAME_OPTIONS}
            onChange={(frameColor) => onChange({ frameColor })}
          />
        </>
      )}
      <PositionSlider
        wallLengthM={wallLength(config, opening.wall)}
        widthM={opening.width}
        offsetM={opening.offsetM}
        onChange={(offsetM) => onChange({ offsetM })}
      />
    </>
  );
}

function OpeningsEditor({ config, onChange }: GateEditorProps) {
  const [openId, setOpenId] = useState<string | null>(config.openings[0]?.id ?? null);
  const [isFull, setIsFull] = useState(false);
  const names = new Map(listPlanItems(config).slice(config.gates.length).map((item) => [item.id, item]));

  const add = (kind: OpeningKind): void => {
    const result = addOpening(config, kind);
    setIsFull(result === null);
    if (!result) return;
    onChange(result.patch);
    setOpenId(result.id);
  };
  const isAtLimit = (kind: OpeningKind): boolean => countOpenings(config, kind) >= openingLimit(kind);

  return (
    <section className="group" aria-label="Drzwi i okna">
      <div className="group-head">
        <h4>Drzwi i okna</h4>
        <button type="button" className="text-button" disabled={isAtLimit('door')} onClick={() => add('door')}>
          <PlusIcon />
          Dodaj drzwi
        </button>
        <button type="button" className="text-button" disabled={isAtLimit('window')} onClick={() => add('window')}>
          <PlusIcon />
          Dodaj okno
        </button>
      </div>
      {config.openings.length === 0 && <p className="hint">Do 4 drzwi i 6 okien na dowolnej ścianie, także pod wiatą.</p>}
      {isFull && (
        <p className="hint" role="status">
          Na ścianach nie ma już wolnego miejsca. Powiększ garaż albo usuń inny element.
        </p>
      )}
      <ul className="openings">
        {config.openings.map((opening) => {
          const item = names.get(opening.id);
          const isOpen = opening.id === openId;
          return (
            <li key={opening.id}>
              <div className="opening-head">
                <button type="button" aria-expanded={isOpen} onClick={() => setOpenId(isOpen ? null : opening.id)}>
                  <b>{item?.name}</b>
                  <span className="mono">
                    {item?.wallLabel}, {item?.offsetCm} cm
                  </span>
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Usuń: ${item?.name ?? ''}`}
                  title="Usuń"
                  onClick={() => {
                    setIsFull(false);
                    onChange(removeOpening(config, opening.id));
                  }}
                >
                  <TrashIcon />
                </button>
              </div>
              {isOpen && (
                <div className="opening-body">
                  <OpeningFields
                    config={config}
                    opening={opening}
                    onChange={(patch) => onChange(updateOpening(config, opening.id, patch))}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

interface PriceBreakdownListProps {
  price: PriceBreakdown;
  /** Przy widełkach suma kwot pozycji zdradziłaby dokładną cenę, więc zostają same nazwy. */
  hasAmounts: boolean;
}

export function PriceBreakdownList({ price, hasAmounts }: PriceBreakdownListProps) {
  if (!hasAmounts) {
    return (
      <ul>
        {price.items.map((item) => (
          <li key={item.id}>{item.label}</li>
        ))}
      </ul>
    );
  }
  return (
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
  );
}

export function ConfigPanel({
  config,
  issues,
  price,
  tenant,
  isDemo = false,
  onChange,
  onShowYard,
  onRequestQuote,
}: ConfigPanelProps) {
  const [section, setSection] = useState<SectionId>('size');
  const [finishTarget, setFinishTarget] = useState<FinishTarget>('wallFinish');
  const [isBreakdownOpen, setIsBreakdownOpen] = useState(false);

  // Kafelki kolorów powstają w tle po starcie, więc pierwsze otwarcie zakładki nie czeka na canvas.
  useEffect(() => {
    const timer = window.setTimeout(() => FINISH_ORDER.forEach(getSwatchUrl), 500);
    return () => window.clearTimeout(timer);
  }, []);

  const { features, priceMode } = tenant;
  const isPriceHidden = priceMode === 'hidden';
  const corrections = issues.filter((issue) => issue.code !== 'hidden-roof-info');
  const roofInfo = issues.find((issue) => issue.code === 'hidden-roof-info');
  const hasCarport = config.carportSide !== 'none';
  const gateFinishes = new Set(config.gates.map((gate) => gate.finish));

  const targetFinish: CladdingFinish | null =
    finishTarget === 'gates' ? (gateFinishes.size === 1 ? [...gateFinishes][0]! : null) : config[finishTarget];
  const changeFinish = (finish: CladdingFinish): void => {
    if (finishTarget === 'gates') onChange({ gates: config.gates.map((gate) => ({ ...gate, finish })) });
    else onChange({ [finishTarget]: finish });
  };

  const sections: Record<SectionId, ReactNode> = {
    size: (
      <>
        <Slider
          label="Szerokość"
          value={config.width}
          {...LIMITS.width}
          format={formatMeters}
          onChange={(width) => onChange(resizeGarage(config, { width }))}
        />
        <Slider
          label="Długość"
          value={config.length}
          {...LIMITS.length}
          format={formatMeters}
          onChange={(length) => onChange(resizeGarage(config, { length }))}
        />
        <Choice
          legend="Wysokość ściany (m)"
          value={config.wallHeight}
          options={WALL_HEIGHTS.map((height) => ({ value: height, label: formatDecimal(height, 2) }))}
          onChange={(wallHeight) => onChange({ wallHeight })}
        />
        <Choice
          legend="Typ dachu"
          variant="tile"
          className="choice-roofs"
          value={config.roofType}
          options={ROOF_OPTIONS}
          onChange={(roofType) => onChange({ roofType })}
        />
        {isGableRoof(config.roofType) && (
          <Slider
            label="Wysokość szczytu ponad okap"
            value={config.gableRise}
            {...LIMITS.gableRise}
            format={(value) => formatMeters(value, 2)}
            onChange={(gableRise) => onChange({ gableRise })}
          />
        )}
        <Choice
          legend="Pokrycie dachu"
          className="choice-cover"
          value={config.roofCover}
          options={[
            { value: 'trapez', label: 'Trapez' },
            { value: 'tile', label: 'Blachodachówka', disabled: config.roofType === 'hidden' },
            ...(features.standingSeam ? [{ value: 'standingSeam', label: 'Rąbek' } as const] : []),
          ]}
          onChange={(roofCover) => onChange({ roofCover })}
        />
        {roofInfo && <p className="hint">{roofInfo.message}</p>}
      </>
    ),
    colors: (
      <>
        <Choice legend="Element" value={finishTarget} options={FINISH_TARGETS} onChange={setFinishTarget} />
        {finishTarget === 'gates' && config.gates.length > 1 && (
          <p className="hint">Kolor zmieni się we wszystkich bramach. Jedną bramę ustawisz w zakładce Bramy i otwory.</p>
        )}
        <FinishPicker
          legend={`Kolor: ${FINISH_TARGETS.find((t) => t.value === finishTarget)?.label ?? ''}`}
          name="finish"
          value={targetFinish}
          onChange={changeFinish}
        />
        <div className="field-pair">
          <Choice
            legend="Kierunek przetłoczeń"
            value={config.ribDirection}
            options={[
              { value: 'horizontal', label: 'Poziome' },
              { value: 'vertical', label: 'Pionowe' },
            ]}
            onChange={(ribDirection) => onChange({ ribDirection })}
          />
          <Choice
            legend="Szerokość przetłoczeń"
            value={config.ribWidth}
            options={toOptions(RIB_WIDTH_LABELS)}
            onChange={(ribWidth) => onChange({ ribWidth })}
          />
        </div>
      </>
    ),
    gates: (
      <>
        <GateEditor config={config} onChange={onChange} />
        {features.doorsAndWindows && <OpeningsEditor config={config} onChange={onChange} />}
      </>
    ),
    extras: (
      <>
        {features.carport && (
          <Choice
            legend="Wiata boczna"
            value={config.carportSide}
            options={[
              { value: 'none', label: 'Brak' },
              { value: 'left', label: 'Z lewej' },
              { value: 'right', label: 'Z prawej' },
            ]}
            onChange={(carportSide) => onChange({ carportSide })}
          />
        )}
        {hasCarport && (
          <>
            <Choice
              legend="Szerokość wiaty"
              value={config.carportWidth}
              options={[
                { value: 2, label: '2 m' },
                { value: 3, label: '3 m' },
                { value: 4, label: '4 m' },
              ]}
              onChange={(carportWidth) => onChange({ carportWidth })}
            />
            <Choice
              legend="Ściana wiaty: przód"
              value={config.carportFrontWall}
              options={FILL_OPTIONS}
              onChange={(carportFrontWall) => onChange({ carportFrontWall })}
            />
            <Choice
              legend="Ściana wiaty: bok zewnętrzny"
              value={config.carportSideWall}
              options={FILL_OPTIONS}
              onChange={(carportSideWall) => onChange({ carportSideWall })}
            />
            <Choice
              legend="Ściana wiaty: tył"
              value={config.carportBackWall}
              options={FILL_OPTIONS}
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
          label="Kotwiczenie do podłoża"
          hint="Kotwy do betonu albo fundamentu"
          checked={config.hasAnchoring}
          onChange={(hasAnchoring) => onChange({ hasAnchoring })}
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
                {v.name}
                {!isPriceHidden &&
                  ` (${v.transportGross === 0 ? 'transport w cenie' : `transport ${formatPln(v.transportGross)}`})`}
              </option>
            ))}
          </select>
        </div>
      </>
    ),
  };

  /** Strzałki przełączają zakładki. Fokus idzie za wyborem, a Tab wchodzi od razu do ustawień. */
  const moveTab = (event: KeyboardEvent<HTMLButtonElement>): void => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const index = (SECTIONS.findIndex(({ id }) => id === section) + step + SECTIONS.length) % SECTIONS.length;
    const next = SECTIONS[index];
    if (!next) return;
    setSection(next.id);
    (event.currentTarget.parentElement?.children[index] as HTMLElement | undefined)?.focus();
  };

  const priceText = (
    <span>
      <small>{PRICE_CAPTIONS[priceMode]}</small>
      <strong>{formatPrice(price, priceMode)}</strong>
    </span>
  );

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
            tabIndex={id === section ? 0 : -1}
            onClick={() => setSection(id)}
            onKeyDown={moveTab}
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
                <li key={issue.message}>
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
        {isPriceHidden ? (
          <p className="price-line">{priceText}</p>
        ) : (
          <>
            {isBreakdownOpen && (
              <div className="breakdown" id="price-breakdown">
                <PriceBreakdownList price={price} hasAmounts={priceMode === 'exact'} />
              </div>
            )}
            <button
              type="button"
              className="price-toggle"
              aria-expanded={isBreakdownOpen}
              aria-controls="price-breakdown"
              onClick={() => setIsBreakdownOpen((open) => !open)}
            >
              {priceText}
              <span className="price-more">
                {isBreakdownOpen ? 'Zwiń' : 'Rozbicie'}
                <ChevronIcon className={isBreakdownOpen ? 'is-flipped' : undefined} />
              </span>
            </button>
          </>
        )}
        {isDemo && !isPriceHidden && (
          <p className="hint price-note">Ceny poglądowe - na Twojej stronie Twój cennik.</p>
        )}
        <div className={features.yardMatch ? 'cta-row' : 'cta-row cta-single'}>
          {features.yardMatch && (
            <button type="button" className="button" onClick={onShowYard}>
              Przymierz na zdjęciu
            </button>
          )}
          <button type="button" className="button button-primary" onClick={onRequestQuote}>
            Odbierz wycenę
          </button>
        </div>
      </div>
    </aside>
  );
}
