import { properties } from '../../src/config/properties';
import { addDays, nightsBetween } from '../../src/lib/booking/dates';

// Canned Booking Engine API responses for local development (GUESTY_MOCK=1).
const res = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { 'content-type': 'application/json' } });

// Quotes the mock has handed out, so upsells can be applied and the quote re-read.
let quoteSeq = 0;
const mockQuotes = new Map<string, { listingId: string; checkIn: string; nights: number; coupon: string; fees: string[] }>();
const slugOf = (listingId: string) => properties.find((p) => p.guestyListingId === listingId)?.slug ?? '';
// Mock upsells: pool heating at The Palm Diamond, spa at The River's Ace (prices as Netty set them).
const MOCK_UPSELLS: Record<string, { _id: string; name: string; price: number; multiplier: string; isUpsell: boolean }[]> = {
  'palm-diamond': [{ _id: 'mock-pool-heating', name: 'Pool heating', price: 150, multiplier: 'PER_NIGHT', isUpsell: true }],
  'rivers-ace': [{ _id: 'mock-spa', name: 'Spa', price: 75, multiplier: 'PER_NIGHT', isUpsell: true }],
};
function mockQuoteBody(id: string) {
  const q = mockQuotes.get(id)!;
  const fare = q.nights * 395;
  // Mock promo code: WELCOME10 takes 10% off the fare.
  const discount = q.coupon === 'WELCOME10' ? -Math.round(fare * 0.1) : 0;
  const fees = (MOCK_UPSELLS[slugOf(q.listingId)] ?? []).filter((u) => q.fees.includes(u._id));
  return {
    _id: id,
    coupons: discount ? [{ code: 'WELCOME10', type: 'percentage', adjustment: -10 }] : [],
    rates: { ratePlans: [{ inquiryId: `mocki-${id}`, ratePlan: {
      _id: 'mock-rp', days: Array.from({ length: q.nights }, (_, i) => ({ date: addDays(q.checkIn, i), price: 395 })),
      money: { currency: 'USD', invoiceItems: [
        { title: 'Accommodation fare', amount: fare },
        ...(discount ? [{ title: 'Promo code WELCOME10', amount: discount }] : []),
        { title: 'Cleaning fee', amount: 175 }, { title: 'Taxes', amount: Math.round((fare + discount) * 0.12) },
        ...fees.map((u) => ({ title: u.name, amount: u.price * q.nights })),
      ] },
    } }] },
  };
}

export const mockGuestyFetch: typeof fetch = async (input, init) => {
  const url = new URL(String(input instanceof Request ? input.url : input));
  const path = url.pathname;
  if (path === '/oauth2/token') return res({ access_token: 'mock', expires_in: 86400 });
  if (path === '/api/listings') {
    return res({
      results: properties.map((p, i) => ({
        _id: p.guestyListingId, title: p.name, accommodates: 16, bedrooms: [4, 4, 3][i], bathrooms: [4, 2, 2][i],
        amenities: ['Wireless Internet', 'Air conditioning', 'Kitchen', 'Free parking on premises', 'Washer', 'Dryer', 'Hot tub', 'BBQ grill', 'TV', 'Fireplace'],
        timezone: 'America/Los_Angeles',
        pictures: [{ large: p.hero, caption: p.name }],
        publicDescription: { summary: `[MOCK] ${p.name} in ${p.city}.`, space: '[MOCK] Description comes from Guesty.', houseRules: '[MOCK] House rules come from Guesty.' },
        prices: { basePrice: [395, 425, 325][i], currency: 'USD' },
        terms: { cancellation: 'moderate' }, defaultCheckInTime: '15:00', defaultCheckOutTime: '10:00',
      })),
    });
  }
  const cal = path.match(/^\/api\/listings\/[^/]+\/calendar$/);
  if (cal) {
    const from = url.searchParams.get('from')!;
    const n = Math.min(nightsBetween(from, url.searchParams.get('to')!), 400);
    return res(Array.from({ length: n + 1 }, (_, i) => {
      const date = addDays(from, i);
      const day = Number(date.slice(8));
      return { date, minNights: 2, status: day % 9 === 0 || day % 9 === 1 ? 'booked' : 'available' };
    }));
  }
  if (path === '/api/reservations/quotes') {
    const b = JSON.parse(String(init?.body));
    const nights = nightsBetween(b.checkInDateLocalized, b.checkOutDateLocalized);
    if (nights < 2) return res({ error: { code: 'VALIDATION_ERROR', message: 'Minimum nights is 2' } }, 400);
    const id = `mockq-${Date.now()}-${++quoteSeq}`;
    mockQuotes.set(id, { listingId: String(b.listingId), checkIn: b.checkInDateLocalized, nights, coupon: String(b.coupons ?? '').toUpperCase(), fees: [] });
    return res(mockQuoteBody(id));
  }
  const upsellList = path.match(/^\/api\/reservations\/upsell\/[^/]+\/([^/]+)\/fee$/);
  if (upsellList) return res(MOCK_UPSELLS[slugOf(decodeURIComponent(upsellList[1]))] ?? []);
  const upsellSet = path.match(/^\/api\/reservations\/upsell\/([^/]+)$/);
  if (upsellSet) {
    const q = mockQuotes.get(decodeURIComponent(upsellSet[1]));
    if (!q) return res({ error: { code: 'NOT_FOUND', message: 'Quote not found' } }, 404);
    q.fees = (JSON.parse(String(init?.body)).additionalFeeIds ?? []) as string[];
    return res({ success: true }, 201);
  }
  const quoteGet = path.match(/^\/api\/reservations\/quotes\/([^/]+)$/);
  if (quoteGet && (!init?.method || init.method === 'GET')) {
    const id = decodeURIComponent(quoteGet[1]);
    return mockQuotes.has(id) ? res(mockQuoteBody(id)) : res({ error: { code: 'NOT_FOUND', message: 'Quote not found' } }, 404);
  }
  if (/\/payment-provider$/.test(path)) return res({ _id: 'mockp', providerType: 'stripe', providerAccountId: 'acct_mock', status: 'ACTIVE' });
  if (/\/instant$/.test(path)) {
    const b = JSON.parse(String(init?.body));
    if (/declin/.test(String(b.ccToken))) return res({ error: { code: 'PAYMENT_FAILED', message: 'Your card was declined.' } }, 400);
    return res({ _id: `mockr-${Date.now()}`, status: 'confirmed', platform: 'direct', confirmationCode: 'MOCK123', createdAt: new Date().toISOString(), guestId: 'mockg' });
  }
  if (/\/inquiry$/.test(path)) return res({ _id: `mockr-${Date.now()}`, status: 'reserved', platform: 'direct' });
  return res({ error: { message: 'mock: not found' } }, 404);
};
