/** Dłuższy bok zdjęcia po wgraniu. Tyle samo ma eksport do PNG, więc większy plik nic by nie dał. */
export const MAX_PHOTO_SIDE = 1600;
const MAX_UPLOAD_MB = 50;
const JPEG_QUALITY = 0.88;

const HEIC_MESSAGE = 'Format HEIC nie jest obsługiwany przez przeglądarkę - wybierz zdjęcie JPG, PNG lub WebP.';
const UNREADABLE_MESSAGE = 'Przeglądarka nie odczytała tego zdjęcia. Zapisz je jako JPG i spróbuj ponownie.';

/** Błąd z gotowym komunikatem po polsku. */
export class PhotoError extends Error {}

type FileInfo = Pick<File, 'name' | 'type' | 'size'>;

/** Część telefonów podaje HEIC bez typu MIME, dlatego liczy się też rozszerzenie. */
export const isHeic = ({ name, type }: Pick<File, 'name' | 'type'>): boolean =>
  /^image\/hei[cf]/i.test(type) || /\.hei[cf]$/i.test(name);

/** Komunikat, gdy pliku nie warto nawet otwierać. Plik bez typu MIME dostaje szansę, bo bywa zdjęciem. */
export function rejectReason(file: FileInfo): string | null {
  const isUnknown = file.type === '' || file.type === 'application/octet-stream';
  if (!isUnknown && !file.type.startsWith('image/')) return 'To nie jest zdjęcie. Wybierz plik JPG, PNG lub WebP.';
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return `Zdjęcie jest za duże. Limit to ${MAX_UPLOAD_MB} MB.`;
  return null;
}

export function fitInside(width: number, height: number, maxSide: number): { width: number; height: number } {
  const ratio = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * ratio)), height: Math.max(1, Math.round(height * ratio)) };
}

export function loadImage(src: string, crossOrigin: string | null = null): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = crossOrigin;
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Nie udało się wczytać zdjęcia.'));
    image.src = src;
  });
}

export function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Nie udało się zapisać obrazu.'))), type, quality);
  });
}

/**
 * Zmniejsza zdjęcie do `MAX_PHOTO_SIDE` i oddaje samą kopię. Zdjęcie 48 MP po rozpakowaniu zajmuje ok. 195 MB,
 * więc oryginał nie może zostać w stanie strony. Kopia nie ma też danych EXIF, np. położenia działki.
 */
export async function shrinkPhoto(file: File): Promise<Blob> {
  const source = URL.createObjectURL(file);
  let image: HTMLImageElement | null = null;
  try {
    // Element <img> obraca zdjęcie według EXIF i pozwala przeglądarce rozpakować od razu mniejszy obraz.
    image = await loadImage(source);
    const { width, height } = fitInside(image.naturalWidth, image.naturalHeight, MAX_PHOTO_SIDE);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Przeglądarka nie udostępnia canvas 2D.');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, width, height);
    const blob = await canvasToBlob(canvas, 'image/jpeg', JPEG_QUALITY);
    // Safari trzyma bufor canvasu do czasu sprzątania pamięci. Zerowy rozmiar zwalnia go od razu.
    canvas.width = canvas.height = 0;
    return blob;
  } catch {
    // Safari odczytuje HEIC, więc komunikat o formacie pokazujemy dopiero po nieudanej próbie.
    throw new PhotoError(isHeic(file) ? HEIC_MESSAGE : UNREADABLE_MESSAGE);
  } finally {
    if (image) image.src = '';
    URL.revokeObjectURL(source);
  }
}
