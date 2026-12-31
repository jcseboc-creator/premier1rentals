import { nightsBetween } from '../booking/dates';
import { getToken } from './token';
import {
  GuestyError,
  type CalendarDay,
  type GuestDetails,
  type GuestyEnv,
  type GuestyErrorCode,
  type InquiryResult,
  type InstantResult,
  type Listing,
  type PaymentProvider,
  type Quote,
  type Upsell,
} from './types';
import { guestMessageFor } from '../booking/messages';

// All Booking Engine API paths and payload shapes live in this file only.
// Reference: https://booking-api-docs.guesty.com (checked 2026-12-05).
const BASE = 'https://booking.guesty.com/api';
const LISTING_FIELDS = [
  '_id', 'title', 'accommodates', 'bedrooms', 'bathrooms', 'amenities', 'pictures', 'picture',
  'publicDescription', 'timezone', 'prices', 'terms', 'defaultCheckInTime', 'defaultCheckOutTime',
].join(' ');

type FetchFn = typeof fetch;

function mapError(status: number, message: string): GuestyErrorCode {
  if (status === 401 || status === 403) return 'AUTH';
  if (status === 429) return 'RATE_LIMIT';
  if (status === 0 || status >= 500) return 'UNAVAILABLE';
  if (/min(imum)?[\s_-]*(of\s*)?nights?|minNights/i.test(message)) return 'MIN_NIGHTS';
  if (/card|declin|insufficient funds|cvc|payment (failed|declined)|PAYMENT_FAILED/i.test(message)) return 'PAYMENT';
  if (/not available|unavailable|availability|already (booked|reserved)/i.test(message)) return 'DATES_TAKEN';
  if (/occupan|accommodat|too many guests|(guests?|guestsCount).{0,40}(exceed|max)|max(imum)?.{0,20}guests/i.test(message)) return 'TOO_MANY_GUESTS';
  if (status >= 400 && status < 500) return 'BAD_REQUEST';
  return 'UNKNOWN';
}

function toError(status: number, message: string): GuestyError {
  const code = mapError(status, message);
  const minMatch = message.match(/(\d+)/);
  const detail = code === 'MIN_NIGHTS' && minMatch ? { minNights: Number(minMatch[1]) } : {};
  return new GuestyError(code, status, guestMessageFor(code, detail), message || `HTTP ${status}`);
}

/** `noRenew`: a 401 is reported, not treated as an expired token (pilot endpoints answer 401 for missing scope). */
async function call<T>(env: GuestyEnv, path: string, init: RequestInit, fetchFn: FetchFn, opts: { noRenew?: boolean } = {}): Promise<T> {
  const attempt = async (token: string) => {
    try {
      return await fetchFn(`${BASE}${path}`, {
        ...init,
        headers: {
          accept: 'application/json',
          ...(init.body ? { 'content-type': 'application/json' } : {}),
          authorization: `Bearer ${token}`,
        },
      });
    } catch {
      throw toError(0, 'network error');
    }
  };

  const token = await getToken(env, { fetchFn });
  let res = await attempt(token);
  if (res.status === 401 && !opts.noRenew) res = await attempt(await getToken(env, { fetchFn, rejected: token }));

  if (!res.ok) {
    let message = '';
    try {
      const body = (await res.json()) as { error?: { message?: string; code?: string }; message?: string };
      message = [body.error?.code, body.error?.message ?? body.message].filter(Boolean).join(': ');
    } catch { /* non-JSON error body */ }
    throw toError(res.status, message);
  }
  return (await res.json()) as T;
}

/* ---------- Listings ---------- */

interface RawListing {
  _id: string;
  title?: string;
  accommodates?: number;
  bedrooms?: number;
  bathrooms?: number | Record<string, number>;
  amenities?: string[];
  timezone?: string;
  pictures?: { original?: string; large?: string; regular?: string; caption?: string }[];
  publicDescription?: { summary?: string; space?: string; neighborhood?: string; houseRules?: string };
  prices?: { basePrice?: number; currency?: string };
  terms?: { cancellation?: string };
  defaultCheckInTime?: string;
  defaultCheckOutTime?: string;
}

function toListing(r: RawListing): Listing {
  const baths = typeof r.bathrooms === 'number'
    ? r.bathrooms
    : Object.values(r.bathrooms ?? {}).reduce((a, b) => a + (Number(b) || 0), 0);
  const d = r.publicDescription ?? {};
  return {
    id: r._id,
    title: r.title ?? '',
    description: [d.summary, d.space, d.neighborhood].filter(Boolean).join('\n\n'),
    bedrooms: r.bedrooms ?? 0,
    bathrooms: baths,
    accommodates: r.accommodates ?? 0,
    amenities: r.amenities ?? [],
    photos: (r.pictures ?? [])
      .map((p) => ({ url: p.large ?? p.original ?? p.regular ?? '', caption: p.caption || undefined }))
      .filter((p) => p.url),
    houseRules: d.houseRules || undefined,
    cancellationPolicy: r.terms?.cancellation || undefined,
    checkInTime: r.defaultCheckInTime || undefined,
    checkOutTime: r.defaultCheckOutTime || undefined,
    timezone: r.timezone ?? 'America/Los_Angeles',
    basePrice: r.prices?.basePrice,
    currency: r.prices?.currency,
  };
}

export async function listListings(env: GuestyEnv, fetchFn: FetchFn = fetch): Promise<Listing[]> {
  const q = new URLSearchParams({ limit: '100', fields: LISTING_FIELDS });
  const data = await call<{ results: RawListing[] }>(env, `/listings?${q}`, { method: 'GET' }, fetchFn);
  return data.results.map(toListing);
}

/* ---------- Calendar ---------- */

export async function getCalendar(
  env: GuestyEnv, listingId: string, from: string, to: string, fetchFn: FetchFn = fetch,
): Promise<CalendarDay[]> {
  const path = `/listings/${encodeURIComponent(listingId)}/calendar?from=${from}&to=${to}`;
  const days = await call<{ date: string; status: string; minNights?: number }[]>(env, path, { method: 'GET' }, fetchFn);
  return days.map((d) => ({ date: d.date, available: d.status === 'available', minNights: d.minNights ?? 1 }));
}

/* ---------- Quotes + inquiries ---------- */

interface RawQuote {
  _id: string;
  coupons?: { code?: string }[];
  rates: {
    ratePlans: {
      inquiryId?: string;
      ratePlan: {
        _id: string;
        days?: { date: string; price: number }[];
        money: {
          currency: string;
          hostPayout?: number;
          invoiceItems?: { title: string; amount: number }[];
        };
      };
    }[];
  };
}

type QuoteInput = { listingId: string; checkIn: string; checkOut: string; guests: number; coupon?: string };

function toQuote(raw: RawQuote, input: QuoteInput): Quote {
  const entry = raw.rates?.ratePlans?.[0];
  const plan = entry?.ratePlan;
  if (!plan) throw toError(400, 'not available: no rate plan returned');
  const coupon = input.coupon;
  const lines = (plan.money.invoiceItems ?? []).map((i) => ({ label: i.title, amount: i.amount }));
  const total = lines.length ? lines.reduce((a, l) => a + l.amount, 0) : plan.money.hostPayout ?? 0;
  return {
    id: raw._id,
    ratePlanId: plan._id,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    nights: nightsBetween(input.checkIn, input.checkOut),
    guests: input.guests,
    currency: plan.money.currency,
    lines,
    total: Math.round(total * 100) / 100,
    listingId: input.listingId,
    ...(entry.inquiryId ? { inquiryId: entry.inquiryId } : {}),
    ...(coupon ? { coupon: { code: coupon, applied: (raw.coupons ?? []).some((c) => c.code?.toUpperCase() === coupon.toUpperCase()) } } : {}),
  };
}

export async function createQuote(env: GuestyEnv, input: QuoteInput, fetchFn: FetchFn = fetch): Promise<Quote> {
  const coupon = input.coupon?.trim() || undefined;
  const raw = await call<RawQuote>(env, '/reservations/quotes', {
    method: 'POST',
    body: JSON.stringify({
      listingId: input.listingId,
      checkInDateLocalized: input.checkIn,
      checkOutDateLocalized: input.checkOut,
      guestsCount: input.guests,
      ...(coupon ? { coupons: coupon } : {}),
    }),
  }, fetchFn);
  return toQuote(raw, { ...input, coupon });
}

/* ---------- Upsells ([Pilot] endpoints; checked 2026-12-31) ---------- */

interface RawUpsell { _id?: string; name?: string; price?: number; multiplier?: string; isPercentage?: boolean }
const UNIT: Record<string, Upsell['unit']> = { PER_NIGHT: 'night', PER_STAY: 'stay' };

/** Upsells Guesty offers for this quote. Per-guest and percentage fees are skipped: checkout can't price them. */
export async function listUpsells(env: GuestyEnv, quote: Quote, fetchFn: FetchFn = fetch): Promise<Upsell[]> {
  if (!quote.inquiryId || !quote.listingId) {
    console.warn('Upsells skipped: quote has no inquiryId');
    return [];
  }
  const path = `/reservations/upsell/${encodeURIComponent(quote.inquiryId)}/${encodeURIComponent(quote.listingId)}/fee`;
  const data = await call<RawUpsell[] | RawUpsell>(env, path, { method: 'GET' }, fetchFn, { noRenew: true });
  const list = Array.isArray(data) ? data : data ? [data] : [];
  return list.flatMap((u) => {
    const unit = UNIT[u.multiplier ?? ''];
    if (!u._id || !u.name || typeof u.price !== 'number' || !unit || u.isPercentage) return [];
    return [{ id: u._id, name: u.name, amount: u.price, unit }];
  });
}

/** Sets the quote's upsells to exactly these fee ids, then re-reads the quote for its new total. */
export async function applyUpsells(env: GuestyEnv, quote: Quote, feeIds: string[], fetchFn: FetchFn = fetch): Promise<Quote> {
  if (!feeIds.length) return quote;
  const set = await call<{ success?: boolean }>(env, `/reservations/upsell/${encodeURIComponent(quote.id)}`, {
    method: 'POST',
    body: JSON.stringify({ additionalFeeIds: feeIds, ratePlanIds: [quote.ratePlanId] }),
  }, fetchFn, { noRenew: true });
  if (set?.success === false) throw new Error('Guesty did not apply the upsells');
  const raw = await call<RawQuote>(env, `/reservations/quotes/${encodeURIComponent(quote.id)}`, { method: 'GET' }, fetchFn);
  return toQuote(raw, {
    listingId: quote.listingId ?? '', checkIn: quote.checkIn, checkOut: quote.checkOut, guests: quote.guests, coupon: quote.coupon?.code,
  });
}

const acceptedPolicy = () => {
  const now = new Date().toISOString();
  return {
    termsAndConditions: { isAccepted: true, dateOfAcceptance: now },
    privacy: { isAccepted: true, dateOfAcceptance: now, version: 1 },
  };
};

/** Instant booking: Guesty charges the card (a Stripe pm_… token, single use) and confirms the reservation. */
export async function createInstantReservation(
  env: GuestyEnv, quote: Quote, guest: GuestDetails, ccToken: string, fetchFn: FetchFn = fetch,
): Promise<InstantResult> {
  const res = await call<{ _id: string; status: string; confirmationCode: string }>(
    env, `/reservations/quotes/${encodeURIComponent(quote.id)}/instant`,
    { method: 'POST', body: JSON.stringify({ ratePlanId: quote.ratePlanId, ccToken, guest, policy: acceptedPolicy() }) },
    fetchFn,
  );
  return { reservationId: res._id, confirmationCode: res.confirmationCode, status: res.status };
}

/* ---------- Payments ---------- */

export async function getPaymentProvider(env: GuestyEnv, listingId: string, fetchFn: FetchFn = fetch): Promise<PaymentProvider> {
  const r = await call<{ providerType?: string; providerAccountId?: string; status?: string }>(
    env, `/listings/${encodeURIComponent(listingId)}/payment-provider`, { method: 'GET' }, fetchFn,
  );
  return { type: r.providerType ?? '', ...(r.providerAccountId ? { accountId: r.providerAccountId } : {}), active: r.status === 'ACTIVE' };
}

export async function createInquiry(
  env: GuestyEnv, quote: Quote, guest: GuestDetails, fetchFn: FetchFn = fetch,
): Promise<InquiryResult> {
  const res = await call<{ _id: string; status: string }>(env, `/reservations/quotes/${encodeURIComponent(quote.id)}/inquiry`, {
    method: 'POST',
    body: JSON.stringify({ ratePlanId: quote.ratePlanId, guest, policy: acceptedPolicy() }),
  }, fetchFn);
  return { reservationId: res._id, status: res.status };
}
