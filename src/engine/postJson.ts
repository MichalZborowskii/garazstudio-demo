/** Mail na serwerze i zdjęcie 3D wysyłane z telefonu potrafią zająć kilkanaście sekund. */
const TIMEOUT = 45_000;

export class SubmitError extends Error {
  /** 0 oznacza brak odpowiedzi: zerwane połączenie, blokada CORS albo upływ czasu. */
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'SubmitError';
    this.status = status;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** Komunikat naszej wtyczki pokazujemy wprost. Obce odpowiedzi bywają po angielsku albo techniczne. */
function errorMessage(status: number, body: unknown): string {
  if (isRecord(body) && typeof body.message === 'string' && String(body.code).startsWith('garazstudio_')) {
    return body.message;
  }
  if (status === 403) return 'Strona była otwarta zbyt długo. Odśwież ją i wyślij zapytanie jeszcze raz.';
  if (status === 429) return 'Z tego połączenia przyszło już dużo zapytań. Spróbuj ponownie za godzinę albo zadzwoń.';
  return 'Serwer nie przyjął zapytania. Spróbuj ponownie za chwilę.';
}

/** Wysyła JSON i rzuca `SubmitError` z gotowym komunikatem po polsku. */
export async function postJson(url: string, body: unknown, headers: Record<string, string> = {}): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT),
    });
  } catch {
    throw new SubmitError('Nie udało się połączyć z serwerem. Sprawdź internet i spróbuj ponownie.', 0);
  }
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok || (isRecord(data) && data.ok === false)) {
    throw new SubmitError(errorMessage(response.status, data), response.status);
  }
  return data;
}
