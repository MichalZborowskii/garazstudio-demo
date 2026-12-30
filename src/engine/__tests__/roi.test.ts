import { describe, expect, it } from 'vitest';
import { FIRST_YEAR_NET, ROI_LIMITS, estimateRoi } from '../roi';

describe('kalkulator zwrotu', () => {
  it('liczy wartości startowe', () => {
    expect(estimateRoi(ROI_LIMITS.visits.initial, ROI_LIMITS.margin.initial)).toEqual({
      extraInquiries: 5.4,
      extraProfit: 2025,
      garagesToPayBack: 2,
    });
  });

  it('wzrost konwersji to dokładnie 30% z bazy 1,5%', () => {
    expect(estimateRoi(1000, 1000).extraInquiries).toBe(4.5);
    expect(4.5 / (1000 * 0.015)).toBeCloseTo(0.3);
  });

  it('koszt pierwszego roku obejmuje abonament i wdrożenie', () => {
    expect(FIRST_YEAR_NET).toBe(4278);
    expect(estimateRoi(300, 1000).garagesToPayBack).toBe(5);
    expect(estimateRoi(300, 6000).garagesToPayBack).toBe(1);
  });

  it('zysk zgadza się z pokazaną liczbą zapytań w całym zakresie suwaków', () => {
    const { visits, margin } = ROI_LIMITS;
    for (let v = visits.min; v <= visits.max; v += visits.step) {
      for (let m = margin.min; m <= margin.max; m += margin.step) {
        const { extraInquiries, extraProfit, garagesToPayBack } = estimateRoi(v, m);
        expect(Math.abs(extraInquiries - v * 0.0045)).toBeLessThanOrEqual(0.05 + 1e-9);
        expect(Math.abs(extraProfit - extraInquiries * 0.15 * m)).toBeLessThanOrEqual(0.5 + 1e-6);
        expect(garagesToPayBack * m).toBeGreaterThanOrEqual(FIRST_YEAR_NET);
        expect((garagesToPayBack - 1) * m).toBeLessThan(FIRST_YEAR_NET);
      }
    }
  });
});
