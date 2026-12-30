import { describe, expect, it } from 'vitest';
import { isInAppBrowser } from '../inAppBrowser';
import { MAX_PHOTO_SIDE, fitInside, isHeic, rejectReason } from '../photoUpload';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';

describe('przeglądarka wbudowana w aplikację', () => {
  it.each([
    ['Facebook', `${IPHONE} Mobile/22B83 [FBAN/FBIOS;FBAV/490.0.0.30.110]`],
    ['Instagram', `${IPHONE} Mobile/22B83 Instagram 356.0.0.30.96 (iPhone16,1; iOS 18_1)`],
    ['TikTok', `${IPHONE} Mobile/22B83 musical_ly_36.5.0 BytedanceWebview/d8a21c6`],
    ['Line', `${IPHONE} Mobile/22B83 Safari Line/14.18.0`],
  ])('rozpoznaje %s', (_name, userAgent) => {
    expect(isInAppBrowser(userAgent)).toBe(true);
  });

  it.each([
    ['Safari', `${IPHONE} Version/18.1 Mobile/15E148 Safari/604.1`],
    ['Chrome', 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'],
    ['brak danych', ''],
  ])('nie blokuje: %s', (_name, userAgent) => {
    expect(isInAppBrowser(userAgent)).toBe(false);
  });
});

describe('wgrywanie zdjęcia działki', () => {
  const file = (name: string, type: string, megabytes = 1) => ({ name, type, size: megabytes * 1024 * 1024 });

  it('zmniejsza zdjęcie 48 MP do limitu, a małego nie powiększa', () => {
    expect(fitInside(8064, 6048, MAX_PHOTO_SIDE)).toEqual({ width: 1600, height: 1200 });
    expect(fitInside(6048, 8064, MAX_PHOTO_SIDE)).toEqual({ width: 1200, height: 1600 });
    expect(fitInside(800, 600, MAX_PHOTO_SIDE)).toEqual({ width: 800, height: 600 });
    expect(fitInside(20000, 3, MAX_PHOTO_SIDE)).toEqual({ width: 1600, height: 1 });
  });

  it('rozpoznaje HEIC po typie i po rozszerzeniu', () => {
    expect(isHeic(file('IMG_0001.HEIC', ''))).toBe(true);
    expect(isHeic(file('dzialka.heif', 'application/octet-stream'))).toBe(true);
    expect(isHeic(file('zdjecie', 'image/heic'))).toBe(true);
    expect(isHeic(file('heic.jpg', 'image/jpeg'))).toBe(false);
  });

  it('odrzuca inne pliki i za duże zdjęcia, a plikowi bez typu daje szansę', () => {
    expect(rejectReason(file('oferta.pdf', 'application/pdf'))).toContain('To nie jest zdjęcie');
    expect(rejectReason(file('dzialka.jpg', 'image/jpeg', 80))).toContain('za duże');
    expect(rejectReason(file('dzialka.jpg', 'image/jpeg', 30))).toBeNull();
    expect(rejectReason(file('IMG_0001.HEIC', ''))).toBeNull();
  });
});
