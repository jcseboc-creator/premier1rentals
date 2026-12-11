import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createQuote, createInstantReservation, getPaymentProvider } from '../../src/lib/guesty/client';
import { _resetTokenMemo } from '../../src/lib/guesty/token';
import { GuestyError } from '../../src/lib/guesty/types';
import { memoryKV } from './kv';
import quote from '../fixtures/guesty/quote.json';

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
const env = () => ({
  GUESTY_CLIENT_ID: 'id', GUESTY_CLIENT_SECRET: 'secret',
  GUESTY_KV: memoryKV({ 'guesty:token': JSON.stringify({ token: 'cached', expiresAt: Date.now() + 3_600_000 }) }),
});
const input = { listingId: 'L1', checkIn: '2026-12-20', checkOut: '2026-12-23', guests: 4 };
const guest = { firstName: 'Ana', lastName: 'Lee', email: 'ana@example.com', phone: '+17605551234' };
const bodyOf = (fn: ReturnType<typeof vi.fn>) => JSON.parse(String((fn.mock.calls[0] as unknown as [string, RequestInit])[1].body));

beforeEach(() => _resetTokenMemo());

describe('createQuote with a promo code', () => {
  it('sends the code in the coupons field', async () => {
    const fetchFn = vi.fn(async () => json({ ...quote, coupons: [] }));
    await createQuote(env(), { ...input, coupon: 'WELCOME10' }, fetchFn);
    expect(bodyOf(fetchFn).coupons).toBe('WELCOME10');
  });
  it('omits coupons when there is no code', async () => {
    const fetchFn = vi.fn(async () => json(quote));
    await createQuote(env(), input, fetchFn);
    expect(bodyOf(fetchFn)).not.toHaveProperty('coupons');
  });
  it('reports the code as applied when Guesty returns it, in any letter case', async () => {
    const q = await createQuote(env(), { ...input, coupon: 'welcome10' },
      vi.fn(async () => json({ ...quote, coupons: [{ code: 'WELCOME10', type: 'percentage', adjustment: -10 }] })));
    expect(q.coupon).toEqual({ code: 'WELCOME10', applied: true });
  });
  it('reports the code as not applied when Guesty ignores it', async () => {
    const q = await createQuote(env(), { ...input, coupon: 'NOPE' }, vi.fn(async () => json({ ...quote, coupons: [] })));
    expect(q.coupon).toEqual({ code: 'NOPE', applied: false });
  });
});

describe('getPaymentProvider', () => {
  it('reads the listing payment processor', async () => {
    const fetchFn = vi.fn(async () => json({ _id: 'P1', providerType: 'stripe', providerAccountId: 'acct_1', status: 'ACTIVE' }));
    const p = await getPaymentProvider(env(), 'L1', fetchFn);
    expect(String(fetchFn.mock.calls[0][0])).toBe('https://booking.guesty.com/api/listings/L1/payment-provider');
    expect(p).toEqual({ type: 'stripe', accountId: 'acct_1', active: true });
  });
  it('treats an inactive processor as not active', async () => {
    const p = await getPaymentProvider(env(), 'L1', vi.fn(async () => json({ providerType: 'stripe', status: 'INACTIVE' })));
    expect(p.active).toBe(false);
  });
});

describe('createInstantReservation', () => {
  it('posts rate plan, card token, guest and accepted policy to the instant endpoint', async () => {
    const q = await createQuote(env(), input, vi.fn(async () => json(quote)));
    const fetchFn = vi.fn(async () => json({ _id: 'R9', status: 'confirmed', platform: 'direct', confirmationCode: 'ABC123', createdAt: 'x', guestId: 'G1' }));
    const r = await createInstantReservation(env(), q, guest, 'pm_123', fetchFn);
    expect(String(fetchFn.mock.calls[0][0])).toBe('https://booking.guesty.com/api/reservations/quotes/Q1/instant');
    const body = bodyOf(fetchFn);
    expect(body).toMatchObject({ ratePlanId: 'RP1', ccToken: 'pm_123', guest });
    expect(body.policy.termsAndConditions.isAccepted).toBe(true);
    expect(body.policy.privacy.isAccepted).toBe(true);
    expect(r).toEqual({ reservationId: 'R9', confirmationCode: 'ABC123', status: 'confirmed' });
  });
  it('maps a declined card to PAYMENT with a guest message', async () => {
    const q = await createQuote(env(), input, vi.fn(async () => json(quote)));
    const err = await createInstantReservation(env(), q, guest, 'pm_123',
      vi.fn(async () => json({ error: { code: 'PAYMENT_FAILED', message: 'Your card was declined.' } }, 400))).catch((e) => e);
    expect(err).toBeInstanceOf(GuestyError);
    expect(err.code).toBe('PAYMENT');
    expect(err.guestMessage).toMatch(/card/i);
  });
});
