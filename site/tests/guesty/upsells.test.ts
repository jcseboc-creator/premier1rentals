import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createQuote, listUpsells, applyUpsells } from '../../src/lib/guesty/client';
import { _resetTokenMemo } from '../../src/lib/guesty/token';
import { memoryKV } from './kv';

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
const env = () => ({
  GUESTY_CLIENT_ID: 'id', GUESTY_CLIENT_SECRET: 'secret',
  GUESTY_KV: memoryKV({ 'guesty:token': JSON.stringify({ token: 'cached', expiresAt: Date.now() + 3_600_000 }) }),
});
const input = { listingId: 'L1', checkIn: '2026-12-20', checkOut: '2026-12-23', guests: 4 };
const rawQuote = (extra: { title: string; amount: number }[] = []) => ({
  _id: 'Q1',
  rates: { ratePlans: [{ inquiryId: 'INQ1', ratePlan: { _id: 'RP1', money: { currency: 'USD', invoiceItems: [
    { title: 'Accommodation fare', amount: 1200 }, { title: 'Cleaning fee', amount: 175 }, ...extra,
  ] } } }] },
});

beforeEach(() => _resetTokenMemo());

describe('Guesty upsells', () => {
  it('createQuote keeps the inquiry id and listing id', async () => {
    const q = await createQuote(env(), input, vi.fn(async () => json(rawQuote())));
    expect(q.inquiryId).toBe('INQ1');
    expect(q.listingId).toBe('L1');
  });

  it('listUpsells maps Guesty fees to Upsell, using the inquiry id', async () => {
    const q = await createQuote(env(), input, vi.fn(async () => json(rawQuote())));
    const fetchFn = vi.fn(async () => json([
      { _id: 'f1', name: 'Pool heating', price: 150, multiplier: 'PER_NIGHT', isUpsell: true },
      { _id: 'f2', name: 'Crib', price: 35, multiplier: 'PER_STAY', isUpsell: true },
      { _id: 'f3', name: 'Per guest thing', price: 10, multiplier: 'PER_GUEST', isUpsell: true },
    ]));
    const ups = await listUpsells(env(), q, fetchFn);
    expect(String(fetchFn.mock.calls[0][0])).toBe('https://booking.guesty.com/api/reservations/upsell/INQ1/L1/fee');
    expect(ups).toEqual([
      { id: 'f1', name: 'Pool heating', amount: 150, unit: 'night' },
      { id: 'f2', name: 'Crib', amount: 35, unit: 'stay' },
    ]);
  });

  it('listUpsells accepts a single object response', async () => {
    const q = await createQuote(env(), input, vi.fn(async () => json(rawQuote())));
    const ups = await listUpsells(env(), q, vi.fn(async () => json({ _id: 'f1', name: 'Spa', price: 75, multiplier: 'PER_NIGHT' })));
    expect(ups).toEqual([{ id: 'f1', name: 'Spa', amount: 75, unit: 'night' }]);
  });

  it('applyUpsells posts the fee ids then returns the re-read quote', async () => {
    const q = await createQuote(env(), input, vi.fn(async () => json(rawQuote())));
    const fetchFn = vi.fn(async (u: string) => (String(u).includes('/upsell/') ? json({ success: true }, 201) : json(rawQuote([{ title: 'Pool heating', amount: 450 }]))));
    const out = await applyUpsells(env(), q, ['f1'], fetchFn as unknown as typeof fetch);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://booking.guesty.com/api/reservations/upsell/Q1');
    expect(JSON.parse(String(init.body))).toEqual({ additionalFeeIds: ['f1'], ratePlanIds: ['RP1'] });
    expect(String(fetchFn.mock.calls[1][0])).toBe('https://booking.guesty.com/api/reservations/quotes/Q1');
    expect(out.lines).toContainEqual({ label: 'Pool heating', amount: 450 });
    expect(out.total).toBe(q.total + 450);
    expect(out.id).toBe('Q1');
    expect(out.checkIn).toBe('2026-12-20');
  });

  it('applyUpsells with no ids returns the quote unchanged without calling Guesty', async () => {
    const q = await createQuote(env(), input, vi.fn(async () => json(rawQuote())));
    const fetchFn = vi.fn();
    expect(await applyUpsells(env(), q, [], fetchFn)).toBe(q);
    expect(fetchFn).not.toHaveBeenCalled();
  });
});

describe('Guesty upsells — review fixes', () => {
  it('a 401 from the upsell lookup does not renew the token', async () => {
    const q = await createQuote(env(), input, vi.fn(async () => json(rawQuote())));
    const fetchFn = vi.fn(async (u: string) => (String(u).includes('oauth2') ? json({ access_token: 'new', expires_in: 86400 }) : json({ error: { code: 'UNAUTHORIZED' } }, 401)));
    await expect(listUpsells(env(), q, fetchFn as unknown as typeof fetch)).rejects.toThrow();
    expect(fetchFn.mock.calls.filter(([u]) => String(u).includes('oauth2'))).toHaveLength(0);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });
  it('applyUpsells throws when Guesty says success:false', async () => {
    const q = await createQuote(env(), input, vi.fn(async () => json(rawQuote())));
    const fetchFn = vi.fn(async () => json({ success: false }, 201));
    await expect(applyUpsells(env(), q, ['f1'], fetchFn as unknown as typeof fetch)).rejects.toThrow();
  });
});
