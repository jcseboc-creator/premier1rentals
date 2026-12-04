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

import { isDayDisabled } from '../../src/lib/booking/dates';

describe('calendar day picking (booked nights)', () => {
  const blocked = new Set(['2099-12-24', '2099-12-25', '2099-12-28']);
  it('blocks booked nights as a check-in', () => {
    expect(isDayDisabled('2099-12-24', blocked, null)).toBe(true);
    expect(isDayDisabled('2099-12-23', blocked, null)).toBe(false);
  });
  it('allows check-out on the day the next stay starts', () => {
    expect(isDayDisabled('2099-12-24', blocked, '2099-12-20')).toBe(false);
  });
  it('never lets a stay run through a booked night', () => {
    expect(isDayDisabled('2099-12-25', blocked, '2099-12-20')).toBe(true);
    expect(isDayDisabled('2099-12-27', blocked, '2099-12-20')).toBe(true);
  });
  it('keeps earlier days pickable so the guest can restart the range', () => {
    expect(isDayDisabled('2099-12-18', blocked, '2099-12-20')).toBe(false);
    expect(isDayDisabled('2099-12-24', blocked, '2099-12-26')).toBe(true);
  });
  it('allows any later check-out when no booked night follows the check-in', () => {
    expect(isDayDisabled('2100-01-15', blocked, '2099-12-29')).toBe(false);
  });
});
