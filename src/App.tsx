import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ConfigPanel } from './components/ConfigPanel';
import { ExamplesSection } from './components/ExamplesSection';
import { FinalCta, Footer } from './components/Footer';
import { GarageViewport3D } from './components/GarageViewport3D';
import type { ViewportHandle } from './components/GarageViewport3D';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { FaqSection, QuoteSection, StepsSection } from './components/InfoSections';
import { LeadFunnelModal } from './components/LeadFunnelModal';
import type { LeadIntent } from './components/LeadFunnelModal';
import { MarketerDrawer } from './components/MarketerDrawer';
import { ModeSwitch } from './components/ModeSwitch';
import type { Mode } from './components/ModeSwitch';
import { SectionHead } from './components/SectionHead';
import { YardVisualizer } from './components/YardVisualizer';
import { getEvents, pushDataLayer, subscribeEvents } from './engine/analytics';
import { calculatePrice } from './engine/pricing';
import { validateAndNormalizeConfig } from './engine/rules';
import { DEFAULT_CONFIG } from './engine/types';
import type { GarageConfig, LeadPayload, SamplePreset } from './engine/types';

export function App() {
  const [{ config, issues }, setResult] = useState(() => validateAndNormalizeConfig(DEFAULT_CONFIG));
  const [mode, setMode] = useState<Mode>('configurator');
  const [viewKey, setViewKey] = useState(0);
  const [presetId, setPresetId] = useState<SamplePreset['id']>('yard-1');
  const [isYardMounted, setIsYardMounted] = useState(false);
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [isMarketerOpen, setIsMarketerOpen] = useState(false);
  const [hasYardPhoto, setHasYardPhoto] = useState(false);
  const [intent, setIntent] = useState<LeadIntent>({ timing: 'months1to3', siteStatus: 'planned' });
  const [lead, setLead] = useState<LeadPayload | null>(null);
  const viewportRef = useRef<ViewportHandle>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const events = useSyncExternalStore(subscribeEvents, getEvents);

  const price = useMemo(() => calculatePrice(config), [config]);

  const changeConfig = useCallback((patch: Partial<GarageConfig>): void => {
    setResult((current) => validateAndNormalizeConfig({ ...current.config, ...patch }));
  }, []);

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
        price_low: price.rangeLow,
        price_high: price.rangeHigh,
      });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [config, price]);

  const changeMode = useCallback((next: Mode): void => {
    setMode(next);
    if (next === 'yard') setIsYardMounted(true);
    pushDataLayer('tab_view', { tab: next });
  }, []);

  /** Przewija po renderze, gdy obie wersje ramy mają już docelową wysokość. */
  const scrollToConfigurator = (): void => {
    requestAnimationFrame(() => sectionRef.current?.scrollIntoView());
  };

  /** Przyciski w panelu leżą pod podglądem. Na telefonie po zmianie trybu trzeba wrócić na górę ramy. */
  const switchFromPanel = (next: Mode): void => {
    changeMode(next);
    if ((sectionRef.current?.getBoundingClientRect().top ?? 0) < -window.innerHeight / 2) scrollToConfigurator();
  };

  const loadPreset = (preset: SamplePreset): void => {
    setResult(validateAndNormalizeConfig(preset.config));
    setViewKey((key) => key + 1);
    setPresetId(preset.id);
    pushDataLayer('preset_load', { preset: preset.id });
    changeMode('configurator');
    scrollToConfigurator();
  };

  const openFunnel = (source: Mode): void => {
    setSnapshot(viewportRef.current?.captureSnapshot() ?? '');
    pushDataLayer('lead_form_open', { source, price_low: price.rangeLow, price_high: price.rangeHigh });
  };

  return (
    <>
      <Header onModeChange={changeMode} />
      <main>
        <Hero onModeChange={changeMode} />
        <section id="konfigurator" ref={sectionRef} className="container section section-tool">
          <SectionHead title="Konfigurator garażu" />
          <ModeSwitch mode={mode} onChange={changeMode} />
          <div className="frame">
            <div className="workspace" hidden={mode !== 'configurator'}>
              <GarageViewport3D
                ref={viewportRef}
                isActive={mode === 'configurator'}
                config={config}
                viewKey={viewKey}
                onGroundChange={(groundStyle) => changeConfig({ groundStyle })}
              />
              <ConfigPanel
                config={config}
                issues={issues}
                price={price}
                onChange={changeConfig}
                onShowYard={() => switchFromPanel('yard')}
                onRequestQuote={() => openFunnel('configurator')}
              />
            </div>
            {isYardMounted && (
              <div hidden={mode !== 'yard'}>
                <YardVisualizer
                  isActive={mode === 'yard'}
                  config={config}
                  price={price}
                  presetId={presetId}
                  onOwnPhoto={() => setHasYardPhoto(true)}
                  onEdit={() => switchFromPanel('configurator')}
                  onRequestQuote={() => openFunnel('yard')}
                />
              </div>
            )}
          </div>
        </section>
        <StepsSection />
        <ExamplesSection onLoadPreset={loadPreset} />
        <QuoteSection />
        <FaqSection />
        <FinalCta onModeChange={changeMode} />
      </main>
      <Footer onModeChange={changeMode} onOpenMarketer={() => setIsMarketerOpen(true)} />

      {snapshot !== null && (
        <LeadFunnelModal
          config={config}
          price={price}
          snapshot={snapshot}
          hasYardPhoto={hasYardPhoto}
          intent={intent}
          onIntentChange={setIntent}
          onVoivodeshipChange={(voivodeship) => changeConfig({ voivodeship })}
          onLead={setLead}
          onClose={() => setSnapshot(null)}
        />
      )}
      {isMarketerOpen && (
        <MarketerDrawer
          config={config}
          price={price}
          intent={intent}
          hasYardPhoto={hasYardPhoto}
          lead={lead}
          events={events}
          onClose={() => setIsMarketerOpen(false)}
        />
      )}
    </>
  );
}
