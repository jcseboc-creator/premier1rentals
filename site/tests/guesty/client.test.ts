import { describe, it, expect, vi, beforeEach } from 'vitest';
import { listListings, getCalendar, createQuote, createInquiry } from '../../src/lib/guesty/client';
import { _resetTokenMemo } from '../../src/lib/guesty/token';
import { GuestyError } from '../../src/lib/guesty/types';
import { memoryKV } from './kv';
import listings from '../fixtures/guesty/listings.json';
import calendar from '../fixtures/guesty/calendar.json';
import quote from '../fixtures/guesty/quote.json';
import inquiry from '../fixtures/guesty/inquiry.json';

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
const tokenRes = () => json({ access_token: 'new-token', expires_in: 86400 });
const env = () => ({
  GUESTY_CLIENT_ID: 'id', GUESTY_CLIENT_SECRET: 'secret',
  GUESTY_KV: memoryKV({ 'guesty:token': JSON.stringify({ token: 'cached', expiresAt: Date.now() + 3_600_000 }) }),
});
const input = { listingId: 'L1', checkIn: '2026-12-20', checkOut: '2026-12-23', guests: 4 };
const callsTo = (fn: ReturnType<typeof vi.fn>, part: string) =>
  fn.mock.calls.filter(([u]) => String(u).includes(part));

beforeEach(() => _resetTokenMemo());

describe('createQuote', () => {
  it('sends localized dates and guest count with bearer token', async () => {
    const fetchFn = vi.fn(async () => json(quote));
    await createQuote(env(), input, fetchFn);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://booking.guesty.com/api/reservations/quotes');
    expect(JSON.parse(String(init.body))).toMatchObject({
      listingId: 'L1', checkInDateLocalized: '2026-12-20', checkOutDateLocalized: '2026-12-23', guestsCount: 4,
    });
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer cached');
  });

  it('normalizes nights, lines and total', async () => {
    const q = await createQuote(env(), input, vi.fn(async () => json(quote)));
    expect(q).toMatchObject({ id: 'Q1', ratePlanId: 'RP1', nights: 3, total: 1245, currency: 'USD', checkIn: '2026-12-20' });
    expect(q.lines).toHaveLength(3);
    expect(q.lines[1]).toEqual({ label: 'Cleaning fee', amount: 150 });
  });

  it('counts nights from the dates when Guesty sends no day-by-day breakdown', async () => {
    const raw = JSON.parse(JSON.stringify(quote));
    delete raw.rates.ratePlans[0].ratePlan.days;
    const q = await createQuote(env(), { ...input, checkIn: '2027-12-06', checkOut: '2027-12-08' }, vi.fn(async () => json(raw)));
    expect(q.nights).toBe(2);
  });

  it('refreshes the token once on 401 then succeeds', async () => {
    const fetchFn = vi.fn()
      .mockResolvedValueOnce(json({ error: { code: 'UNAUTHORIZED' } }, 401))
      .mockResolvedValueOnce(tokenRes())
      .mockResolvedValueOnce(json(quote));
    const q = await createQuote(env(), input, fetchFn);
    expect(q.id).toBe('Q1');
    expect(callsTo(fetchFn, 'oauth2/token')).toHaveLength(1);
  });

  it('on a 401, uses a token another visitor already renewed instead of renewing again', async () => {
    const e = env();
    let n = 0;
    const fetchFn = vi.fn(async (url: string) => {
      if (String(url).includes('oauth2')) return tokenRes();
      if (n++ === 0) {
        await e.GUESTY_KV.put('guesty:token', JSON.stringify({ token: 'renewed-elsewhere', expiresAt: Date.now() + 3_600_000 }));
        return json({}, 401);
      }
      return json(quote);
    });
    await createQuote(e, input, fetchFn);
    expect(callsTo(fetchFn, 'oauth2')).toHaveLength(0);
    const last = fetchFn.mock.calls.at(-1) as unknown as [string, RequestInit];
    expect((last[1].headers as Record<string, string>).authorization).toBe('Bearer renewed-elsewhere');
  });

  it('throws AUTH on a second 401 instead of looping', async () => {
    const fetchFn = vi.fn()
      .mockResolvedValueOnce(json({}, 401))
      .mockResolvedValueOnce(tokenRes())
      .mockResolvedValueOnce(json({}, 401));
    const err = await createQuote(env(), input, fetchFn).catch((e) => e);
    expect(err).toBeInstanceOf(GuestyError);
    expect(err.code).toBe('AUTH');
    expect(fetchFn).toHaveBeenCalledTimes(3);
  });

  it('maps a minimum-nights rejection to MIN_NIGHTS', async () => {
    const body = { error: { code: 'VALIDATION_ERROR', message: 'Minimum nights requirement is 3', data: { requestId: 'x' } } };
    const err = await createQuote(env(), input, vi.fn(async () => json(body, 400))).catch((e) => e);
    expect(err.code).toBe('MIN_NIGHTS');
  });

  it('maps an availability rejection to DATES_TAKEN', async () => {
    const body = { error: { code: 'LISTING_IS_NOT_AVAILABLE', message: 'Listing is not available for the requested dates', data: { requestId: 'x' } } };
    const err = await createQuote(env(), input, vi.fn(async () => json(body, 400))).catch((e) => e);
    expect(err.code).toBe('DATES_TAKEN');
  });

  it('does not treat any message that mentions "guest" as a guest-limit rejection', async () => {
    const body = { error: { code: 'VALIDATION_ERROR', message: '"guest.phone" must be a valid phone number' } };
    const err = await createQuote(env(), input, vi.fn(async () => json(body, 400))).catch((e) => e);
    expect(err.code).toBe('BAD_REQUEST');
  });

  it('maps a guest-limit rejection to TOO_MANY_GUESTS', async () => {
    const body = { error: { code: 'VALIDATION_ERROR', message: 'Guests count exceeds the maximum occupancy of 10' } };
    const err = await createQuote(env(), input, vi.fn(async () => json(body, 400))).catch((e) => e);
    expect(err.code).toBe('TOO_MANY_GUESTS');
  });

  it('maps 5xx and network failure to UNAVAILABLE', async () => {
    const e1 = await createQuote(env(), input, vi.fn(async () => json({}, 503))).catch((e) => e);
    expect(e1.code).toBe('UNAVAILABLE');
    const e2 = await createQuote(env(), input, vi.fn(async () => { throw new TypeError('fetch failed'); })).catch((e) => e);
    expect(e2.code).toBe('UNAVAILABLE');
  });

  it('gives every error a guest-facing message', async () => {
    const err = await createQuote(env(), input, vi.fn(async () => json({}, 503))).catch((e) => e);
    expect(err.guestMessage.length).toBeGreaterThan(10);
  });
});

describe('createInquiry', () => {
  it('posts rate plan, guest and accepted policy to the quote inquiry endpoint', async () => {
    const q = await createQuote(env(), input, vi.fn(async () => json(quote)));
    const fetchFn = vi.fn(async () => json(inquiry));
    const res = await createInquiry(env(), q, { firstName: 'Ana', lastName: 'Lee', email: 'ana@example.com', phone: '+17605551234' }, fetchFn);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://booking.guesty.com/api/reservations/quotes/Q1/inquiry');
    const body = JSON.parse(String(init.body));
    expect(body.ratePlanId).toBe('RP1');
    expect(body.guest).toEqual({ firstName: 'Ana', lastName: 'Lee', email: 'ana@example.com', phone: '+17605551234' });
    expect(body.policy.termsAndConditions.isAccepted).toBe(true);
    expect(body.ccToken).toBeUndefined();
    expect(res).toEqual({ reservationId: 'R1', status: 'reserved' });
  });
});

describe('listListings and getCalendar', () => {
  it('normalizes listings', async () => {
    const [l] = await listListings(env(), vi.fn(async () => json(listings)));
    expect(l).toMatchObject({ id: 'L1', bedrooms: 4, bathrooms: 3, accommodates: 10, basePrice: 425, checkInTime: '16:00', timezone: 'America/Los_Angeles' });
    expect(l.photos[0].url).toBe('https://assets.guesty.com/a-large.jpg');
    expect(l.description).toContain('A desert retreat.');
    expect(l.houseRules).toBe('No parties.');
  });

  it('marks only "available" days as available', async () => {
    const fetchFn = vi.fn(async () => json(calendar));
    const days = await getCalendar(env(), 'L1', '2026-12-20', '2026-12-23', fetchFn);
    expect(String(fetchFn.mock.calls[0][0])).toBe('https://booking.guesty.com/api/listings/L1/calendar?from=2026-12-20&to=2026-12-23');
    expect(days.map((d) => d.available)).toEqual([true, false, false, false]);
    expect(days[2].minNights).toBe(3);
  });
});
