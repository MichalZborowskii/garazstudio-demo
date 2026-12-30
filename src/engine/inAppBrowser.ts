/** Przeglądarki wbudowane w aplikacje. Druk i pobieranie plików w nich nie działa i nie zgłasza błędu. */
const IN_APP = /FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|BytedanceWebview|\bLine\//;

export function isInAppBrowser(userAgent: string = globalThis.navigator?.userAgent ?? ''): boolean {
  return IN_APP.test(userAgent);
}
