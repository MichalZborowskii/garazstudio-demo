export type PlanId = 'start' | 'pro' | 'pro-ads';

export const PLAN_OPTIONS: readonly { value: PlanId; label: string }[] = [
  { value: 'start', label: 'Start - 299 zł netto/mies.' },
  { value: 'pro', label: 'Pro - 499 zł netto/mies.' },
  { value: 'pro-ads', label: 'Konfigurator + Klienci z Ads' },
];

export const PLAN_SETUP: Record<PlanId, string> = {
  start: 'wdrożenie 690 zł netto',
  pro: 'wdrożenie 1 190 zł netto',
  'pro-ads': 'wycena indywidualna',
};
