import { describe, expect, it } from 'vitest';
import { ROI_LIMITS, estimateRoi } from '../roi';

describe('kalkulator zwrotu', () => {
  it('liczy wartości startowe', () => {
    expect(estimateRoi(ROI_LIMITS.visits.initial, ROI_LIMITS.margin.initial)).toEqual({
      extraInquiries: 6,
      extraProfit: 2250,
      returnMultiple: 7.5,
      monthsPerGarage: 8,
    });
  });

  it('nie obiecuje zwrotu, gdy zysk nie przekracza abonamentu', () => {
    expect(estimateRoi(300, 1000)).toEqual({
      extraInquiries: 2,
      extraProfit: 225,
      returnMultiple: null,
      monthsPerGarage: 3,
    });
  });

  it('zgadza się ze wzorem z założeń w całym zakresie suwaków', () => {
    const { visits, margin } = ROI_LIMITS;
    for (let v = visits.min; v <= visits.max; v += visits.step) {
      for (let m = margin.min; m <= margin.max; m += margin.step) {
        const { extraProfit, returnMultiple } = estimateRoi(v, m);
        expect(Math.abs(extraProfit - v * 0.005 * 0.15 * m)).toBeLessThanOrEqual(0.5 + 1e-6);
        expect(returnMultiple === null).toBe(extraProfit <= 299);
      }
    }
  });
});
