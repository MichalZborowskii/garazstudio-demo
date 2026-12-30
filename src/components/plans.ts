export type PlanId = 'start' | 'pro' | 'pro-ads';

/** Abonament netto pakietu Start. Od niego liczy zwrot kalkulator na stronie. */
export const START_MONTHLY_NET = 299;
/** Jednorazowe wdrożenie netto pakietu Start. */
export const START_SETUP_NET = 690;

export const PLAN_OPTIONS: readonly { value: PlanId; label: string }[] = [
  { value: 'start', label: `Start - ${START_MONTHLY_NET} zł netto/mies.` },
  { value: 'pro', label: 'Pro - 499 zł netto/mies.' },
  { value: 'pro-ads', label: 'Konfigurator + Klienci z Ads' },
];

export const PLAN_SETUP: Record<PlanId, string> = {
  start: `wdrożenie ${START_SETUP_NET} zł netto`,
  pro: 'wdrożenie 1 190 zł netto',
  'pro-ads': 'wycena indywidualna',
};
