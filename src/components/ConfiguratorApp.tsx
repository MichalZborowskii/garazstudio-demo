import { Suspense, lazy, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import type { Ref } from 'react';
import { pushDataLayer } from '../engine/analytics';
import { calculatePrice, toLeadPrice } from '../engine/pricing';
import { validateAndNormalizeConfig } from '../engine/rules';
import { SHARE_PARAM, buildShareUrl, decodeConfigFromQuery } from '../engine/shareLink';
import { applyTenantFeatures } from '../engine/tenantConfig';
import type { TenantConfig } from '../engine/tenantConfig';
import { DEFAULT_CONFIG } from '../engine/types';
import type { GarageConfig, LeadPayload, SamplePreset } from '../engine/types';
import { accentStyle } from './accent';
import { ConfigPanel } from './ConfigPanel';
import { ErrorBoundary } from './ErrorBoundary';
import { FloorPlan2D } from './FloorPlan2D';
import type { ViewportHandle } from './GarageViewport3D';
import { LeadFunnelModal } from './LeadFunnelModal';
import type { LeadIntent } from './LeadFunnelModal';
import { LeadOutputPreview } from './LeadOutputPreview';
import { ModeSwitch } from './ModeSwitch';
import type { Mode } from './ModeSwitch';
import type { Snapshot } from './snapshot';
import { ViewportLoading } from './ViewportLoading';
import type { YardHandle } from './YardVisualizer';

/** Na słabym łączu pierwsze pobranie bywa zerwane, więc ponawiamy je raz, zanim pokażemy rzut 2D. */
const withRetry = <T,>(load: () => Promise<T>): Promise<T> =>
  load().catch(() => new Promise<void>((resolve) => window.setTimeout(resolve, 1500)).then(load));

const loadViewport = () => import('./GarageViewport3D');
const loadYard = () => import('./YardVisualizer');
/** Three.js pobieramy dopiero przy konfiguratorze. Zwykły import wciągnąłby go do startu strony. */
const GarageViewport3D = lazy(() => withRetry(loadViewport).then((module) => ({ default: module.GarageViewport3D })));
const YardVisualizer = lazy(() => withRetry(loadYard).then((module) => ({ default: module.YardVisualizer })));

/** Tyle przed wejściem konfiguratora na ekran zaczynamy pobierać silnik 3D. */
const LOAD_MARGIN = '600px 0px';

export interface ConfiguratorHandle {
  /** Wczytuje gotowy układ i przewija stronę do konfiguratora. */
  loadPreset(preset: SamplePreset): void;
  showConfigurator(): void;
}

interface ConfiguratorAppProps {
  ref?: Ref<ConfiguratorHandle>;
  /** Ustawienia producenta: cennik, tryb ceny, nazwa firmy i dostępne funkcje. */
  tenant: TenantConfig;
  /** Folder z podfolderem `samples/`. Ma pierwszeństwo przed `tenant.assetsBase`. */
  assetsBase?: string | undefined;
  /** Zakładka z mailem i danymi dla handlowca. Tylko na stronie sprzedażowej. */
  showLeadPreview?: boolean;
  /** Otwiera zapytanie producenta o wdrożenie. Tylko na stronie sprzedażowej, nigdy w widgecie. */
  onOrderB2B?: (() => void) | undefined;
}

/** Cały konfigurator: widok 3D, przymiarka, rzut 2D i formularz wyceny. Ten sam na stronie demo i u producenta. */
export function ConfiguratorApp({
  ref,
  tenant,
  assetsBase = tenant.assetsBase,
  showLeadPreview = false,
  onOrderB2B,
}: ConfiguratorAppProps) {
  const { features, priceMode } = tenant;
  const [sharedConfig] = useState(() => (features.shareLink ? decodeConfigFromQuery(window.location.search) : null));
  const normalize = useCallback(
    (next: GarageConfig) => validateAndNormalizeConfig(applyTenantFeatures(next, tenant)),
    [tenant],
  );
  const [{ config, issues }, setResult] = useState(() => normalize(sharedConfig ?? DEFAULT_CONFIG));
  const [mode, setMode] = useState<Mode>('configurator');
  /** Link do projektu prowadzi prosto do modelu, więc nie czeka na przewinięcie strony. */
  const [is3DRequested, setIs3DRequested] = useState(
    () => new URLSearchParams(window.location.search).has(SHARE_PARAM) || !('IntersectionObserver' in window),
  );
  const [viewKey, setViewKey] = useState(0);
  const [presetId, setPresetId] = useState<SamplePreset['id']>('yard-1');
  const [isYardMounted, setIsYardMounted] = useState(false);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [leadSnapshot, setLeadSnapshot] = useState<Snapshot | null>(null);
  const [hasYardPhoto, setHasYardPhoto] = useState(false);
  const [intent, setIntent] = useState<LeadIntent>({ timing: 'months1to3', siteStatus: 'planned' });
  const [lead, setLead] = useState<LeadPayload | null>(null);
  const viewportRef = useRef<ViewportHandle>(null);
  const yardRef = useRef<YardHandle>(null);
  const toolRef = useRef<HTMLDivElement>(null);

  const price = useMemo(() => calculatePrice(config, tenant), [config, tenant]);
  // Zdarzenia widzi każdy odwiedzający, więc przy ukrytej cenie kwoty są w nich puste.
  const eventPrice = useMemo(() => {
    const { range_low, range_high } = toLeadPrice(price, priceMode);
    return { price_low: range_low, price_high: range_high };
  }, [price, priceMode]);
  const getProjectUrl = (): string => buildShareUrl(config, window.location.href);
  const projectUrl = features.shareLink ? getProjectUrl() : null;

  const changeConfig = useCallback((patch: Partial<GarageConfig>): void => {
    setResult((current) => normalize({ ...current.config, ...patch }));
  }, [normalize]);

  // Suwak zmienia wartość wiele razy na sekundę. Do GTM trafia dopiero stan końcowy.
  const reportedConfig = useRef(config);
  useEffect(() => {
    if (reportedConfig.current === config) return;
    const timer = window.setTimeout(() => {
      const previous = reportedConfig.current;
      const changed = (Object.keys(config) as (keyof GarageConfig)[]).filter((key) => config[key] !== previous[key]);
      reportedConfig.current = config;
      if (changed.length === 0) return;
      pushDataLayer('configurator_change', {
        fields: changed,
        size: `${config.width}x${config.length}`,
        ...eventPrice,
      });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [config, eventPrice]);

  const changeMode = useCallback((next: Mode): void => {
    setMode(next);
    setIs3DRequested(true);
    if (next === 'yard') setIsYardMounted(true);
    pushDataLayer('tab_view', { tab: next });
  }, []);

  useEffect(() => {
    const tool = toolRef.current;
    if (is3DRequested || !tool) return;
    const observer = new IntersectionObserver(
      ([entry]) => entry?.isIntersecting && setIs3DRequested(true),
      { rootMargin: LOAD_MARGIN },
    );
    observer.observe(tool.closest('#demo') ?? tool);
    return () => observer.disconnect();
  }, [is3DRequested]);

  // Przymiarka to mały plik obok silnika 3D. Pobrana z góry otwiera się bez czekania. Błąd obsłuży `lazy`.
  useEffect(() => {
    if (is3DRequested && features.yardMatch) void loadViewport().then(loadYard).catch(() => undefined);
  }, [is3DRequested, features.yardMatch]);

  /** Przewija po renderze, gdy ramy zakładek mają już docelową wysokość. */
  const scrollToTool = (): void => {
    requestAnimationFrame(() => toolRef.current?.scrollIntoView());
  };

  // Link do projektu prowadzi od razu do konfiguratora, a nie na górę strony.
  useEffect(() => {
    if (!sharedConfig) return;
    pushDataLayer('share_link_open', { size: `${sharedConfig.width}x${sharedConfig.length}` });
    scrollToTool();
  }, [sharedConfig]);

  /** Przyciski w panelu leżą pod podglądem. Na telefonie po zmianie trybu trzeba wrócić na górę ramy. */
  const switchFromPanel = (next: Mode): void => {
    changeMode(next);
    if ((toolRef.current?.getBoundingClientRect().top ?? 0) < -window.innerHeight / 2) scrollToTool();
  };

  useImperativeHandle(ref, () => ({
    loadPreset: (preset) => {
      setResult(normalize(preset.config));
      setViewKey((key) => key + 1);
      setPresetId(preset.id);
      pushDataLayer('preset_load', { preset: preset.id });
      changeMode('configurator');
      scrollToTool();
    },
    showConfigurator: () => changeMode('configurator'),
  }), [normalize, changeMode]);

  const captureViewport = (): Snapshot => ({ url: viewportRef.current?.captureSnapshot() ?? '', isYard: false });

  const openFunnel = (source: Mode): void => {
    const yardUrl = source === 'yard' ? yardRef.current?.capture() : null;
    setSnapshot(yardUrl ? { url: yardUrl, isYard: true } : captureViewport());
    pushDataLayer('lead_form_open', { source, ...eventPrice });
  };

  const showOutput = (): void => {
    setSnapshot(null);
    changeMode('output');
    scrollToTool();
  };

  /** Gdy silnik 3D się nie pobierze albo zawiedzie, cena i formularz działają dalej obok rzutu 2D. */
  const planFallback = (
    <section className="viewport is-plan" aria-label="Rzut 2D garażu">
      <div className="viewport-plan" tabIndex={0} role="region" aria-label="Rzut 2D garażu">
        <p className="notice">Nie udało się uruchomić podglądu 3D. Odśwież stronę, żeby spróbować ponownie.</p>
        {features.floorPlan2d && <FloorPlan2D config={config} />}
      </div>
    </section>
  );

  return (
    <div style={accentStyle(tenant)}>
      <div ref={toolRef}>
        <ModeSwitch mode={mode} hasYard={features.yardMatch} hasOutput={showLeadPreview} onChange={changeMode} />
        <div className="frame">
          <div className="workspace" hidden={mode !== 'configurator'}>
            <ErrorBoundary fallback={planFallback}>
              <Suspense fallback={<ViewportLoading />}>
                {is3DRequested ? (
                  <GarageViewport3D
                    ref={viewportRef}
                    isActive={mode === 'configurator'}
                    config={config}
                    viewKey={viewKey}
                    features={features}
                    getShareUrl={getProjectUrl}
                    onGroundChange={(groundStyle) => changeConfig({ groundStyle })}
                  />
                ) : (
                  <ViewportLoading />
                )}
              </Suspense>
            </ErrorBoundary>
            <ConfigPanel
              config={config}
              issues={issues}
              price={price}
              tenant={tenant}
              isDemo={showLeadPreview}
              onChange={changeConfig}
              onShowYard={() => switchFromPanel('yard')}
              onRequestQuote={() => openFunnel('configurator')}
            />
          </div>
          {isYardMounted && (
            <div hidden={mode !== 'yard'}>
              <ErrorBoundary fallback={<div className="workspace">{planFallback}</div>}>
                <Suspense
                  fallback={
                    <div className="workspace">
                      <ViewportLoading />
                    </div>
                  }
                >
                  <YardVisualizer
                    ref={yardRef}
                    isActive={mode === 'yard'}
                    config={config}
                    price={price}
                    priceMode={priceMode}
                    presetId={presetId}
                    assetsBase={assetsBase}
                    onOwnPhoto={() => setHasYardPhoto(true)}
                    onEdit={() => switchFromPanel('configurator')}
                    onRequestQuote={() => openFunnel('yard')}
                  />
                </Suspense>
              </ErrorBoundary>
            </div>
          )}
          {showLeadPreview && mode === 'output' && (
            <LeadOutputPreview
              config={config}
              price={price}
              tenant={tenant}
              projectUrl={projectUrl}
              lead={lead}
              leadSnapshot={leadSnapshot}
              onCapture={captureViewport}
              onOpenForm={() => openFunnel('output')}
              onOrderB2B={onOrderB2B}
            />
          )}
        </div>
      </div>

      {snapshot !== null && (
        <LeadFunnelModal
          config={config}
          price={price}
          tenant={tenant}
          projectUrl={projectUrl}
          snapshot={snapshot}
          hasYardPhoto={hasYardPhoto}
          intent={intent}
          onIntentChange={setIntent}
          onVoivodeshipChange={(voivodeship) => changeConfig({ voivodeship })}
          onLead={(sent) => {
            setLead(sent);
            setLeadSnapshot(snapshot);
          }}
          onShowOutput={showLeadPreview ? showOutput : undefined}
          onOrderB2B={
            onOrderB2B &&
            (() => {
              setSnapshot(null);
              onOrderB2B();
            })
          }
          onClose={() => setSnapshot(null)}
        />
      )}
    </div>
  );
}
