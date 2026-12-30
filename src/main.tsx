import '@fontsource-variable/inter/wght.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { pushDataLayer } from './engine/analytics';
import './fonts.css';
import './styles.css';

const container = document.getElementById('root');
if (!container) throw new Error('Brak elementu #root w index.html.');

pushDataLayer('configurator_view');
createRoot(container).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
