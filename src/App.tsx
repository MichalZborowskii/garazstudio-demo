import { useRef, useState } from 'react';
import { accentStyle } from './components/accent';
import { B2BInquiryModal } from './components/B2BInquiryModal';
import { ConfiguratorApp } from './components/ConfiguratorApp';
import type { ConfiguratorHandle } from './components/ConfiguratorApp';
import { ExamplesSection } from './components/ExamplesSection';
import { FaqSection } from './components/FaqSection';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { ImplementationSection } from './components/ImplementationSection';
import { MetricsSection } from './components/MetricsSection';
import type { PlanId } from './components/plans';
import { PricingSection } from './components/PricingSection';
import { RoiCalculatorSection } from './components/RoiCalculatorSection';
import { SectionHead } from './components/SectionHead';
import { TrustSection } from './components/TrustSection';
import { DEFAULT_TENANT } from './engine/tenantConfig';
import type { TenantConfig } from './engine/tenantConfig';

interface AppProps {
  /** Ustawienia producenta pokazywane w demo. */
  tenant?: TenantConfig;
}

/** Strona sprzedażowa B2B z działającym konfiguratorem w środku. */
export function App({ tenant = DEFAULT_TENANT }: AppProps) {
  const [inquiryPlan, setInquiryPlan] = useState<PlanId | null>(null);
  const configuratorRef = useRef<ConfiguratorHandle>(null);
  /** Strona obiecuje cenę od 299 zł, więc ogólne przyciski otwierają pakiet Start. */
  const orderDefault = (): void => setInquiryPlan('start');

  return (
    <div style={accentStyle(tenant)}>
      <Header onOrder={orderDefault} />
      <main>
        <Hero onStartDemo={() => configuratorRef.current?.showConfigurator()} onOrder={orderDefault} />
        <MetricsSection />
        <section id="demo" className="section section-paper">
          <div className="container">
            <SectionHead
              kicker="DEMO NA ŻYWO"
              title="Przetestuj to, co zobaczy Twój klient"
              lead="Ustaw dowolny garaż, przymierz go na zdjęciu działki, a potem sprawdź, jak gotowe zapytanie trafia do Twojego handlowca."
            />
            <ConfiguratorApp ref={configuratorRef} tenant={tenant} showLeadPreview onOrderB2B={orderDefault} />
          </div>
        </section>
        <ImplementationSection onOrder={orderDefault} />
        <ExamplesSection tenant={tenant} onLoadPreset={(preset) => configuratorRef.current?.loadPreset(preset)} />
        <RoiCalculatorSection onOrder={orderDefault} />
        <TrustSection />
        <PricingSection onSelect={setInquiryPlan} />
        <FaqSection />
      </main>
      <Footer onOrder={orderDefault} />
      {inquiryPlan !== null && <B2BInquiryModal initialPlan={inquiryPlan} onClose={() => setInquiryPlan(null)} />}
    </div>
  );
}
