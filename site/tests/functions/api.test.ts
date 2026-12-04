import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { onRequestGet as availability } from '../../functions/api/availability';
import { onRequestPost as quoteFn } from '../../functions/api/quote';
import { onRequestPost as requestFn } from '../../functions/api/request';
import { onRequestGet as listingsFn } from '../../functions/api/listings';
import { _resetTokenMemo } from '../../src/lib/guesty/token';
import { properties } from '../../src/config/properties';
import { memoryKV } from '../guesty/kv';
import quote from '../fixtures/guesty/quote.json';
import calendar from '../fixtures/guesty/calendar.json';
import inquiry from '../fixtures/guesty/inquiry.json';
import listings from '../fixtures/guesty/listings.json';

const LID = properties[1].guestyListingId;
const json = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s });
const env = () => ({
  GUESTY_CLIENT_ID: 'id', GUESTY_CLIENT_SECRET: 'secret', TURNSTILE_SECRET: 'ts',
  GUESTY_KV: memoryKV({ 'guesty:token': JSON.stringify({ token: 't', expiresAt: Date.now() + 3_600_000 }) }),
});
const ctx = (request: Request, e = env()) => ({ request, env: e, waitUntil() {}, params: {}, data: {} }) as never;
const post = (path: string, body: unknown) =>
  new Request(`https://premier1rentals.com${path}`, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });

let fetchMock: ReturnType<typeof vi.fn>;
const route = (handlers: Record<string, () => Response>) => {
  fetchMock = vi.fn(async (url: string) => {
    for (const [part, h] of Object.entries(handlers)) if (String(url).includes(part)) return h();
    throw new Error(`unexpected fetch ${url}`);
  });
  vi.stubGlobal('fetch', fetchMock);
};
const guestyCalls = () => fetchMock.mock.calls.filter(([u]) => String(u).includes('booking.guesty.com'));

const validBody = {
  listingId: LID, checkIn: '2099-12-20', checkOut: '2099-12-23', guests: 4,
  firstName: 'Ana', lastName: 'Lee', email: 'ana@example.com', phone: '7605551234',
  smsConsent: false, termsAccepted: true, turnstileToken: 'tok',
};

beforeEach(() => _resetTokenMemo());
afterEach(() => vi.unstubAllGlobals());

describe('GET /api/availability', () => {
  it('returns blocked dates and min nights with a cache header', async () => {
    route({ '/calendar': () => json(calendar) });
    const res = await availability(ctx(new Request(`https://x/api/availability?listingId=${LID}&from=2026-12-20&to=2026-12-23`)));
    expect(res.status).toBe(200);
    const body = await res.json() as { blocked: string[]; minNights: Record<string, number> };
    expect(body.blocked).toEqual(['2026-12-21', '2026-12-22', '2026-12-23']);
    expect(body.minNights['2026-12-20']).toBe(2);
    expect(res.headers.get('cache-control')).toContain('max-age=300');
  });
  it('rejects an unknown listing with 400', async () => {
    route({});
    const res = await availability(ctx(new Request('https://x/api/availability?listingId=bad&from=2026-12-20&to=2026-12-23')));
    expect(res.status).toBe(400);
  });
});

describe('POST /api/quote', () => {
  it('returns quote and summary', async () => {
    route({ '/reservations/quotes': () => json(quote) });
    const res = await quoteFn(ctx(post('/api/quote', { listingId: LID, checkIn: '2099-12-20', checkOut: '2099-12-23', guests: 4 })));
    expect(res.status).toBe(200);
    const body = await res.json() as { summary: { total: string } };
    expect(body.summary.total).toBe('$1,245');
  });
  it('returns 422 with a minimum-nights message', async () => {
    route({ '/reservations/quotes': () => json({ error: { code: 'VALIDATION_ERROR', message: 'Minimum nights is 3' } }, 400) });
    const res = await quoteFn(ctx(post('/api/quote', { listingId: LID, checkIn: '2099-12-20', checkOut: '2099-12-21', guests: 2 })));
    expect(res.status).toBe(422);
    const body = await res.json() as { code: string; message: string };
    expect(body.code).toBe('MIN_NIGHTS');
    expect(body.message).toContain('3-night minimum');
  });
});

describe('POST /api/request', () => {
  it('refuses a failed bot check with 403 without calling Guesty', async () => {
    route({ 'turnstile': () => json({ success: false }) });
    const res = await requestFn(ctx(post('/api/request', validBody)));
    expect(res.status).toBe(403);
    expect(guestyCalls()).toHaveLength(0);
  });
  it('returns field errors for an invalid body', async () => {
    route({});
    const res = await requestFn(ctx(post('/api/request', { ...validBody, email: 'nope' })));
    expect(res.status).toBe(400);
    expect(((await res.json()) as { errors: Record<string, string> }).errors.email).toBeTruthy();
  });
  it('creates a fresh quote then an inquiry', async () => {
    route({ turnstile: () => json({ success: true }), '/inquiry': () => json(inquiry), '/reservations/quotes': () => json(quote) });
    const res = await requestFn(ctx(post('/api/request', validBody)));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'received', reservationId: 'R1' });
    const paths = guestyCalls().map(([u]) => new URL(String(u)).pathname);
    expect(paths).toEqual(['/api/reservations/quotes', '/api/reservations/quotes/Q1/inquiry']);
  });
  it('signals fallback when Guesty is down', async () => {
    route({ turnstile: () => json({ success: true }), '/reservations/quotes': () => json({}, 502) });
    const res = await requestFn(ctx(post('/api/request', validBody)));
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ code: 'UNAVAILABLE', fallback: true });
  });
  it('falls back to email when Guesty rejects the request for an unrecognised reason', async () => {
    route({
      turnstile: () => json({ success: true }),
      '/inquiry': () => json({ error: { code: 'VALIDATION_ERROR', message: '"policy" is not allowed' } }, 400),
      '/reservations/quotes': () => json(quote),
    });
    const res = await requestFn(ctx(post('/api/request', validBody)));
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ fallback: true });
  });
  it('falls back to email (without calling Guesty) when the bot check itself is down', async () => {
    route({ turnstile: () => { throw new TypeError('network'); } });
    const res = await requestFn(ctx(post('/api/request', validBody)));
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ fallback: true });
    expect(guestyCalls()).toHaveLength(0);
  });
  it('falls back to email when the bot-check secret is misconfigured', async () => {
    route({ turnstile: () => json({ success: false, 'error-codes': ['invalid-input-secret'] }) });
    const res = await requestFn(ctx(post('/api/request', validBody)));
    expect(res.status).toBe(503);
    expect(guestyCalls()).toHaveLength(0);
  });
  it('returns 422 DATES_TAKEN when the dates were just booked', async () => {
    route({ turnstile: () => json({ success: true }), '/reservations/quotes': () => json({ error: { message: 'Listing is not available' } }, 400) });
    const res = await requestFn(ctx(post('/api/request', validBody)));
    expect(res.status).toBe(422);
    expect(((await res.json()) as { code: string }).code).toBe('DATES_TAKEN');
  });
});

describe('GET /api/listings', () => {
  it('returns normalized listings and caches them in KV', async () => {
    route({ '/api/listings': () => json(listings) });
    const e = env();
    const res = await listingsFn(ctx(new Request('https://x/api/listings'), e));
    expect(res.status).toBe(200);
    const body = await res.json() as { listings: { id: string }[] };
    expect(body.listings[0].id).toBe('L1');
    await listingsFn(ctx(new Request('https://x/api/listings'), e));
    expect(guestyCalls()).toHaveLength(1);
  });
});
