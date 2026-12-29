import type { ReactElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';

/** Rysuje element Reacta poza stroną i oddaje gotowy węzeł. `react-dom/server` dołożyłby ponad 100 KB. */
export function renderDetached<T>(element: ReactElement, read: (container: HTMLElement) => T): T {
  const container = document.createElement('div');
  const root = createRoot(container);
  try {
    flushSync(() => root.render(element));
    return read(container);
  } finally {
    root.unmount();
  }
}
