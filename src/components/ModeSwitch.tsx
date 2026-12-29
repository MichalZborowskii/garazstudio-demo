import type { ReactNode } from 'react';

export type Mode = 'configurator' | 'yard';

const MODES: readonly { id: Mode; label: ReactNode }[] = [
  { id: 'configurator', label: '1. Konfigurator 3D' },
  {
    id: 'yard',
    label: (
      <>
        2. Przymierz na <span className="wide-only">swoim </span>zdjęciu
      </>
    ),
  },
];

interface ModeSwitchProps {
  mode: Mode;
  onChange: (mode: Mode) => void;
}

export function ModeSwitch({ mode, onChange }: ModeSwitchProps) {
  return (
    <div className="mode-switch" role="group" aria-label="Tryb pracy">
      {MODES.map(({ id, label }) => (
        <button key={id} type="button" aria-pressed={id === mode} onClick={() => onChange(id)}>
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}
