import { useId, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent } from 'react';

interface BeforeAfterSliderProps {
  beforeSrc: string;
  afterSrc: string;
  subject: string;
}

export function BeforeAfterSlider({ beforeSrc, afterSrc, subject }: BeforeAfterSliderProps) {
  const [position, setPosition] = useState(50);
  const [failed, setFailed] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const id = useId();

  const moveTo = (event: PointerEvent): void => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPosition(Math.min(100, Math.max(0, ((event.clientX - rect.left) / rect.width) * 100)));
  };

  if (failed) {
    return <p className="compare-missing">Nie udało się wczytać zdjęć tego przykładu.</p>;
  }

  return (
    <div className="compare" style={{ '--position': `${position}%` } as CSSProperties}>
      <div
        ref={frameRef}
        className="compare-frame"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          moveTo(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) moveTo(event);
        }}
      >
        <img
          src={afterSrc}
          alt={`Po: ${subject}`}
          width={1400}
          height={787}
          loading="lazy"
          draggable={false}
          onError={() => setFailed(true)}
        />
        <img
          className="compare-before"
          src={beforeSrc}
          alt={`Przed: ${subject}`}
          width={1400}
          height={787}
          loading="lazy"
          draggable={false}
          onError={() => setFailed(true)}
        />
        <span className="compare-handle" aria-hidden="true" />
      </div>
      <div className="compare-control">
        <span>Przed</span>
        <label className="sr-only" htmlFor={id}>
          Porównanie przed i po: {subject}
        </label>
        <input
          id={id}
          className="slider"
          type="range"
          min={0}
          max={100}
          value={Math.round(position)}
          aria-valuetext={`Widoczne ${Math.round(position)}% zdjęcia przed`}
          style={{ '--fill': `${position}%` } as CSSProperties}
          onChange={(event) => setPosition(event.currentTarget.valueAsNumber)}
        />
        <span>Po</span>
      </div>
    </div>
  );
}
