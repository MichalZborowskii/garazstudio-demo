import { START_MONTHLY_NET, START_SETUP_NET } from '../components/plans';

export const ROI_LIMITS = {
  visits: { min: 300, max: 5000, step: 100, initial: 1200 },
  margin: { min: 1000, max: 6000, step: 250, initial: 2500 },
} as const;

/** Wzrost konwersji o 30%, z 1,5% do 1,95%, to 45 dodatkowych zapytań na 10 000 wejść. */
const EXTRA_INQUIRIES_PER_10000 = 45;
const CLOSE_RATE_PERCENT = 15;

/** Pełny koszt pakietu Start w pierwszym roku: 12 abonamentów i wdrożenie. */
export const FIRST_YEAR_NET = START_MONTHLY_NET * 12 + START_SETUP_NET;

export interface RoiEstimate {
  /** Dodatkowe zapytania w miesiącu, z dokładnością do 0,1. */
  extraInquiries: number;
  /** Liczony z `extraInquiries` po zaokrągleniu, więc klient może go sprawdzić na kalkulatorze. */
  extraProfit: number;
  /** Ile dodatkowych garaży pokrywa koszt pierwszego roku. */
  garagesToPayBack: number;
}

/** Mnożenie na liczbach całkowitych, żeby zaokrąglenie nie zależało od błędów ułamków. */
export function estimateRoi(visits: number, margin: number): RoiEstimate {
  const inquiryTenths = Math.round((visits * EXTRA_INQUIRIES_PER_10000) / 1000);
  return {
    extraInquiries: inquiryTenths / 10,
    extraProfit: Math.round((inquiryTenths * CLOSE_RATE_PERCENT * margin) / 1000),
    garagesToPayBack: Math.ceil(FIRST_YEAR_NET / margin),
  };
}
