import { isInAppBrowser } from './inAppBrowser';
import { canvasToBlob } from './photoUpload';

/** `preview` oznacza, że plik nie trafił do telefonu i trzeba pokazać obraz do przytrzymania palcem. */
export type SaveResult = 'shared' | 'downloaded' | 'preview';

const isTouch = (): boolean => window.matchMedia('(pointer: coarse)').matches;

/**
 * Zapisuje obraz PNG. Na telefonie otwiera systemowe okno udostępniania, bo w przeglądarkach wbudowanych
 * w aplikacje zwykłe pobieranie nic nie robi. Na komputerze zawsze pobiera plik.
 */
export async function saveImage(canvas: HTMLCanvasElement, fileName: string): Promise<SaveResult> {
  const blob = await canvasToBlob(canvas, 'image/png');
  const file = new File([blob], fileName, { type: 'image/png' });
  if ((isTouch() || isInAppBrowser()) && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (error) {
      // Zamknięte okno udostępniania: zostawiamy drugą drogę do zapisania obrazu.
      if (error instanceof DOMException && error.name === 'AbortError') return 'preview';
    }
  }
  if (isInAppBrowser()) return 'preview';
  downloadBlob(blob, fileName);
  return 'downloaded';
}

function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // Safari czyta plik dopiero po kliknięciu, więc adres musi chwilę żyć.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
