import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { B2BInquiryModal } from './components/B2BInquiryModal';
import { ConfigPanel } from './components/ConfigPanel';
import { ExamplesSection } from './components/ExamplesSection';
import { FaqSection } from './components/FaqSection';
import { Footer } from './components/Footer';
import { GarageViewport3D } from './components/GarageViewport3D';
import type { ViewportHandle } from './components/GarageViewport3D';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { ImplementationSection } from './components/ImplementationSection';
import { LeadFunnelModal } from './components/LeadFunnelModal';
import type { LeadIntent } from './components/LeadFunnelModal';
import { LeadOutputPreview } from './components/LeadOutputPreview';
import { ModeSwitch } from './components/ModeSwitch';
import type { Mode } from './components/ModeSwitch';
import type { PlanId } from './components/plans';
import { PricingSection } from './components/PricingSection';
import { SectionHead } from './components/SectionHead';
import { YardVisualizer } from './components/YardVisualizer';
import { pushDataLayer } from './engine/analytics';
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
  const [inquiryPlan, setInquiryPlan] = useState<PlanId | null>(null);
  const [hasYardPhoto, setHasYardPhoto] = useState(false);
  const [intent, setIntent] = useState<LeadIntent>({ timing: 'months1to3', siteStatus: 'planned' });
  const [lead, setLead] = useState<LeadPayload | null>(null);
  const viewportRef = useRef<ViewportHandle>(null);
  const toolRef = useRef<HTMLDivElement>(null);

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

  /** Przewija po renderze, gdy ramy zakładek mają już docelową wysokość. */
  const scrollToTool = (): void => {
    requestAnimationFrame(() => toolRef.current?.scrollIntoView());
  };

  /** Przyciski w panelu leżą pod podglądem. Na telefonie po zmianie trybu trzeba wrócić na górę ramy. */
  const switchFromPanel = (next: Mode): void => {
    changeMode(next);
    if ((toolRef.current?.getBoundingClientRect().top ?? 0) < -window.innerHeight / 2) scrollToTool();
  };

  const loadPreset = (preset: SamplePreset): void => {
    setResult(validateAndNormalizeConfig(preset.config));
    setViewKey((key) => key + 1);
    setPresetId(preset.id);
    pushDataLayer('preset_load', { preset: preset.id });
    changeMode('configurator');
    scrollToTool();
  };

  const openFunnel = (source: Mode): void => {
    setSnapshot(viewportRef.current?.captureSnapshot() ?? '');
    pushDataLayer('lead_form_open', { source, price_low: price.rangeLow, price_high: price.rangeHigh });
  };

  const showOutput = (): void => {
    setSnapshot(null);
    changeMode('output');
    scrollToTool();
  };

  const orderDefault = (): void => setInquiryPlan('pro');

  return (
    <>
      <Header onOrder={orderDefault} />
      <main>
        <Hero onStartDemo={() => changeMode('configurator')} />
        <section id="demo" className="section section-paper">
          <div className="container">
            <SectionHead
              kicker="01 / DEMO NA ŻYWO"
              title="Przetestuj to, co zobaczy Twój klient"
              lead="Ustaw dowolny garaż, przymierz go na zdjęciu działki, a potem sprawdź, jak gotowe zapytanie trafia do Twojego handlowca."
            />
            <div ref={toolRef}>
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
                {mode === 'output' && (
                  <LeadOutputPreview
                    config={config}
                    price={price}
                    lead={lead}
                    onOpenForm={() => openFunnel('output')}
                  />
                )}
              </div>
            </div>
          </div>
        </section>
        <ImplementationSection />
        <ExamplesSection onLoadPreset={loadPreset} />
        <PricingSection onSelect={setInquiryPlan} />
        <FaqSection />
      </main>
      <Footer onOrder={orderDefault} />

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
          onShowOutput={showOutput}
          onClose={() => setSnapshot(null)}
        />
      )}
      {inquiryPlan !== null && <B2BInquiryModal initialPlan={inquiryPlan} onClose={() => setInquiryPlan(null)} />}
    </>
  );
}
