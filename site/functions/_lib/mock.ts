import { properties } from '../../src/config/properties';
import { addDays, nightsBetween } from '../../src/lib/booking/dates';

// Canned Booking Engine API responses for local development (GUESTY_MOCK=1).
const res = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { 'content-type': 'application/json' } });

export const mockGuestyFetch: typeof fetch = async (input, init) => {
  const url = new URL(String(input instanceof Request ? input.url : input));
  const path = url.pathname;
  if (path === '/oauth2/token') return res({ access_token: 'mock', expires_in: 86400 });
  if (path === '/api/listings') {
    return res({
      results: properties.map((p, i) => ({
        _id: p.guestyListingId, title: p.name, accommodates: 16, bedrooms: [4, 4, 3][i], bathrooms: [4, 3, 2][i],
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
    const fare = nights * 395;
    // Mock promo code: WELCOME10 takes 10% off the fare.
    const coupon = String(b.coupons ?? '').toUpperCase();
    const discount = coupon === 'WELCOME10' ? -Math.round(fare * 0.1) : 0;
    return res({
      _id: `mockq-${Date.now()}`,
      coupons: discount ? [{ code: 'WELCOME10', type: 'percentage', adjustment: -10 }] : [],
      rates: { ratePlans: [{ ratePlan: {
        _id: 'mock-rp', days: Array.from({ length: nights }, (_, i) => ({ date: addDays(b.checkInDateLocalized, i), price: 395 })),
        money: { currency: 'USD', invoiceItems: [
          { title: 'Accommodation fare', amount: fare },
          ...(discount ? [{ title: 'Promo code WELCOME10', amount: discount }] : []),
          { title: 'Cleaning fee', amount: 175 }, { title: 'Taxes', amount: Math.round((fare + discount) * 0.12) },
        ] },
      } }] },
    });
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
