import { useEffect, useId, useRef } from 'react';
import type { CSSProperties, InputHTMLAttributes, ReactNode } from 'react';
import { CloseIcon } from './Icons';

export interface Option<T extends string | number> {
  value: T;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
}

interface ChoiceProps<T extends string | number> {
  legend: string;
  hideLegend?: boolean;
  value: T | null;
  options: readonly Option<T>[];
  onChange: (value: T) => void;
  variant?: 'segment' | 'tile';
  columns?: number;
  className?: string;
}

/** Grupa wyboru oparta na natywnych polach radio, więc działa z klawiatury i czytnikiem. */
export function Choice<T extends string | number>({
  legend,
  hideLegend = false,
  value,
  options,
  onChange,
  variant = 'segment',
  columns = options.length,
  className = '',
}: ChoiceProps<T>) {
  const name = useId();
  return (
    <fieldset className="field">
      <legend className={hideLegend ? 'sr-only' : 'field-label'}>{legend}</legend>
      <div className={`choice choice-${variant} ${className}`} style={{ '--columns': columns } as CSSProperties}>
        {options.map((option) => (
          <label key={option.value} className="choice-item">
            <input
              type="radio"
              name={name}
              checked={option.value === value}
              disabled={option.disabled}
              onChange={() => onChange(option.value)}
            />
            <span className="choice-face">
              {option.icon}
              <span>{option.label}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

interface TabsProps<T extends string> {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  className: string;
}

/** Równe przyciski w jednym rzędzie, które przełączają widok. */
export function Tabs<T extends string>({ label, value, options, onChange, className }: TabsProps<T>) {
  return (
    <div
      className={`tabs ${className}`}
      style={{ '--columns': options.length } as CSSProperties}
      role="group"
      aria-label={label}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'onChange'> {
  label: string;
  error?: string | undefined;
  onValue: (value: string) => void;
}

export function TextField({ label, error, onValue, ...input }: TextFieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onValue(event.currentTarget.value)}
        {...input}
      />
      {error && (
        <p className="error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
}

export function Slider({ label, value, min, max, step, format, onChange }: SliderProps) {
  const id = useId();
  const fill = max > min ? ((value - min) / (max - min)) * 100 : 100;
  return (
    <div className="field">
      <div className="slider-head">
        <label className="field-label" htmlFor={id}>
          {label}
        </label>
        <output htmlFor={id}>{format(value)}</output>
      </div>
      <input
        id={id}
        className="slider"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={format(value)}
        disabled={max <= min}
        style={{ '--fill': `${fill}%` } as CSSProperties}
        onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
      />
    </div>
  );
}

interface ToggleProps {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function Toggle({ label, hint, checked, onChange }: ToggleProps) {
  return (
    <label className="toggle">
      <span className="toggle-text">
        <span>{label}</span>
        {hint && <small>{hint}</small>}
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.currentTarget.checked)} />
      <span className="toggle-track" aria-hidden="true" />
    </label>
  );
}

interface ModalProps {
  title: string;
  onClose: () => void;
  className?: string;
  /** Kliknięcie tła zamyka okno. Wyłącz przy formularzach, żeby nie zgubić danych. */
  closeOnBackdrop?: boolean;
  children: ReactNode;
}

/** Natywny <dialog>: blokuje tło, trzyma fokus w środku i zamyka się klawiszem Escape. */
export function Modal({ title, onClose, className = '', closeOnBackdrop = true, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    // Wewnątrz Shadow DOM `document.activeElement` wskazuje cały widget, a nie kliknięty przycisk.
    const opener = (dialog.getRootNode() as Document | ShadowRoot).activeElement;
    if (!dialog.open) dialog.showModal();
    const page = document.documentElement.style;
    const overflow = page.overflow;
    page.overflow = 'hidden';
    return () => {
      dialog.close();
      page.overflow = overflow;
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={`modal ${className}`}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onPointerDown={(event) => {
        if (closeOnBackdrop && event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal-body">
        <div className="modal-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="icon-button" aria-label="Zamknij" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
