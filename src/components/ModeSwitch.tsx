import { Tabs } from './ui';

export type Mode = 'configurator' | 'yard' | 'output';

const MODES: readonly { value: Mode; label: string }[] = [
  { value: 'configurator', label: 'Konfigurator 3D' },
  { value: 'yard', label: 'Przymiarka na zdjęciu' },
  { value: 'output', label: 'Co dostaje handlowiec' },
];

interface ModeSwitchProps {
  mode: Mode;
  hasYard: boolean;
  hasOutput: boolean;
  onChange: (mode: Mode) => void;
}

export function ModeSwitch({ mode, hasYard, hasOutput, onChange }: ModeSwitchProps) {
  const isAvailable: Record<Mode, boolean> = { configurator: true, yard: hasYard, output: hasOutput };
  const options = MODES.filter(({ value }) => isAvailable[value]).map(({ value, label }, index) => ({
    value,
    label: `${index + 1}. ${label}`,
  }));
  if (options.length < 2) return null;
  return <Tabs className="mode-switch" label="Widok konfiguratora" value={mode} options={options} onChange={onChange} />;
}
