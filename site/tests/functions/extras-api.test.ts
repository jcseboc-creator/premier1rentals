import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { onRequestPost as bookFn } from '../../functions/api/book';
import { onRequestPost as quoteFn } from '../../functions/api/quote';
import { _resetTokenMemo } from '../../src/lib/guesty/token';
import { properties } from '../../src/config/properties';
import { memoryKV } from '../guesty/kv';
import fixture from '../fixtures/guesty/quote.json';

const LID = properties[1].guestyListingId;
const json = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s });
const env = () => ({
  GUESTY_CLIENT_ID: 'id', GUESTY_CLIENT_SECRET: 'secret', TURNSTILE_SECRET: 'ts',
  GUESTY_KV: memoryKV({ 'guesty:token': JSON.stringify({ token: 't', expiresAt: Date.now() + 3_600_000 }) }),
});
const ctx = (request: Request) => ({ request, env: env(), waitUntil() {}, params: {}, data: {} }) as never;
const post = (path: string, body: unknown) =>
  new Request(`https://premier1rentals.com${path}`, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });

// Fixture total is 1245; Guesty offers pool heating at $150/night (3 nights = $450).
const withInquiry = (extra: unknown[] = []) => {
  const q = structuredClone(fixture) as any;
  q.rates.ratePlans[0].inquiryId = 'INQ1';
  q.rates.ratePlans[0].ratePlan.money.invoiceItems.push(...extra);
  return q;
};
let instantCalls = 0;
let applied: string[] = [];
beforeEach(() => {
  _resetTokenMemo(); instantCalls = 0; applied = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const u = String(url);
    if (u.includes('turnstile')) return json({ success: true });
    if (u.endsWith('/fee')) return json([{ _id: 'f-pool', name: 'Pool heating', price: 150, multiplier: 'PER_NIGHT', isUpsell: true }]);
    if (u.includes('/reservations/upsell/')) { applied = JSON.parse(String(init?.body)).additionalFeeIds; return json({ success: true }, 201); }
    if (u.includes('/instant')) { instantCalls++; return json({ _id: 'R9', status: 'confirmed', confirmationCode: 'ABC123' }); }
    if (u.includes('/reservations/quotes')) return json(withInquiry(applied.length ? [{ title: 'Pool heating', amount: 450 }] : []));
    throw new Error(`unexpected fetch ${u}`);
  }));
});
afterEach(() => vi.unstubAllGlobals());

const stay = { listingId: LID, checkIn: '2099-12-20', checkOut: '2099-12-23', guests: 4 };
const booking = {
  ...stay, firstName: 'Ana', lastName: 'Lee', email: 'ana@example.com', phone: '7605551234',
  smsConsent: false, termsAccepted: true, turnstileToken: 'tok', ccToken: 'pm_123', protection: 'hold', rulesAccepted: true,
};

describe('extras in /api/quote', () => {
  it('returns the upsells Guesty offers', async () => {
    const body = await (await quoteFn(ctx(post('/api/quote', stay)))).json() as any;
    expect(body.upsellsAvailable).toBe(true);
    expect(body.upsells).toEqual([{ id: 'f-pool', name: 'Pool heating', amount: 150, unit: 'night' }]);
    expect(body.quote.total).toBe(1245);
  });
  it('includes a chosen upsell in the total', async () => {
    const body = await (await quoteFn(ctx(post('/api/quote', { ...stay, upsellIds: ['f-pool'] })))).json() as any;
    expect(body.quote.total).toBe(1695);
    expect(body.appliedUpsellIds).toEqual(['f-pool']);
    expect(body.summary.lines.map((l: { label: string }) => l.label)).toContain('Pool heating');
  });
});

describe('extras in /api/book', () => {
  it('rejects an upsell Guesty did not offer, without booking', async () => {
    const res = await bookFn(ctx(post('/api/book', { ...booking, upsellIds: ['bogus'], expectedTotal: 1245 })));
    expect(res.status).toBe(409);
    expect((await res.json() as any).code).toBe('EXTRAS_CHANGED');
    expect(instantCalls).toBe(0);
  });
  it('books when expectedTotal includes the chosen upsell', async () => {
    const res = await bookFn(ctx(post('/api/book', { ...booking, upsellIds: ['f-pool'], expectedTotal: 1695 })));
    expect(res.status).toBe(200);
    expect(instantCalls).toBe(1);
    expect(applied).toEqual(['f-pool']);
  });
  it('returns PRICE_CHANGED when expectedTotal leaves out the chosen upsell', async () => {
    const res = await bookFn(ctx(post('/api/book', { ...booking, upsellIds: ['f-pool'], expectedTotal: 1245 })));
    expect(res.status).toBe(409);
    expect((await res.json() as any).code).toBe('PRICE_CHANGED');
    expect(instantCalls).toBe(0);
  });
});
