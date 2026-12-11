import { describe, it, expect } from 'vitest';
import { summarize, formatMoney } from '../../src/lib/booking/price';
import { guestMessageFor } from '../../src/lib/booking/messages';

const quote = {
  id: 'Q1', ratePlanId: 'RP1', checkIn: '2026-12-20', checkOut: '2026-12-23', nights: 3, guests: 4, currency: 'USD',
  lines: [{ label: 'Accommodation fare', amount: 1050 }, { label: 'Cleaning fee', amount: 150 }, { label: 'Taxes', amount: 45 }],
  total: 1245,
};

describe('price', () => {
  it('formats whole dollars without cents', () => {
    expect(formatMoney(1245, 'USD')).toBe('$1,245');
    expect(formatMoney(99.5, 'USD')).toBe('$99.50');
  });
  it('turns Guesty tax codes into plain words', () => {
    const s = summarize({ ...quote, lines: [
      { label: 'Accommodation fare', amount: 1222 },
      { label: 'TBID', amount: 15.67 },
      { label: 'TRANSIENT_OCCUPANCY_TAX', amount: 180.2 },
      { label: 'LOCAL_SALES_TAX', amount: 10 },
    ] });
    expect(s.lines.map((l) => l.label)).toEqual(['Accommodation fare', 'Tourism district assessment', 'Occupancy tax', 'Local sales tax']);
  });
  it('summarizes a quote', () => {
    const s = summarize(quote);
    expect(s.total).toBe('$1,245');
    expect(s.perNightLabel).toBe('$350 avg × 3 nights');
    expect(s.lines).toHaveLength(3);
  });
});

describe('guest messages', () => {
  it('explains each rejection plainly', () => {
    expect(guestMessageFor('MIN_NIGHTS', { minNights: 3 })).toContain('3-night minimum');
    expect(guestMessageFor('DATES_TAKEN')).toContain('just booked');
    expect(guestMessageFor('TOO_MANY_GUESTS', { maxGuests: 10 })).toContain('up to 10 guests');
    expect(guestMessageFor('UNAVAILABLE')).not.toMatch(/error|code|5\d\d/i);
  });
});
