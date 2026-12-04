import { describe, it, expect } from 'vitest';
import { isIsoDate, nightsBetween, todayIn, blockedDates, addDays } from '../../src/lib/booking/dates';

describe('dates', () => {
  it('counts nights from plain date strings', () => {
    expect(nightsBetween('2026-12-20', '2026-12-23')).toBe(3);
    expect(nightsBetween('2027-03-13', '2027-03-15')).toBe(2); // DST change
    expect(nightsBetween('2026-12-30', '2027-01-02')).toBe(3); // year boundary
  });
  it('validates ISO dates strictly', () => {
    expect(isIsoDate('2026-12-20')).toBe(true);
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isIsoDate('12/20/2026')).toBe(false);
  });
  it('gives the listing-local date regardless of server timezone', () => {
    // 07:30 UTC on Dec 21 is still Dec 20 in Los Angeles
    expect(todayIn('America/Los_Angeles', new Date('2026-12-21T07:30:00Z'))).toBe('2026-12-20');
  });
  it('adds days across month ends', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
  });
  it('lists unavailable days', () => {
    expect(blockedDates([
      { date: '2026-12-20', available: true, minNights: 2 },
      { date: '2026-12-21', available: false, minNights: 2 },
    ])).toEqual(['2026-12-21']);
  });
});
