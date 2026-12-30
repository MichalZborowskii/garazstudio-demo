import { GateIcon } from './Icons';

/** Zajmuje miejsce podglądu 3D do czasu pobrania silnika. Ma jego rozmiar, więc strona nie skacze. */
export function ViewportLoading() {
  return (
    <section className="viewport" aria-label="Podgląd garażu">
      <div className="viewport-status" role="status">
        <GateIcon />
        <p>Ładowanie podglądu 3D...</p>
      </div>
    </section>
  );
}
