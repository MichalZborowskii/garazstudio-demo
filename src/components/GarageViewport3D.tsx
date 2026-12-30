import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { Ref } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { pushDataLayer } from '../engine/analytics';
import { buildGarage } from '../engine/buildGarageMesh';
import type { GarageModel } from '../engine/buildGarageMesh';
import { buildDimensions } from '../engine/dimensions';
import type { DimensionOverlay } from '../engine/dimensions';
import { getFootprint, peakHeight, visualKey } from '../engine/geometry';
import { createSceneKit, watchContext } from '../engine/scene';
import type { GarageConfig, GroundStyle } from '../engine/types';
import type { TenantFeatures } from '../engine/tenantConfig';
import { FloorPlan2D } from './FloorPlan2D';
import { CarIcon, GateIcon, LinkIcon, MoreIcon, PlanIcon, RoofOffIcon, RulerIcon } from './Icons';
import { Choice } from './ui';

export interface ViewportHandle {
  /** Miniatura PNG z widoku od frontu, niezależna od bieżącego ustawienia kamery. */
  captureSnapshot(): string;
}

type ViewPreset = 'front' | 'side' | 'rear' | 'top';

interface GarageViewport3DProps {
  ref?: Ref<ViewportHandle>;
  /** Ukryta zakładka nie buduje modelu i nie rysuje klatek. */
  isActive: boolean;
  config: GarageConfig;
  /** Zmiana wartości ustawia kamerę od nowa, np. po wczytaniu gotowego projektu. */
  viewKey: number;
  features: TenantFeatures;
  /** Pełny adres, który otwiera ten sam garaż. */
  getShareUrl: () => string;
  onGroundChange: (ground: GroundStyle) => void;
}

const VIEWS = [
  { value: 'front', label: 'Przód 3/4' },
  { value: 'side', label: 'Bok' },
  { value: 'rear', label: 'Tył' },
  { value: 'top', label: 'Góra' },
] as const satisfies readonly { value: ViewPreset; label: string }[];

const GROUNDS = [
  { value: 'paving', label: 'Kostka' },
  { value: 'concrete', label: 'Beton' },
  { value: 'grass', label: 'Trawa' },
] as const satisfies readonly { value: GroundStyle; label: string }[];

const FOV = 32;
const SNAPSHOT_SIZE = { width: 1200, height: 750 } as const;

const prefersReducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = (t: number): number => t * t * (3 - 2 * t);

function viewDirection(view: ViewPreset, config: GarageConfig): THREE.Vector3 {
  switch (view) {
    case 'front':
      return new THREE.Vector3(0.66, 0.27, 1);
    case 'rear':
      return new THREE.Vector3(0.62, 0.36, -1);
    case 'top':
      return new THREE.Vector3(0.0001, 1, 0.42);
    case 'side': {
      // Pokazujemy bok, na którym więcej się dzieje. Wiata waży więcej niż pojedyncze okno.
      const weight = (side: 'left' | 'right'): number =>
        config.openings.filter((opening) => opening.wall === side).length + (config.carportSide === side ? 1.5 : 0);
      const leftHasMore = weight('left') > weight('right');
      return new THREE.Vector3(leftHasMore ? -1 : 1, 0.2, 0.16);
    }
  }
}

interface Framing {
  target: THREE.Vector3;
  radius: number;
}

function getFraming(config: GarageConfig, hasCar: boolean): Framing {
  const { xMin: garageLeft, xMax, zMin, zMax } = getFootprint(config);
  // Bez wiaty auto stoi po lewej stronie garażu, więc kadr musi je objąć.
  const xMin = hasCar && config.carportSide === 'none' ? garageLeft - 2.2 : garageLeft;
  const height = peakHeight(config) + 0.2;
  return {
    target: new THREE.Vector3((xMin + xMax) / 2, height * 0.38, 0.2),
    radius: Math.hypot(xMax - xMin, zMax - zMin, height) / 2,
  };
}

/** Odległość, przy której cały garaż z liniami wymiarowymi mieści się w kadrze. */
function fitDistance(radius: number, aspect: number): number {
  const vertical = THREE.MathUtils.degToRad(FOV) / 2;
  const horizontal = Math.atan(Math.tan(vertical) * aspect);
  return (radius * 1.05 + 0.6) / Math.sin(Math.min(vertical * 1.12, horizontal));
}

/** Scena Three.js poza Reactem. Rysuje klatki tylko wtedy, gdy coś się zmienia. */
class ViewportController {
  private readonly kit;
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 150);
  private readonly controls: OrbitControls;
  private readonly resizeObserver: ResizeObserver;
  private model: GarageModel | null = null;
  private dimensions: DimensionOverlay | null = null;
  private config: GarageConfig;
  /** Najnowsza konfiguracja, która czeka na przebudowę w następnej klatce albo na powrót do zakładki. */
  private pendingConfig: GarageConfig | null = null;
  private isActive = true;
  private frame = 0;
  private activeUntil = 0;
  private gate = { current: 0, target: 0 };
  private roofVisible = true;
  private carVisible = false;
  private dimensionsVisible = true;
  private flight: { from: THREE.Vector3; to: THREE.Vector3; target: THREE.Vector3; start: number } | null = null;
  private lastTime = 0;
  private hasSize = false;
  private readonly container: HTMLElement;

  constructor(container: HTMLElement, config: GarageConfig) {
    this.container = container;
    this.config = config;
    this.kit = createSceneKit(container, true);
    this.controls = new OrbitControls(this.camera, this.kit.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.09;
    this.controls.enablePan = false;
    // Kółko myszy nad modelem przewija stronę. Przybliża dopiero po kliknięciu modelu, do zjechania kursorem.
    this.controls.enableZoom = false;
    const canvas = this.kit.renderer.domElement;
    canvas.addEventListener('pointerdown', () => (this.controls.enableZoom = true));
    canvas.addEventListener('pointerleave', () => (this.controls.enableZoom = false));
    this.controls.minPolarAngle = 0.05;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.035;
    this.controls.addEventListener('change', () => this.invalidate(300));
    this.controls.addEventListener('start', () => {
      this.flight = null;
    });
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.applyConfig(config);
    this.resize();
  }

  get canvas(): HTMLCanvasElement {
    return this.kit.renderer.domElement;
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.model?.dispose();
    this.dimensions?.dispose();
    this.kit.dispose();
  }

  setActive(active: boolean): void {
    this.isActive = active;
    if (active) {
      this.invalidate(100);
      return;
    }
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  /** Odkłada przebudowę do następnej klatki, więc szybki ruch suwaka buduje model najwyżej raz na klatkę. */
  setConfig(config: GarageConfig): void {
    this.pendingConfig = visualKey(config) === visualKey(this.config) ? null : config;
    if (this.pendingConfig) this.invalidate(100);
  }

  private flushConfig(): void {
    if (this.pendingConfig) this.applyConfig(this.pendingConfig);
  }

  private applyConfig(config: GarageConfig): void {
    const before = this.framing();
    this.pendingConfig = null;
    this.config = config;
    const previous = this.model;
    previous?.group.removeFromParent();
    this.model = buildGarage(config, {
      openProgress: ease(this.gate.current),
      hideRoof: !this.roofVisible,
      showCar: this.carVisible,
    });
    this.kit.scene.add(this.model.group);
    if (previous) {
      // Nowe materiały przejmują gotowe shadery, zanim stare zwolnią je z pamięci.
      // Odwrotna kolejność kompiluje wszystkie shadery od nowa przy każdym ruchu suwaka.
      this.kit.renderer.compile(this.kit.scene, this.camera);
      previous.dispose();
    }
    this.dimensions?.dispose();
    this.dimensions = buildDimensions(config);
    this.dimensions.group.visible = this.dimensionsVisible;
    this.kit.scene.add(this.dimensions.group);
    const { xMin, xMax, zMax } = getFootprint(config);
    this.kit.fitShadows(Math.hypot(Math.max(-xMin, xMax), zMax, peakHeight(config)));

    this.reframe(before);
  }

  setGateOpen(open: boolean): void {
    this.gate.target = open ? 1 : 0;
    if (prefersReducedMotion() && this.gate.current !== this.gate.target) {
      // Bez animacji brama przeskakuje od razu, więc pętla klatek nie odświeży cienia.
      this.gate.current = this.gate.target;
      this.kit.updateShadows();
    }
    this.model?.setGateOpen(ease(this.gate.current));
    this.invalidate(100);
  }

  setRoofVisible(visible: boolean): void {
    this.roofVisible = visible;
    this.model?.setRoofVisible(visible);
    this.kit.updateShadows();
    this.invalidate(100);
  }

  setCarVisible(visible: boolean): void {
    const before = this.framing();
    this.carVisible = visible;
    this.model?.setCarVisible(visible);
    this.kit.updateShadows();
    this.reframe(before);
  }

  setDimensionsVisible(visible: boolean): void {
    this.dimensionsVisible = visible;
    if (this.dimensions) this.dimensions.group.visible = visible;
    this.invalidate(100);
  }

  flyTo(view: ViewPreset): void {
    // Kadr liczymy dla nowego garażu, np. gdy wczytany projekt zmienia go razem z widokiem.
    this.flushConfig();
    const { target, radius } = this.framing();
    const to = viewDirection(view, this.config)
      .normalize()
      .multiplyScalar(fitDistance(radius, this.camera.aspect))
      .add(target);
    if (prefersReducedMotion() || !this.hasSize) {
      this.camera.position.copy(to);
      this.controls.target.copy(target);
      this.controls.update();
    } else {
      this.flight = { from: this.camera.position.clone(), to, target, start: performance.now() };
    }
    this.invalidate(100);
  }

  /** Pusty tekst, gdy karta graficzna jest niedostępna. Inaczej zapytanie dostałoby pusty obraz. */
  captureSnapshot(): string {
    const { renderer, scene } = this.kit;
    if (renderer.getContext().isContextLost()) return '';
    this.flushConfig();
    const { target, radius } = this.framing();
    const aspect = SNAPSHOT_SIZE.width / SNAPSHOT_SIZE.height;
    const camera = new THREE.PerspectiveCamera(FOV, aspect, 0.1, 150);
    camera.position
      .copy(viewDirection('front', this.config).normalize())
      .multiplyScalar(fitDistance(radius, aspect))
      .add(target);
    camera.lookAt(target);

    const size = renderer.getSize(new THREE.Vector2());
    const pixelRatio = renderer.getPixelRatio();
    this.model?.setGateOpen(0);
    this.model?.setRoofVisible(true);
    // Miniatura ma zamkniętą bramę i dach, więc potrzebuje własnych cieni. Po niej wracają cienie widoku.
    this.kit.updateShadows();
    renderer.setPixelRatio(1);
    renderer.setSize(SNAPSHOT_SIZE.width, SNAPSHOT_SIZE.height, false);
    renderer.render(scene, camera);
    const url = renderer.domElement.toDataURL('image/png');

    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(size.x, size.y);
    this.model?.setGateOpen(ease(this.gate.current));
    this.model?.setRoofVisible(this.roofVisible);
    this.kit.updateShadows();
    renderer.render(scene, this.camera);
    return url;
  }

  private framing(): Framing {
    return getFraming(this.config, this.carVisible);
  }

  /** Kamera zachowuje kąt, a odległość rośnie wolniej niż garaż, żeby zmiana rozmiaru była widoczna. */
  private reframe(before: Framing): void {
    const { target, radius } = this.framing();
    if (this.hasSize && !this.flight) {
      const offset = this.camera.position.clone().sub(this.controls.target);
      offset.multiplyScalar((radius / before.radius) ** 0.8);
      this.controls.target.copy(target);
      this.camera.position.copy(target).add(offset);
    }
    this.controls.minDistance = radius * 1.1;
    this.controls.maxDistance = Math.max(24, radius * 6.5);
    this.fitFog(radius);
    this.invalidate(100);
  }

  /** Duży garaż ogląda się z daleka, więc mgła zaczyna się dopiero za nim. */
  private fitFog(radius: number): void {
    const { fog } = this.kit.scene;
    if (!(fog instanceof THREE.Fog)) return;
    fog.near = Math.max(22, fitDistance(radius, this.camera.aspect) + radius);
    fog.far = fog.near + 36;
  }

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.container;
    if (width === 0 || height === 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.kit.renderer.setSize(width, height);
    this.fitFog(this.framing().radius);
    if (!this.hasSize) {
      this.flyTo('front');
      this.hasSize = true;
    }
    this.render();
  }

  private render(): void {
    this.kit.renderer.render(this.kit.scene, this.camera);
  }

  private invalidate(duration: number): void {
    this.activeUntil = Math.max(this.activeUntil, performance.now() + duration);
    if (this.frame || !this.isActive) return;
    this.lastTime = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number): void => {
    this.flushConfig();
    const delta = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;

    const distance = this.gate.target - this.gate.current;
    if (distance !== 0) {
      const step = delta / 1.4;
      this.gate.current = Math.abs(distance) <= step ? this.gate.target : this.gate.current + Math.sign(distance) * step;
      this.model?.setGateOpen(ease(this.gate.current));
      this.kit.updateShadows();
    }

    if (this.flight) {
      const { from, to, target, start } = this.flight;
      const t = Math.min(1, Math.max(0, (now - start) / 650));
      const k = ease(t);
      // Lot po łuku wokół garażu, nie na wprost przez ściany.
      const a = new THREE.Spherical().setFromVector3(from.clone().sub(target));
      const b = new THREE.Spherical().setFromVector3(to.clone().sub(target));
      let turn = b.theta - a.theta;
      if (turn > Math.PI) turn -= Math.PI * 2;
      if (turn < -Math.PI) turn += Math.PI * 2;
      this.camera.position
        .setFromSphericalCoords(
          THREE.MathUtils.lerp(a.radius, b.radius, k),
          THREE.MathUtils.lerp(a.phi, b.phi, k),
          a.theta + turn * k,
        )
        .add(target);
      this.controls.target.copy(target);
      if (t === 1) this.flight = null;
    }

    this.controls.update();
    this.render();
    const isAnimating = this.flight !== null || this.gate.current !== this.gate.target;
    // `frame` zostaje niezerowe do tego miejsca. Inaczej zdarzenie `change` z `controls.update()`
    // dokładałoby drugą, równoległą pętlę przy każdym ruchu kamery.
    this.frame = isAnimating || now < this.activeUntil ? requestAnimationFrame(this.tick) : 0;
  };
}

type CopyStatus = 'idle' | 'copied' | 'address';

const COPY_LABELS: Record<CopyStatus, { label: string; short: string }> = {
  idle: { label: 'Kopiuj link', short: 'Link' },
  copied: { label: 'Skopiowano link', short: 'Gotowe' },
  address: { label: 'Link w adresie', short: 'W adresie' },
};

/** Na telefonie cztery przyciski mieszczą się obok siebie tylko z krótkim napisem. */
function ToolLabel({ label, short }: { label: string; short: string }) {
  return (
    <>
      <span className="label-long">{label}</span>
      <span className="label-short">{short}</span>
    </>
  );
}

export function GarageViewport3D({
  ref,
  isActive,
  config,
  viewKey,
  features,
  getShareUrl,
  onGroundChange,
}: GarageViewport3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<ViewportController | null>(null);
  const latestConfig = useRef(config);
  latestConfig.current = config;
  const [isUnsupported, setIsUnsupported] = useState(false);
  const [isContextLost, setIsContextLost] = useState(false);
  /** Zmiana wartości buduje scenę od nowa, np. po odzyskaniu karty graficznej. */
  const [sceneKey, setSceneKey] = useState(0);
  const [view, setView] = useState<ViewPreset | null>('front');
  const [isGateOpen, setIsGateOpen] = useState(false);
  const [isRoofHidden, setIsRoofHidden] = useState(false);
  const [showCar, setShowCar] = useState(false);
  const [showDimensions, setShowDimensions] = useState(true);
  const [isPlan, setIsPlan] = useState(false);
  /** Tylko na telefonie: drugi rząd z rzadziej używanymi narzędziami. */
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [copyStatus, setCopyStatus] = useState<CopyStatus>('idle');

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let controller: ViewportController;
    try {
      controller = new ViewportController(container, latestConfig.current);
    } catch (error) {
      console.error('Nie udało się uruchomić WebGL.', error);
      setIsUnsupported(true);
      return;
    }
    controllerRef.current = controller;
    setIsContextLost(false);
    setView('front');
    const unwatch = watchContext(
      controller.canvas,
      () => setIsContextLost(true),
      () => setSceneKey((key) => key + 1),
    );
    const clearView = (): void => setView(null);
    container.addEventListener('pointerdown', clearView);
    return () => {
      container.removeEventListener('pointerdown', clearView);
      unwatch();
      controller.dispose();
      controllerRef.current = null;
    };
  }, [sceneKey]);

  // Rzut 2D zasłania scenę, więc na ten czas wstrzymujemy przebudowę i klatki.
  // `sceneKey` przenosi stan narzędzi na scenę zbudowaną od nowa.
  useEffect(() => controllerRef.current?.setActive(isActive && !isPlan), [isActive, isPlan, sceneKey]);
  useEffect(() => controllerRef.current?.setConfig(config), [config, sceneKey]);
  useEffect(() => controllerRef.current?.setGateOpen(isGateOpen), [isGateOpen, sceneKey]);
  useEffect(() => controllerRef.current?.setRoofVisible(!isRoofHidden), [isRoofHidden, sceneKey]);
  useEffect(() => controllerRef.current?.setCarVisible(showCar), [showCar, sceneKey]);
  useEffect(() => controllerRef.current?.setDimensionsVisible(showDimensions), [showDimensions, sceneKey]);
  useEffect(() => {
    controllerRef.current?.flyTo('front');
    setView('front');
    setIsPlan(false);
  }, [viewKey]);
  useEffect(() => {
    if (copyStatus === 'idle') return;
    const timer = window.setTimeout(() => setCopyStatus('idle'), 2200);
    return () => window.clearTimeout(timer);
  }, [copyStatus]);

  const copyLink = async (): Promise<void> => {
    const url = getShareUrl();
    pushDataLayer('share_link_copy', { size: `${config.width}x${config.length}` });
    try {
      await navigator.clipboard.writeText(url);
      setCopyStatus('copied');
    } catch {
      // Bez dostępu do schowka link trafia do paska adresu, skąd da się go skopiować ręcznie.
      window.history.replaceState(null, '', url);
      setCopyStatus('address');
    }
  };

  useImperativeHandle(ref, () => ({
    captureSnapshot: () => controllerRef.current?.captureSnapshot() ?? '',
  }), []);

  /** Bez WebGL rzut 2D zastępuje model na stałe, a narzędzia 3D znikają. */
  const isPlanShown = isPlan || (isUnsupported && features.floorPlan2d);

  const tools = [
    {
      id: 'gate',
      label: <ToolLabel label={isGateOpen ? 'Zamknij bramę' : 'Otwórz bramę'} short="Brama" />,
      icon: <GateIcon />,
      pressed: isGateOpen,
      toggle: setIsGateOpen,
    },
    { id: 'roof', label: 'Bez dachu', icon: <RoofOffIcon />, pressed: isRoofHidden, toggle: setIsRoofHidden },
    { id: 'car', label: 'Auto dla skali', icon: <CarIcon />, pressed: showCar, toggle: setShowCar },
    { id: 'dimensions', label: 'Wymiary', icon: <RulerIcon />, pressed: showDimensions, toggle: setShowDimensions },
  ];

  return (
    <section className={isPlanShown ? 'viewport is-plan' : 'viewport'} aria-label="Podgląd garażu">
      <div className="viewport-canvas" ref={containerRef} />
      {isContextLost && !isPlanShown && (
        <div className="viewport-status" role="status">
          <GateIcon />
          <p>Wznawiamy podgląd 3D...</p>
        </div>
      )}
      {isUnsupported && !isPlanShown && (
        <p className="viewport-fallback">
          Ta przeglądarka nie obsługuje grafiki 3D. Włącz WebGL albo otwórz stronę w innej przeglądarce. Cena i
          formularz działają bez podglądu.
        </p>
      )}
      {isPlanShown && (
        <div className="viewport-plan" tabIndex={0} role="region" aria-label="Rzut 2D garażu">
          {isUnsupported && (
            <p className="notice">Ta przeglądarka nie obsługuje grafiki 3D, więc pokazujemy rzut 2D z wymiarami.</p>
          )}
          <FloorPlan2D config={config} />
        </div>
      )}
      <div className="viewport-top" hidden={isPlan || isUnsupported}>
        <Choice
          legend="Widok kamery"
          hideLegend
          value={view}
          options={VIEWS}
          onChange={(next) => {
            setView(next);
            controllerRef.current?.flyTo(next);
          }}
        />
        <Choice legend="Podłoże" hideLegend value={config.groundStyle} options={GROUNDS} onChange={onGroundChange} />
      </div>
      <div
        className="viewport-tools"
        role="group"
        aria-label="Narzędzia podglądu"
        hidden={isUnsupported && !features.shareLink}
        data-more={(isMoreOpen && !isPlan) || undefined}
      >
        {!isUnsupported && tools.map((tool) => (
          <button
            key={tool.id}
            type="button"
            className={tool.id === 'gate' ? undefined : 'tool-extra'}
            aria-pressed={tool.pressed}
            disabled={isPlan}
            onClick={() => {
              tool.toggle(!tool.pressed);
              pushDataLayer('viewer_tool', { tool: tool.id, active: !tool.pressed });
            }}
          >
            {tool.icon}
            <span>{tool.label}</span>
          </button>
        ))}
        {features.floorPlan2d && !isUnsupported && (
          <button
            type="button"
            aria-pressed={isPlan}
            onClick={() => {
              setIsPlan(!isPlan);
              pushDataLayer('viewer_tool', { tool: 'plan', active: !isPlan });
            }}
          >
            <PlanIcon />
            <span>Rzut 2D</span>
          </button>
        )}
        {features.shareLink && (
          <button type="button" onClick={() => void copyLink()}>
            <LinkIcon />
            <span aria-live="polite">
              <ToolLabel {...COPY_LABELS[copyStatus]} />
            </span>
          </button>
        )}
        {!isUnsupported && (
          <button
            type="button"
            className="tool-more"
            aria-expanded={isMoreOpen && !isPlan}
            disabled={isPlan}
            onClick={() => setIsMoreOpen(!isMoreOpen)}
          >
            <MoreIcon />
            <span>{isMoreOpen && !isPlan ? 'Mniej' : 'Więcej'}</span>
          </button>
        )}
      </div>
    </section>
  );
}
