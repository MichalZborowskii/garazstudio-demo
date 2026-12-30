import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import type { Ref } from 'react';
import { pushDataLayer } from '../engine/analytics';
import { calculatePrice, toLeadPrice } from '../engine/pricing';
import { validateAndNormalizeConfig } from '../engine/rules';
import { buildShareUrl, decodeConfigFromQuery } from '../engine/shareLink';
import { applyTenantFeatures } from '../engine/tenantConfig';
import type { TenantConfig } from '../engine/tenantConfig';
import { DEFAULT_CONFIG } from '../engine/types';
import type { GarageConfig, LeadPayload, SamplePreset } from '../engine/types';
import { accentStyle } from './accent';
import { ConfigPanel } from './ConfigPanel';
import { GarageViewport3D } from './GarageViewport3D';
import type { ViewportHandle } from './GarageViewport3D';
import { LeadFunnelModal } from './LeadFunnelModal';
import type { LeadIntent } from './LeadFunnelModal';
import { LeadOutputPreview } from './LeadOutputPreview';
import { ModeSwitch } from './ModeSwitch';
import type { Mode } from './ModeSwitch';
import type { Snapshot } from './snapshot';
import { YardVisualizer } from './YardVisualizer';
import type { YardHandle } from './YardVisualizer';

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
    if (next === 'yard') setIsYardMounted(true);
    pushDataLayer('tab_view', { tab: next });
  }, []);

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

  return (
    <div style={accentStyle(tenant)}>
      <div ref={toolRef}>
        <ModeSwitch mode={mode} hasYard={features.yardMatch} hasOutput={showLeadPreview} onChange={changeMode} />
        <div className="frame">
          <div className="workspace" hidden={mode !== 'configurator'}>
            <GarageViewport3D
              ref={viewportRef}
              isActive={mode === 'configurator'}
              config={config}
              viewKey={viewKey}
              features={features}
              getShareUrl={getProjectUrl}
              onGroundChange={(groundStyle) => changeConfig({ groundStyle })}
            />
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
