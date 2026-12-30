import { createElement } from 'react';
import { PrintSheetContent } from '../components/PrintSheet';
import type { PrintSheetProps } from '../components/PrintSheet';
import printStyles from '../print.css?inline';
import { isInAppBrowser } from './inAppBrowser';
import { renderDetached } from './renderMarkup';

export const PRINT_BLOCKED_MESSAGE =
  'Drukowanie PDF nie działa wewnątrz aplikacji (Facebook/Instagram). Otwórz stronę w Chrome lub Safari.';

/** Wolne logo albo zdjęcie nie blokuje druku dłużej niż tyle. */
const LOAD_TIMEOUT = 5000;
/** Safari nie zawsze zgłasza koniec druku. Ramka znika wtedy po tym czasie. */
const CLEANUP_TIMEOUT = 5 * 60 * 1000;

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function buildPrintDocument(title: string, body: string, styles: string): string {
  return `<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>${styles}</style></head><body>${body}</body></html>`;
}

/**
 * Drukuje samą kartę projektu z osobnego dokumentu w ukrytej ramce.
 * Dzięki temu na wydruk nie trafia nagłówek, stopka ani styl strony producenta.
 * Oddaje false, gdy przeglądarka wbudowana w aplikację nie umie drukować. Pokaż wtedy `PRINT_BLOCKED_MESSAGE`.
 */
export function printProjectCard(props: PrintSheetProps): boolean {
  if (isInAppBrowser()) return false;
  const body = renderDetached(createElement(PrintSheetContent, props), (container) => container.innerHTML);
  const iframe = document.createElement('iframe');
  iframe.title = 'Karta konfiguracji do druku';
  iframe.tabIndex = -1;
  iframe.setAttribute('aria-hidden', 'true');
  // Ramka ma wymiar A4, bo przy zerowym rozmiarze albo `display: none` część przeglądarek drukuje pustą stronę.
  iframe.style.cssText =
    'position:fixed;left:-10000px;top:0;width:794px;height:1123px;border:0;opacity:0;pointer-events:none';
  iframe.srcdoc = buildPrintDocument(`Karta garażu ${props.lead.lead_id}`, body, printStyles);

  let hasPrinted = false;
  const print = (): void => {
    if (hasPrinted) return;
    hasPrinted = true;
    window.clearTimeout(loadTimer);
    const target = iframe.contentWindow;
    if (!target) {
      iframe.remove();
      return;
    }
    const cleanupTimer = window.setTimeout(() => iframe.remove(), CLEANUP_TIMEOUT);
    target.addEventListener('afterprint', () => {
      window.clearTimeout(cleanupTimer);
      // Usunięcie ramki w trakcie zdarzenia potrafi zamknąć podgląd druku.
      window.setTimeout(() => iframe.remove(), 500);
    });
    target.focus();
    target.print();
  };
  // Zdarzenie `load` ramki czeka na wszystkie obrazy w jej dokumencie.
  iframe.addEventListener('load', print);
  const loadTimer = window.setTimeout(print, LOAD_TIMEOUT);
  document.body.append(iframe);
  return true;
}
