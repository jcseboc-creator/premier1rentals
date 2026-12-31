/**
 * Checkout extras that guests request and Netty confirms and charges afterwards.
 * Charged extras (pool heating, spa) come from Guesty upsells, with their prices set in Guesty;
 * the fallback entries below are shown as requests only when Guesty's upsells can't be loaded.
 */
export interface RequestExtra { id: string; title: string; price: string }

const housekeeping: RequestExtra = { id: 'housekeeping', title: 'Extra housekeeping', price: '$200 per clean' };
const earlyCheckin: RequestExtra = { id: 'early-checkin', title: 'Early check-in', price: 'Based on nightly rate, subject to availability' };
const lateCheckout: RequestExtra = { id: 'late-checkout', title: 'Late check-out', price: 'Based on nightly rate, subject to availability' };
const hibachi: RequestExtra = { id: 'hibachi', title: 'Hibachi chef', price: 'Priced on request' };
const teaParty: RequestExtra = { id: 'tea-party', title: 'Tea party', price: 'From $75 per guest' };
const groceries: RequestExtra = { id: 'groceries', title: 'Pre-arrival grocery concierge', price: '$95–$150 by grocery total' };
const liftTickets: RequestExtra = { id: 'lift-tickets', title: 'Discounted lift tickets', price: 'Snow Summit, Bear Mountain or Snow Valley' };

const REQUESTS: Record<string, RequestExtra[]> = {
  'palm-diamond': [housekeeping, earlyCheckin, lateCheckout, hibachi, teaParty, groceries],
  'rivers-ace': [housekeeping, earlyCheckin, lateCheckout],
  'summit-social-lodge': [housekeeping, earlyCheckin, lateCheckout, liftTickets, hibachi],
};

// Only used when Guesty's upsells are unavailable. Keep in step with the prices set in Guesty.
const FALLBACK_CHARGED: Record<string, RequestExtra[]> = {
  'palm-diamond': [{ id: 'pool-heating', title: 'Pool heating', price: '$150 / night, confirmed separately' }],
  'rivers-ace': [{ id: 'spa', title: 'Spa', price: '$75 / night, confirmed separately' }],
};

export const requestExtrasFor = (slug: string): RequestExtra[] => REQUESTS[slug] ?? [];
export const fallbackChargedFor = (slug: string): RequestExtra[] => FALLBACK_CHARGED[slug] ?? [];
