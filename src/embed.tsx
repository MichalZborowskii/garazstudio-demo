import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ConfiguratorApp } from './components/ConfiguratorApp';
import { installFonts } from './embedFonts';
import { pushDataLayer } from './engine/analytics';
import { mergeTenantSources, readDataset } from './engine/embedOptions';
import type { MountOptions, RawTenantConfig } from './engine/embedOptions';
import { APP_CLASS, CONTAINER_CLASS } from './engine/shadowCss';
import { resolveTenantConfig } from './engine/tenantConfig';
import type { TenantConfig } from './engine/tenantConfig';
import styles from './styles.css?inline';

interface MountHandle {
  unmount(): void;
}

declare global {
  interface Window {
    /** Ustawienia wspólne dla wszystkich konfiguratorów na stronie. */
    GarazStudioConfig?: RawTenantConfig;
    /** Ustawienia osobno dla każdego identyfikatora producenta. */
    GarazStudioConfigs?: Record<string, RawTenantConfig>;
    GarazStudio?: { mount(element: HTMLElement, options?: MountOptions): MountHandle };
  }
}

/** Folder, z którego przeglądarka pobrała ten plik. Obok leży `samples/`. Działa tylko w chwili startu skryptu. */
const SCRIPT_FOLDER =
  document.currentScript instanceof HTMLScriptElement && document.currentScript.src
    ? new URL('.', document.currentScript.src).href
    : undefined;

async function loadTenant(options: MountOptions): Promise<TenantConfig> {
  let remote: RawTenantConfig | undefined;
  if (options.configUrl) {
    const response = await fetch(options.configUrl);
    if (!response.ok) throw new Error(`Plik ustawień zwrócił kod ${response.status}.`);
    remote = (await response.json()) as RawTenantConfig;
  }
  const own = options.tenant ? window.GarazStudioConfigs?.[options.tenant] : undefined;
  const merged = mergeTenantSources(
    [{ assetsBase: SCRIPT_FOLDER } as RawTenantConfig, remote, window.GarazStudioConfig, own, options.config],
    options,
    document.baseURI,
  );
  const tenant = resolveTenantConfig(merged);
  if (!tenant.leadEndpoint) {
    console.warn('GarażStudio: brak data-lead-endpoint. Formularz działa pokazowo i nie wysyła zapytań.');
  }
  return tenant;
}

/** Czeka na ustawienia producenta. Bez nich nie pokazuje konfiguratora, bo ceny byłyby przykładowe. */
function EmbedRoot({ options }: { options: MountOptions }) {
  const [tenant, setTenant] = useState<TenantConfig | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    setHasFailed(false);
    loadTenant(options).then(
      (loaded) => isCurrent && setTenant(loaded),
      (error: unknown) => {
        console.error('GarażStudio: nie udało się wczytać ustawień producenta.', error);
        if (isCurrent) setHasFailed(true);
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [options, attempt]);

  if (tenant) return <ConfiguratorApp tenant={tenant} showLeadPreview={options.showLeadPreview ?? false} />;
  return (
    <div className="embed-status" role="status">
      {hasFailed ? (
        <>
          <p>Nie udało się wczytać cennika. Sprawdź połączenie i spróbuj ponownie.</p>
          <button type="button" className="button" onClick={() => setAttempt((count) => count + 1)}>
            Spróbuj ponownie
          </button>
        </>
      ) : (
        <p>Ładowanie konfiguratora...</p>
      )}
    </div>
  );
}

const mounted = new WeakMap<HTMLElement, MountHandle>();

/** Opcje z kodu mają pierwszeństwo przed atrybutami `data-*`. Drugie wywołanie na tym samym elemencie nic nie zmienia. */
function mount(element: HTMLElement, options: MountOptions = {}): MountHandle {
  const existing = mounted.get(element);
  if (existing) return existing;

  installFonts();
  const given = Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined));
  const settings: MountOptions = { ...readDataset(element.dataset), ...given };
  const shadow = element.shadowRoot ?? element.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = styles;
  // Dwa poziomy: zapytania o szerokość kolumny nie mogą zmieniać elementu, który same mierzą.
  const container = document.createElement('div');
  container.className = CONTAINER_CLASS;
  container.lang = 'pl';
  const app = document.createElement('div');
  app.className = APP_CLASS;
  container.append(app);
  shadow.replaceChildren(style, container);

  // React i okna <dialog> żyją w środku Shadow DOM. Nic nie trafia do `document.body` poza ramką druku.
  const root = createRoot(app);
  root.render(
    <StrictMode>
      <EmbedRoot options={settings} />
    </StrictMode>,
  );
  pushDataLayer('configurator_view');

  const handle: MountHandle = {
    unmount: () => {
      root.unmount();
      shadow.replaceChildren();
      mounted.delete(element);
    },
  };
  mounted.set(element, handle);
  return handle;
}

function mountAll(): void {
  for (const element of document.querySelectorAll<HTMLElement>('[data-garazstudio]')) {
    try {
      mount(element);
    } catch (error) {
      console.error('GarażStudio: nie udało się uruchomić konfiguratora.', error);
    }
  }
}

window.GarazStudio = { mount };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountAll, { once: true });
else mountAll();
