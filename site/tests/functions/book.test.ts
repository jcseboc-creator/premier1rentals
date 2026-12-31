import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { onRequestPost as bookFn } from '../../functions/api/book';
import { onRequestGet as paymentFn } from '../../functions/api/payment';
import { _resetTokenMemo } from '../../src/lib/guesty/token';
import { properties } from '../../src/config/properties';
import { memoryKV } from '../guesty/kv';
import quote from '../fixtures/guesty/quote.json';

const LID = properties[1].guestyListingId;
const json = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s });
const env = () => ({
  GUESTY_CLIENT_ID: 'id', GUESTY_CLIENT_SECRET: 'secret', TURNSTILE_SECRET: 'ts',
  GUESTY_KV: memoryKV({ 'guesty:token': JSON.stringify({ token: 't', expiresAt: Date.now() + 3_600_000 }) }),
});
const ctx = (request: Request) => ({ request, env: env(), waitUntil() {}, params: {}, data: {} }) as never;
const post = (body: unknown) =>
  new Request('https://premier1rentals.com/api/book', { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });

let fetchMock: ReturnType<typeof vi.fn>;
const route = (handlers: Record<string, () => Response>) => {
  fetchMock = vi.fn(async (url: string) => {
    for (const [part, h] of Object.entries(handlers)) if (String(url).includes(part)) return h();
    throw new Error(`unexpected fetch ${url}`);
  });
  vi.stubGlobal('fetch', fetchMock);
};
// Upsell lookups are covered in extras-api.test.ts; these tests check the booking steps around them.
const guestyPaths = () => fetchMock.mock.calls.map(([u]) => String(u)).filter((u) => u.includes('booking.guesty.com')).map((u) => new URL(u).pathname).filter((p) => !p.includes('/upsell/'));
const confirmed = { _id: 'R9', status: 'confirmed', platform: 'direct', confirmationCode: 'ABC123', createdAt: 'x', guestId: 'G1' };

const valid = {
  listingId: LID, checkIn: '2099-12-20', checkOut: '2099-12-23', guests: 4,
  firstName: 'Ana', lastName: 'Lee', email: 'ana@example.com', phone: '7605551234',
  smsConsent: false, termsAccepted: true, turnstileToken: 'tok',
  ccToken: 'pm_123', protection: 'hold', rulesAccepted: true, expectedTotal: 1245,
};

beforeEach(() => _resetTokenMemo());
afterEach(() => vi.unstubAllGlobals());

describe('POST /api/book', () => {
  it('requires a card, a protection choice and the house-rules box', async () => {
    route({});
    const res = await bookFn(ctx(post({ ...valid, ccToken: '', protection: 'none', rulesAccepted: false })));
    expect(res.status).toBe(400);
    const { errors } = await res.json() as { errors: Record<string, string> };
    expect(Object.keys(errors).sort()).toEqual(['ccToken', 'protection', 'rulesAccepted']);
  });
  it('rejects a pre-SCA card token', async () => {
    route({});
    const res = await bookFn(ctx(post({ ...valid, ccToken: 'tok_123' })));
    expect(res.status).toBe(400);
  });
  it('refuses a failed bot check without calling Guesty', async () => {
    route({ turnstile: () => json({ success: false }) });
    const res = await bookFn(ctx(post(valid)));
    expect(res.status).toBe(403);
    expect(guestyPaths()).toHaveLength(0);
  });
  it('re-quotes, then books instantly and returns the confirmation code', async () => {
    route({ turnstile: () => json({ success: true }), '/instant': () => json(confirmed), '/reservations/quotes': () => json(quote) });
    const res = await bookFn(ctx(post(valid)));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'confirmed', reservationId: 'R9', confirmationCode: 'ABC123' });
    expect(guestyPaths()).toEqual(['/api/reservations/quotes', '/api/reservations/quotes/Q1/instant']);
  });
  it('passes the promo code to the fresh quote', async () => {
    route({ turnstile: () => json({ success: true }), '/instant': () => json(confirmed), '/reservations/quotes': () => json({ ...quote, coupons: [{ code: 'WELCOME10' }] }) });
    await bookFn(ctx(post({ ...valid, coupon: 'Welcome10' })));
    const quoteCall = fetchMock.mock.calls.find(([u]) => String(u).endsWith('/reservations/quotes'))!;
    expect(JSON.parse(String((quoteCall[1] as RequestInit).body)).coupons).toBe('Welcome10');
  });
  it('does not charge when the price changed since the guest saw it', async () => {
    route({ turnstile: () => json({ success: true }), '/reservations/quotes': () => json(quote) });
    const res = await bookFn(ctx(post({ ...valid, expectedTotal: 1100 })));
    expect(res.status).toBe(409);
    const body = await res.json() as { code: string; summary: { total: string } };
    expect(body.code).toBe('PRICE_CHANGED');
    expect(body.summary.total).toBe('$1,245');
    expect(guestyPaths()).toEqual(['/api/reservations/quotes']);
  });
  it('returns 402 with the reason when the card is declined', async () => {
    route({
      turnstile: () => json({ success: true }),
      '/instant': () => json({ error: { message: 'Your card was declined.' } }, 400),
      '/reservations/quotes': () => json(quote),
    });
    const res = await bookFn(ctx(post(valid)));
    expect(res.status).toBe(402);
    expect(await res.json()).toMatchObject({ code: 'PAYMENT' });
  });
  it('returns 422 when the dates were just booked', async () => {
    route({ turnstile: () => json({ success: true }), '/reservations/quotes': () => json({ error: { message: 'Listing is not available' } }, 400) });
    const res = await bookFn(ctx(post(valid)));
    expect(res.status).toBe(422);
  });
  it('flags an outage during booking as uncertain, never as a safe fallback', async () => {
    route({ turnstile: () => json({ success: true }), '/instant': () => json({}, 502), '/reservations/quotes': () => json(quote) });
    const res = await bookFn(ctx(post(valid)));
    expect(res.status).toBe(503);
    const body = await res.json() as Record<string, unknown>;
    expect(body.uncertain).toBe(true);
    expect(body.fallback).toBeUndefined();
  });
});

describe('GET /api/payment', () => {
  const get = () => new Request(`https://x/api/payment?listingId=${LID}`);
  it('is ready when the home has an active Stripe processor', async () => {
    route({ '/payment-provider': () => json({ providerType: 'stripe', providerAccountId: 'acct_1', status: 'ACTIVE' }) });
    expect(await (await paymentFn(ctx(get()))).json()).toEqual({ ready: true });
  });
  it('is not ready without an active Stripe processor', async () => {
    route({ '/payment-provider': () => json({ providerType: 'stripe', status: 'INACTIVE' }) });
    expect(await (await paymentFn(ctx(get()))).json()).toEqual({ ready: false });
  });
  it('is not ready (not an error) when Guesty is down', async () => {
    route({ '/payment-provider': () => json({}, 502) });
    const res = await paymentFn(ctx(get()));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ready: false });
  });
  it('rejects an unknown home', async () => {
    route({});
    expect((await paymentFn(ctx(new Request('https://x/api/payment?listingId=bad')))).status).toBe(400);
  });
});
