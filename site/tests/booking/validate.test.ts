import { describe, it, expect } from 'vitest';
import { validateRequest } from '../../src/lib/booking/validate';

const ctx = { maxGuests: 10, today: '2026-12-05' };
const valid = {
  listingId: 'L1', checkIn: '2026-12-20', checkOut: '2026-12-23', guests: 4,
  firstName: '  Ana ', lastName: 'Lee', email: 'ana@example.com', phone: '(760) 555-1234',
  message: 'Celebrating a birthday', smsConsent: true, termsAccepted: true, turnstileToken: 'tok',
};

describe('validateRequest', () => {
  it('accepts a valid body and trims strings', () => {
    const r = validateRequest(valid, ctx);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.firstName).toBe('Ana');
  });
  const bad: [string, Record<string, unknown>, string][] = [
    ['checkout before checkin', { checkOut: '2026-12-20' }, 'checkOut'],
    ['checkin in the past', { checkIn: '2026-12-01' }, 'checkIn'],
    ['zero guests', { guests: 0 }, 'guests'],
    ['too many guests', { guests: 11 }, 'guests'],
    ['bad email', { email: 'a@b' }, 'email'],
    ['short phone', { phone: '555-1234' }, 'phone'],
    ['missing first name', { firstName: '  ' }, 'firstName'],
    ['missing bot check', { turnstileToken: '' }, 'turnstileToken'],
    ['terms not accepted', { termsAccepted: false }, 'termsAccepted'],
    ['malformed date', { checkIn: '2026-13-01' }, 'checkIn'],
  ];
  it.each(bad)('rejects %s', (_name, patch, field) => {
    const r = validateRequest({ ...valid, ...patch }, ctx);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[field]).toBeTruthy();
  });
  it('rejects non-object input', () => {
    expect(validateRequest(null, ctx).ok).toBe(false);
  });
});

import { normalizeUpsellIds, normalizeCoupon as keepCaseCoupon } from '../../src/lib/booking/validate';
describe('extras input', () => {
  it('normalizeUpsellIds drops junk, dedupes and caps at 5', () => {
    expect(normalizeUpsellIds(['a', 'a', 'b c', 7, '<x>', 'c', 'd', 'e', 'f', 'g'])).toEqual(['a', 'c', 'd', 'e', 'f']);
    expect(normalizeUpsellIds('a')).toEqual([]);
    expect(normalizeUpsellIds(undefined)).toEqual([]);
  });
  it('normalizeCoupon keeps case', () => {
    expect(keepCaseCoupon(' LACoFD15off ')).toBe('LACoFD15off');
  });
});
