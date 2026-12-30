import { START_MONTHLY_NET } from '../components/plans';

export const ROI_LIMITS = {
  visits: { min: 300, max: 5000, step: 100, initial: 1200 },
  margin: { min: 1000, max: 6000, step: 250, initial: 2500 },
} as const;

/** Wzrost konwersji z 1,5% do 2,0% to 5 dodatkowych zapytań na 1000 wejść. */
const EXTRA_INQUIRIES_PER_1000 = 5;
const CLOSE_RATE_PERCENT = 15;

export interface RoiEstimate {
  extraInquiries: number;
  extraProfit: number;
  /** Ile razy dodatkowy zysk pokrywa abonament Start, w dół do 0,1. Null, gdy go nie przekracza. */
  returnMultiple: number | null;
  /** Na ile pełnych miesięcy abonamentu Start starcza zysk z jednego garażu. */
  monthsPerGarage: number;
}

/** Mnożenie na liczbach całkowitych, żeby zaokrąglenie nie zależało od błędów ułamków. */
export function estimateRoi(visits: number, margin: number): RoiEstimate {
  const extraProfit = Math.round((visits * EXTRA_INQUIRIES_PER_1000 * CLOSE_RATE_PERCENT * margin) / 100_000);
  return {
    extraInquiries: Math.round((visits * EXTRA_INQUIRIES_PER_1000) / 1000),
    extraProfit,
    returnMultiple:
      extraProfit > START_MONTHLY_NET ? Math.floor((extraProfit * 10) / START_MONTHLY_NET) / 10 : null,
    monthsPerGarage: Math.max(1, Math.floor(margin / START_MONTHLY_NET)),
  };
}
