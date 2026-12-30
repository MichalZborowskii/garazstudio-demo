/** Obraz garażu w formularzu, w zapytaniu i na karcie do druku. Pusty adres oznacza brak obrazu. */
export interface Snapshot {
  url: string;
  /** Przymiarka na zdjęciu działki zamiast widoku 3D. Może być pionowa, więc nie wolno jej przycinać. */
  isYard: boolean;
}
