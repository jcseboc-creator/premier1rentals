import { describe, it, expect, beforeEach } from 'vitest';
import { priceStay } from '../../src/lib/booking/price-stay';
import { mockGuestyFetch } from '../../functions/_lib/mock';
import { bySlug } from '../../src/config/properties';
import { _resetTokenMemo } from '../../src/lib/guesty/token';
import { memoryKV } from '../guesty/kv';

const env = () => ({ GUESTY_CLIENT_ID: 'id', GUESTY_CLIENT_SECRET: 'secret', GUESTY_KV: memoryKV({}) });
const palm = bySlug('palm-diamond')!.guestyListingId;
const stay = { listingId: palm, checkIn: '2099-03-10', checkOut: '2099-03-13', guests: 4 };

beforeEach(() => _resetTokenMemo());

describe('priceStay', () => {
  it('offers the home’s upsells and adds chosen ones to the total', async () => {
    const plain = await priceStay(env(), stay, mockGuestyFetch);
    expect(plain.upsellsAvailable).toBe(true);
    expect(plain.upsells.map((u) => u.name)).toEqual(['Pool heating']);
    const withPool = await priceStay(env(), { ...stay, upsellIds: ['mock-pool-heating'] }, mockGuestyFetch);
    expect(withPool.quote.total).toBe(plain.quote.total + 450);
    expect(withPool.rejectedUpsellIds).toEqual([]);
  });

  it('ignores ids Guesty did not offer', async () => {
    const plain = await priceStay(env(), stay, mockGuestyFetch);
    const r = await priceStay(env(), { ...stay, upsellIds: ['bogus'] }, mockGuestyFetch);
    expect(r.quote.total).toBe(plain.quote.total);
    expect(r.rejectedUpsellIds).toEqual(['bogus']);
  });

  it('falls back when upsells are unavailable', async () => {
    const blocked: typeof fetch = async (i, init) =>
      String(i instanceof Request ? i.url : i).includes('/reservations/upsell/')
        ? new Response(JSON.stringify({ error: { code: 'FORBIDDEN', message: 'Pilot not enabled' } }), { status: 403 })
        : mockGuestyFetch(i, init);
    const r = await priceStay(env(), { ...stay, upsellIds: ['mock-pool-heating'] }, blocked);
    expect(r.upsellsAvailable).toBe(false);
    expect(r.upsells).toEqual([]);
    expect(r.rejectedUpsellIds).toEqual(['mock-pool-heating']);
    expect(r.quote.lines.some((l) => l.label === 'Pool heating')).toBe(false);
  });

  it('passes quote errors through', async () => {
    await expect(priceStay(env(), { ...stay, checkOut: '2099-03-11' }, mockGuestyFetch)).rejects.toThrow();
  });
  it('reports which upsells were actually applied', async () => {
    const r = await priceStay(env(), { ...stay, upsellIds: ['mock-pool-heating', 'bogus'] }, mockGuestyFetch);
    expect(r.appliedUpsellIds).toEqual(['mock-pool-heating']);
    const none = await priceStay(env(), stay, mockGuestyFetch);
    expect(none.appliedUpsellIds).toEqual([]);
  });
});
