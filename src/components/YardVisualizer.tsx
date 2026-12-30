import { useCallback, useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent, Ref } from 'react';
import * as THREE from 'three';
import { pushDataLayer } from '../engine/analytics';
import { buildGarage } from '../engine/buildGarageMesh';
import type { GarageModel } from '../engine/buildGarageMesh';
import { PRICE_CAPTIONS, formatDecimal, formatMeters, formatPrice } from '../engine/format';
import { getFootprint, peakHeight, visualKey } from '../engine/geometry';
import {
  DEFAULT_PLACEMENT,
  NEUTRAL_LIGHT,
  applyLightTransfer,
  createPhotoCamera,
  garageBounds,
  lightTransfer,
  placeOnPhoto,
} from '../engine/photoMatch';
import type { LightMatch } from '../engine/photoMatch';
import { MAX_PHOTO_SIDE, PhotoError, loadImage, rejectReason, shrinkPhoto } from '../engine/photoUpload';
import { saveImage } from '../engine/saveImage';
import { createSceneKit, watchContext } from '../engine/scene';
import type { SceneKit } from '../engine/scene';
import { SHADOW_COVERAGE, getContactShadowTexture } from '../engine/textures';
import { SAMPLE_PRESETS, samplePhotoUrl } from '../engine/types';
import type { GarageConfig, PriceBreakdown, PriceMode, SamplePreset, YardPlacement } from '../engine/types';
import { ChevronIcon, CloseIcon, DownloadIcon, MoveIcon, PencilIcon, UploadIcon } from './Icons';
import { Modal, Slider, Toggle } from './ui';

interface Photo {
  id: string;
  src: string;
  image: HTMLImageElement;
}

export interface YardHandle {
  /** Zdjęcie działki z garażem jako PNG. Null, gdy zdjęcia nie ma albo przeglądarka nie pozwala go odczytać. */
  capture(): string | null;
}

interface YardVisualizerProps {
  ref?: Ref<YardHandle>;
  /** Ukryta zakładka nie buduje modelu i nie rysuje klatek. */
  isActive: boolean;
  config: GarageConfig;
  price: PriceBreakdown;
  priceMode: PriceMode;
  /** Wczytany projekt. Jego zdjęcie pokazujemy, dopóki klient nie wgra własnego. */
  presetId: SamplePreset['id'];
  /** Folder z podfolderem `samples/`, gdy konfigurator stoi na stronie producenta. */
  assetsBase?: string | undefined;
  onOwnPhoto: () => void;
  onEdit: () => void;
  onRequestQuote: () => void;
}

const OWN_PHOTO = 'own';
/** Wtyczka WordPress przyjmuje PNG do 3 MB. Przy tej liczbie pikseli nawet szczegółowe zdjęcie się mieści. */
const MAX_LEAD_PIXELS = 960_000;
const CAPTION = 'Wizualizacja poglądowa';

/** Zdjęcie z innej domeny bez zgody CORS da się pokazać, ale nie da się go zapisać do pliku PNG. */
async function loadSample(src: string): Promise<HTMLImageElement> {
  if (new URL(src, document.baseURI).origin === window.location.origin) return loadImage(src);
  return loadImage(src, 'anonymous').catch(() => loadImage(src));
}

/** Garaż 3D z przezroczystym tłem i cieniem kontaktowym pod obrysem. */
class YardOverlay {
  private readonly kit: SceneKit;
  private readonly camera = createPhotoCamera();
  private readonly pivot = new THREE.Group();
  private readonly content = new THREE.Group();
  private readonly shadow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private model: GarageModel | null = null;
  private config: GarageConfig | null = null;
  private pendingConfig: GarageConfig | null = null;
  private isActive = true;
  private placement: YardPlacement = DEFAULT_PLACEMENT;
  private size = { width: 1, height: 1 };
  private frame = 0;

  constructor(container: HTMLElement) {
    this.kit = createSceneKit(container, false);
    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: getContactShadowTexture(),
        color: '#000000',
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = -0.01;
    this.content.add(this.shadow);
    this.pivot.add(this.content);
    this.kit.scene.add(this.pivot);
  }

  get canvas(): HTMLCanvasElement {
    return this.kit.renderer.domElement;
  }

  isLost(): boolean {
    return this.kit.renderer.getContext().isContextLost();
  }

  setActive(active: boolean): void {
    this.isActive = active;
    if (!active) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      return;
    }
    if (this.pendingConfig) this.setConfig(this.pendingConfig);
    this.requestRender();
  }

  setConfig(config: GarageConfig): void {
    if (!this.isActive) {
      this.pendingConfig = config;
      return;
    }
    this.pendingConfig = null;
    // Zmiana samej ceny, np. województwa, nie wymaga nowego modelu.
    if (this.config && visualKey(this.config) === visualKey(config)) return;
    this.config = config;
    this.model?.dispose();
    this.model = buildGarage(config, { hideGround: true });
    this.content.add(this.model.group);
    const { xMin, xMax, zMin, zMax } = getFootprint(config);
    // Zasięg cienia poza obrys jest stały w metrach, niezależnie od wielkości garażu.
    this.shadow.scale.set((xMax - xMin) / SHADOW_COVERAGE, (zMax - zMin) / SHADOW_COVERAGE, 1);
    this.shadow.position.x = (xMin + xMax) / 2;
    // Na zdjęciu garaż stoi środkiem obrysu w środku sceny.
    this.kit.fitShadows(Math.hypot((xMax - xMin) / 2, zMax, peakHeight(config)));
    this.requestRender();
  }

  setPlacement(placement: YardPlacement): void {
    // Przesuwanie i skala działają na gotowym rzucie. Tylko obrót zmienia garaż względem słońca.
    if (placement.rotation !== this.placement.rotation) this.kit.updateShadows();
    this.placement = placement;
    this.requestRender();
  }

  setShadow(visible: boolean): void {
    this.shadow.visible = visible;
    this.requestRender();
  }

  resize(width: number, height: number): void {
    if (width < 1 || height < 1) return;
    this.size = { width, height };
    this.kit.renderer.setSize(width, height);
    this.render(width / height);
  }

  /** Rysuje garaż w rozdzielczości zdjęcia i kopiuje wynik na osobny canvas. */
  exportLayer(width: number, height: number): HTMLCanvasElement {
    const { renderer } = this.kit;
    const pixelRatio = renderer.getPixelRatio();
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    this.render(width / height);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d')?.drawImage(renderer.domElement, 0, 0);
    renderer.setPixelRatio(pixelRatio);
    this.resize(this.size.width, this.size.height);
    return canvas;
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.model?.dispose();
    this.shadow.geometry.dispose();
    this.shadow.material.dispose();
    this.kit.dispose();
  }

  private requestRender(): void {
    if (this.frame || !this.isActive) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.render(this.size.width / this.size.height);
    });
  }

  private render(aspect: number): void {
    if (!this.config) return;
    placeOnPhoto(this.camera, this.pivot, this.config, this.placement, aspect);
    this.kit.renderer.render(this.kit.scene, this.camera);
  }
}

function drawCaption(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const size = Math.max(12, Math.round(width / 85));
  const margin = Math.round(size * 0.9);
  ctx.font = `500 ${size}px "Inter Variable", Inter, system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  const textWidth = ctx.measureText(CAPTION).width;
  ctx.fillStyle = 'rgba(17, 24, 39, 0.72)';
  ctx.fillRect(width - textWidth - margin * 3, height - size * 2 - margin, textWidth + margin * 2, size * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(CAPTION, width - textWidth - margin * 2, height - size - margin);
}

/** Środek garażu nie wychodzi poza zdjęcie, więc zawsze da się go złapać i wrócić. */
const clampToPhoto = (value: number): number => Math.min(0.95, Math.max(-0.95, value));

export function YardVisualizer({
  ref,
  isActive,
  config,
  price,
  priceMode,
  presetId,
  assetsBase,
  onOwnPhoto,
  onEdit,
  onRequestQuote,
}: YardVisualizerProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<YardOverlay | null>(null);
  const uploadUrlRef = useRef<string | null>(null);
  const loadIdRef = useRef(0);
  const ownPlacementRef = useRef(DEFAULT_PLACEMENT);
  const gripRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ x: number; y: number; placement: YardPlacement } | null>(null);
  const filterId = `light-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  const [photo, setPhoto] = useState<Photo | null>(null);
  const [ownPhoto, setOwnPhoto] = useState<Photo | null>(null);
  const [placement, setPlacement] = useState<YardPlacement>(SAMPLE_PRESETS[0]?.placement ?? DEFAULT_PLACEMENT);
  const [light, setLight] = useState<LightMatch>(NEUTRAL_LIGHT);
  const [hasShadow, setHasShadow] = useState(true);
  const [message, setMessage] = useState('');
  const [isLoadingPhoto, setIsLoadingPhoto] = useState(false);
  /** Gotowy obraz do przytrzymania palcem, gdy przeglądarka nie potrafi zapisać pliku. */
  const [savePreview, setSavePreview] = useState<string | null>(null);
  const [isUnsupported, setIsUnsupported] = useState(false);
  const [isContextLost, setIsContextLost] = useState(false);
  /** Zmiana wartości buduje scenę od nowa, np. po odzyskaniu karty graficznej. */
  const [sceneKey, setSceneKey] = useState(0);

  const move = useCallback((patch: Partial<YardPlacement>): void => {
    setPlacement((current) => ({ ...current, ...patch }));
  }, []);

  const showPhoto = useCallback((next: Photo, nextPlacement: YardPlacement): void => {
    setPhoto(next);
    setPlacement(nextPlacement);
    setLight(NEUTRAL_LIGHT);
    setMessage('');
  }, []);

  const selectSample = useCallback(
    async (id: string): Promise<void> => {
      const preset = SAMPLE_PRESETS.find((p) => p.id === id);
      if (!preset) return;
      const loadId = ++loadIdRef.current;
      setIsLoadingPhoto(false);
      try {
        const src = samplePhotoUrl(preset.id, assetsBase);
        const image = await loadSample(src);
        if (loadId !== loadIdRef.current) return;
        showPhoto({ id, src, image }, preset.placement);
      } catch {
        if (loadId !== loadIdRef.current) return;
        setMessage('Nie udało się wczytać przykładowego zdjęcia. Wgraj własne.');
      }
    },
    [showPhoto, assetsBase],
  );

  useEffect(() => {
    if (!uploadUrlRef.current) void selectSample(presetId);
  }, [presetId, selectSample]);

  useEffect(() => {
    if (photo?.id === OWN_PHOTO) ownPlacementRef.current = placement;
  }, [photo, placement]);

  // Po zamknięciu widoku trwające wczytywanie przepada, a zdjęcie klienta znika z pamięci.
  useEffect(
    () => () => {
      loadIdRef.current++;
      if (uploadUrlRef.current) URL.revokeObjectURL(uploadUrlRef.current);
      uploadUrlRef.current = null;
    },
    [],
  );

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    let overlay: YardOverlay;
    try {
      overlay = new YardOverlay(layer);
    } catch (error) {
      console.error('Nie udało się uruchomić WebGL.', error);
      setIsUnsupported(true);
      return;
    }
    overlayRef.current = overlay;
    setIsContextLost(false);
    const unwatch = watchContext(
      overlay.canvas,
      () => setIsContextLost(true),
      () => setSceneKey((key) => key + 1),
    );
    const observer = new ResizeObserver(() => overlay.resize(layer.clientWidth, layer.clientHeight));
    observer.observe(layer);
    return () => {
      observer.disconnect();
      unwatch();
      overlay.dispose();
      overlayRef.current = null;
    };
  }, [sceneKey]);

  useEffect(() => overlayRef.current?.setActive(isActive), [isActive, sceneKey]);
  useEffect(() => overlayRef.current?.setConfig(config), [config, sceneKey]);
  useEffect(() => overlayRef.current?.setPlacement(placement), [placement, sceneKey]);
  useEffect(() => overlayRef.current?.setShadow(hasShadow), [hasShadow, sceneKey]);

  const handleUpload = async (file: File | undefined): Promise<void> => {
    if (!file) return;
    const reason = rejectReason(file);
    if (reason) {
      setMessage(reason);
      return;
    }
    // Późniejszy wybór wygrywa, nawet gdy wcześniejsze, większe zdjęcie skończy się wczytywać po nim.
    const loadId = ++loadIdRef.current;
    setMessage('');
    setIsLoadingPhoto(true);
    let src: string | null = null;
    try {
      src = URL.createObjectURL(await shrinkPhoto(file));
      const image = await loadImage(src);
      if (loadId !== loadIdRef.current) {
        URL.revokeObjectURL(src);
        return;
      }
      if (uploadUrlRef.current) URL.revokeObjectURL(uploadUrlRef.current);
      uploadUrlRef.current = src;
      const next = { id: OWN_PHOTO, src, image };
      setOwnPhoto(next);
      showPhoto(next, DEFAULT_PLACEMENT);
      onOwnPhoto();
      pushDataLayer('yard_photo_upload', { width: image.naturalWidth, height: image.naturalHeight });
    } catch (error) {
      if (src) URL.revokeObjectURL(src);
      if (loadId !== loadIdRef.current) return;
      setMessage(error instanceof PhotoError ? error.message : 'Nie udało się wczytać zdjęcia. Spróbuj ponownie.');
    } finally {
      if (loadId === loadIdRef.current) setIsLoadingPhoto(false);
    }
  };

  /** Wraca do wgranego zdjęcia razem z ustawieniem garażu, które klient na nim zostawił. */
  const showOwnPhoto = (): void => {
    if (!ownPhoto || photo?.id === OWN_PHOTO) return;
    loadIdRef.current++;
    setIsLoadingPhoto(false);
    showPhoto(ownPhoto, ownPlacementRef.current);
  };

  /** Składa zdjęcie, garaż i podpis w jeden obraz. */
  const compose = (maxPixels = Infinity): HTMLCanvasElement | null => {
    const overlay = overlayRef.current;
    if (!photo || !overlay || overlay.isLost()) return null;
    const { naturalWidth, naturalHeight } = photo.image;
    const ratio = Math.min(
      1,
      MAX_PHOTO_SIDE / Math.max(naturalWidth, naturalHeight),
      Math.sqrt(maxPixels / (naturalWidth * naturalHeight)),
    );
    const width = Math.round(naturalWidth * ratio);
    const height = Math.round(naturalHeight * ratio);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(photo.image, 0, 0, width, height);

    const layer = overlay.exportLayer(width, height);
    const layerCtx = layer.getContext('2d');
    if (layerCtx) {
      const pixels = layerCtx.getImageData(0, 0, width, height);
      applyLightTransfer(pixels.data, lightTransfer(light));
      layerCtx.putImageData(pixels, 0, 0);
    }
    ctx.drawImage(layer, 0, 0);
    drawCaption(ctx, width, height);
    return canvas;
  };

  useImperativeHandle(ref, () => ({
    capture: () => {
      try {
        return compose(MAX_LEAD_PIXELS)?.toDataURL('image/png') ?? null;
      } catch {
        // Zdjęcie z innej domeny bez zgody CORS. Formularz dostanie wtedy widok 3D.
        return null;
      }
    },
  }));

  const handleDownload = async (): Promise<void> => {
    try {
      const canvas = compose();
      if (!canvas) {
        setMessage('Podgląd nie jest jeszcze gotowy. Spróbuj ponownie za chwilę.');
        return;
      }
      const method = await saveImage(canvas, 'garaz-na-dzialce.png');
      if (method === 'preview') setSavePreview(canvas.toDataURL('image/png'));
      pushDataLayer('yard_image_download', { sample: photo?.id, method });
    } catch {
      setMessage('Tego zdjęcia nie można zapisać do pliku. Wgraj własne zdjęcie działki.');
    }
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    if (!event.isPrimary) return;
    // Palec poza garażem przewija stronę. Mysz i rysik łapią garaż z każdego miejsca zdjęcia.
    if (event.pointerType === 'touch' && event.target !== gripRef.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { x: event.clientX, y: event.clientY, placement };
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    const drag = dragRef.current;
    if (!drag || !event.isPrimary) return;
    const rect = event.currentTarget.getBoundingClientRect();
    move({
      x: clampToPhoto(drag.placement.x + ((event.clientX - drag.x) / rect.width) * 2),
      y: clampToPhoto(drag.placement.y - ((event.clientY - drag.y) / rect.height) * 2),
    });
  };

  const handleKeyDown = (event: KeyboardEvent): void => {
    const step = event.shiftKey ? 0.08 : 0.02;
    const moves: Partial<Record<string, Partial<YardPlacement>>> = {
      ArrowLeft: { x: clampToPhoto(placement.x - step) },
      ArrowRight: { x: clampToPhoto(placement.x + step) },
      ArrowUp: { y: clampToPhoto(placement.y + step) },
      ArrowDown: { y: clampToPhoto(placement.y - step) },
    };
    const patch = moves[event.key];
    if (!patch) return;
    event.preventDefault();
    move(patch);
  };

  const { gain, offset } = lightTransfer(light);
  // Filtr SVG kosztuje osobny przebieg przy każdej klatce, więc neutralne światło go pomija.
  const isLightNeutral = light.brightness === 1 && light.contrast === 1 && light.warmth === 0;
  const aspect = photo ? photo.image.naturalWidth / photo.image.naturalHeight : 16 / 9;
  const grip = useMemo((): CSSProperties => {
    const { left, right, bottom, top } = garageBounds(config, placement, aspect);
    return {
      left: `${(left + 1) * 50}%`,
      top: `${(1 - top) * 50}%`,
      width: `${(right - left) * 50}%`,
      height: `${(top - bottom) * 50}%`,
    };
  }, [config, placement, aspect]);
  const changeLight = (patch: Partial<LightMatch>): void => {
    setLight((current) => ({ ...current, ...patch }));
  };

  const fileInput = (
    <input
      type="file"
      accept="image/*,.heic,.heif"
      onChange={(event) => {
        void handleUpload(event.currentTarget.files?.[0]);
        event.currentTarget.value = '';
      }}
    />
  );

  return (
    <div className="workspace">
      <section className="yard-main" aria-label="Garaż na zdjęciu działki">
        <div className="stage-area">
          <div
            className="stage"
            style={{ '--aspect': aspect } as CSSProperties}
            tabIndex={0}
            role="group"
            aria-label="Przeciągnij garaż po zdjęciu albo przesuń go strzałkami"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={() => (dragRef.current = null)}
            onPointerCancel={() => (dragRef.current = null)}
            onKeyDown={handleKeyDown}
          >
            {photo && <img src={photo.src} alt="Zdjęcie działki pod garaż" draggable={false} />}
            <div
              ref={layerRef}
              className="stage-layer"
              style={isLightNeutral ? undefined : { filter: `url(#${filterId})` }}
            />
            {!isUnsupported && <div ref={gripRef} className="stage-grip" style={grip} />}
            {(isLoadingPhoto || isContextLost) && (
              <p className="stage-status" role="status">
                {isLoadingPhoto ? 'Przygotowujemy zdjęcie...' : 'Wznawiamy podgląd garażu...'}
              </p>
            )}
          </div>
          <svg width="0" height="0" aria-hidden="true" className="sr-only">
            <filter id={filterId} colorInterpolationFilters="sRGB">
              <feComponentTransfer>
                <feFuncR type="linear" slope={gain[0]} intercept={offset} />
                <feFuncG type="linear" slope={gain[1]} intercept={offset} />
                <feFuncB type="linear" slope={gain[2]} intercept={offset} />
              </feComponentTransfer>
            </filter>
          </svg>
        </div>
        <div className="stage-foot">
          <p className="stage-hint">
            <MoveIcon />
            {isUnsupported
              ? 'Ta przeglądarka nie obsługuje WebGL, więc nie pokażemy garażu na zdjęciu.'
              : 'Przeciągnij garaż na miejsce. Skalę i kąt ustaw suwakami.'}
          </p>
          {message && (
            <p className="stage-message" role="alert">
              <span>{message}</span>
              <button type="button" className="icon-button" aria-label="Zamknij komunikat" onClick={() => setMessage('')}>
                <CloseIcon />
              </button>
            </p>
          )}
          <div className="cta-row">
            <button type="button" className="button" disabled={!photo || isUnsupported} onClick={() => void handleDownload()}>
              <DownloadIcon />
              <span>Pobierz obraz PNG</span>
            </button>
            <button type="button" className="button" onClick={onEdit}>
              <PencilIcon />
              <span>Zmień wymiary w 3D</span>
            </button>
          </div>
        </div>
      </section>

      <aside className="panel" aria-label="Ustawienia zdjęcia">
        <div className="panel-head">
          <h3>Garaż na zdjęciu działki</h3>
          <p>Zdjęcie przetwarzamy w przeglądarce - załączamy je dopiero, gdy wyślesz wycenę.</p>
        </div>
        <div className="panel-scroll">
          <div className="field">
            <span className="field-label">Zdjęcie działki</span>
            <div className="photos">
              {SAMPLE_PRESETS.map((preset, index) => (
                <button
                  key={preset.id}
                  type="button"
                  className="photo"
                  aria-pressed={photo?.id === preset.id}
                  onClick={() => {
                    void selectSample(preset.id);
                    pushDataLayer('yard_sample_select', { sample: preset.id });
                  }}
                >
                  <img src={samplePhotoUrl(preset.id, assetsBase)} alt="" width={1400} height={787} />
                  <span>{index === 0 ? 'Podjazd' : 'Trawnik'}</span>
                </button>
              ))}
              {ownPhoto ? (
                <button type="button" className="photo" aria-pressed={photo?.id === OWN_PHOTO} onClick={showOwnPhoto}>
                  <img src={ownPhoto.src} alt="" />
                  <span>Twoje zdjęcie</span>
                </button>
              ) : (
                <label className="photo">
                  {fileInput}
                  <UploadIcon />
                  <span>Wgraj własne zdjęcie</span>
                </label>
              )}
            </div>
            {ownPhoto && (
              <label className="button button-wide photo-change">
                {fileInput}
                <UploadIcon />
                <span>Zmień zdjęcie</span>
              </label>
            )}
          </div>
          <Slider
            label="Skala"
            value={Math.round(placement.scale * 100)}
            min={35}
            max={150}
            step={1}
            format={(v) => `${v}%`}
            onChange={(v) => move({ scale: v / 100 })}
          />
          <Slider
            label="Obrót poziomy"
            value={placement.rotation}
            min={-180}
            max={180}
            step={1}
            format={(v) => `${v}°`}
            onChange={(rotation) => move({ rotation })}
          />
          <Slider
            label="Wysokość kamery (perspektywa)"
            value={placement.cameraHeight}
            min={0.6}
            max={6}
            step={0.1}
            format={formatMeters}
            onChange={(cameraHeight) => move({ cameraHeight })}
          />
          <details className="light-group">
            <summary>
              <span>Dopasowanie światła</span>
              <ChevronIcon />
            </summary>
            <Slider
              label="Jasność"
              value={light.brightness}
              min={0.5}
              max={1.5}
              step={0.01}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={(brightness) => changeLight({ brightness })}
            />
            <Slider
              label="Kontrast"
              value={light.contrast}
              min={0.6}
              max={1.4}
              step={0.01}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={(contrast) => changeLight({ contrast })}
            />
            <Slider
              label="Ciepło barw"
              value={light.warmth}
              min={-1}
              max={1}
              step={0.05}
              format={(v) => formatDecimal(v, 2)}
              onChange={(warmth) => changeLight({ warmth })}
            />
          </details>
          <Toggle
            label="Cień kontaktowy"
            checked={hasShadow}
            onChange={setHasShadow}
          />
        </div>
        <div className="panel-foot">
          <p className="price-line">
            <small>{PRICE_CAPTIONS[priceMode]}</small>
            <strong>{formatPrice(price, priceMode)}</strong>
          </p>
          <button type="button" className="button button-primary button-wide" onClick={onRequestQuote}>
            Odbierz wycenę
          </button>
        </div>
      </aside>

      {savePreview && (
        <Modal title="Zapisz obraz" onClose={() => setSavePreview(null)}>
          <div className="stack">
            <p>Przytrzymaj obraz palcem i wybierz zapisanie do telefonu.</p>
            <img className="save-preview" src={savePreview} alt="Twój garaż na zdjęciu działki" />
          </div>
        </Modal>
      )}
    </div>
  );
}
