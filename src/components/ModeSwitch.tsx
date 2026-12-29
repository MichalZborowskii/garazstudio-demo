import { Tabs } from './ui';

export type Mode = 'configurator' | 'yard' | 'output';

const MODES: readonly { value: Mode; label: string }[] = [
  { value: 'configurator', label: '1. Konfigurator 3D' },
  { value: 'yard', label: '2. Przymiarka na zdjęciu' },
  { value: 'output', label: '3. Co dostaje handlowiec' },
];

interface ModeSwitchProps {
  mode: Mode;
  onChange: (mode: Mode) => void;
}

export function ModeSwitch({ mode, onChange }: ModeSwitchProps) {
  return <Tabs className="mode-switch" label="Część demo" value={mode} options={MODES} onChange={onChange} />;
}
