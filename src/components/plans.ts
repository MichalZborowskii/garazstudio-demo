export type PlanId = 'start' | 'pro' | 'pro-ads';

export const PLAN_OPTIONS: readonly { value: PlanId; label: string }[] = [
  { value: 'start', label: 'Start - 299 zł netto/mies.' },
  { value: 'pro', label: 'Pro - 499 zł netto/mies.' },
  { value: 'pro-ads', label: 'Pro + prowadzenie Ads' },
];
