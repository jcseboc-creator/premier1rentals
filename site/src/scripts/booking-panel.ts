import type { BookInput, RequestInput } from '../lib/booking/validate';
import type { PriceSummary } from '../lib/booking/price';
import type { Quote, Upsell } from '../lib/guesty/types';
import { BOOKING_UNCERTAIN, FALLBACK_RECEIVED, REQUEST_RECEIVED, bookedMessage } from '../lib/booking/messages';
import type { sendWeb3Forms } from './forms';

export type SubmitInput = Omit<RequestInput, 'listingId'>;
export interface SubmitResult {
  status: 'received' | 'fallback' | 'error';
  message: string;
  fieldErrors?: Record<string, string>;
}

export type BookingInput = Omit<BookInput, 'listingId'> & {
  /** For the email to info@ only; never sent to /api/book. */
  chargedExtraNames?: string[];
  requestedExtraTitles?: string[];
};
export interface QuoteResult { quote: Quote; summary: PriceSummary; upsells: Upsell[]; upsellsAvailable: boolean; appliedUpsellIds: string[] }
export interface BookResult {
  status: 'booked' | 'price-changed' | 'extras-changed' | 'uncertain' | 'error';
  /** For 'booked': whether the email to the host went out. */
  emailSent?: boolean;
  message: string;
  confirmationCode?: string;
  fieldErrors?: Record<string, string>;
  summary?: PriceSummary;
  quote?: Quote;
}

const PROTECTION_LABEL = {
  hold: '$500 security hold on the card (released 48 hours after check-out)',
  insurance: 'Trip insurance instead of the hold: send the guest the insurance details',
} as const;

interface Deps {
  fetchFn: typeof fetch;
  sendEmail: typeof sendWeb3Forms;
  listingId: string;
  propertyName: string;
  maxGuests: number;
  publicEmail: string;
  accessKey?: string;
}

const LIVE_PRICING_DOWN = 'We couldn’t load live prices just now. You can still send your request below, and we’ll confirm availability and the total personally.';
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- server JSON, read defensively below
const readJson = async (res: Response): Promise<any> => { try { return await res.json(); } catch { return {}; } };

export function createBookingController(d: Deps) {
  let inflight: Promise<SubmitResult> | null = null;
  let bookInflight: Promise<BookResult> | null = null;

  const emailPayload = (i: SubmitInput, extra: Record<string, string>) => ({
    Home: d.propertyName,
    'Check-in': i.checkIn,
    'Check-out': i.checkOut,
    Guests: String(i.guests),
    Name: `${i.firstName} ${i.lastName}`,
    Email: i.email,
    Phone: i.phone,
    'Guest message': i.message || '—',
    'OK to text': i.smsConsent ? 'Yes' : 'No',
    ...extra,
  });

  async function doSubmit(i: SubmitInput): Promise<SubmitResult> {
    let res: Response | null = null;
    try {
      res = await d.fetchFn('/api/request', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...i, listingId: d.listingId }),
      });
    } catch { res = null; }

    const body = res ? await readJson(res) : {};
    const send = (subject: string, extra: Record<string, string>) =>
      d.sendEmail(emailPayload(i, extra), { accessKey: d.accessKey ?? '', subject });

    if (res?.ok) {
      // Notification copy for the host; Guesty also notifies. A failed copy doesn't affect the guest.
      await send(`New booking request — ${d.propertyName} — ${i.checkIn} to ${i.checkOut}`, {
        'Guesty reservation': body.reservationId ?? '',
        Status: 'Pending approval in Guesty (Reservations → Inquiries)',
      });
      return { status: 'received', message: REQUEST_RECEIVED };
    }
    if (!res || res.status >= 500 || body.fallback) {
      const ok = await send(`ACTION NEEDED: booking request (not in Guesty) — ${d.propertyName} — ${i.checkIn} to ${i.checkOut}`, {
        Status: 'Guesty was unreachable. Check availability and create the reservation in Guesty manually.',
      });
      return ok
        ? { status: 'fallback', message: FALLBACK_RECEIVED }
        : { status: 'error', message: `We couldn't send your request just now. Please email us at ${d.publicEmail} and we'll help you book.` };
    }
    if (res.status === 400 && body.errors) {
      return { status: 'error', message: 'Please check the highlighted fields.', fieldErrors: body.errors };
    }
    return { status: 'error', message: body.message ?? 'Something went wrong. Please try again.' };
  }

  async function doBook(i: BookingInput): Promise<BookResult> {
    const { chargedExtraNames = [], requestedExtraTitles = [], ...toServer } = i;
    let res: Response | null = null;
    try {
      res = await d.fetchFn('/api/book', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...toServer, listingId: d.listingId }),
      });
    } catch { res = null; }
    const body = res ? await readJson(res) : {};
    const extra = {
      'Damage protection': PROTECTION_LABEL[i.protection],
      'Promo code': i.coupon || '—',
      'Extras charged': chargedExtraNames.join(', ') || '—',
      'Extras requested': requestedExtraTitles.join(', ') || '—',
    };
    // The booking stands even if this email can't be sent.
    const send = async (subject: string, more: Record<string, string>) => {
      try { return await d.sendEmail(emailPayload(i, { ...extra, ...more }), { accessKey: d.accessKey ?? '', subject }); } catch { return false; }
    };

    if (res?.ok) {
      const emailSent = await send(`New booking — ${d.propertyName} — ${i.checkIn} to ${i.checkOut}`, {
        'Confirmation code': body.confirmationCode ?? '',
        'Guesty reservation': body.reservationId ?? '',
        Status: 'Confirmed and paid in Guesty',
      });
      return { status: 'booked', message: bookedMessage(body.confirmationCode ?? ''), confirmationCode: body.confirmationCode ?? '', emailSent: emailSent === true };
    }
    if (res?.status === 409 && body.code === 'EXTRAS_CHANGED') {
      return { status: 'extras-changed', message: body.message ?? 'The extras for this stay have changed. Please review them and try again.' };
    }
    if (res?.status === 409 && body.code === 'PRICE_CHANGED') {
      return { status: 'price-changed', message: body.message ?? 'The price has changed.', summary: body.summary, quote: body.quote };
    }
    if (res?.status === 400 && body.errors) {
      return { status: 'error', message: 'Please check the highlighted fields.', fieldErrors: body.errors };
    }
    if (res && res.status < 500 && !body.uncertain) {
      return { status: 'error', message: body.message ?? 'Something went wrong. Please try again.' };
    }
    await send(`ACTION NEEDED: booking may have failed — ${d.propertyName} — ${i.checkIn} to ${i.checkOut}`, {
      Status: 'The site could not confirm this booking. Check Guesty for a reservation for this guest before contacting them; they were told not to retry.',
    });
    return { status: 'uncertain', message: BOOKING_UNCERTAIN };
  }

  return {
    /** True only when this home has an active Stripe processor in Guesty. */
    async paymentReady(): Promise<boolean> {
      try {
        const res = await d.fetchFn(`/api/payment?listingId=${encodeURIComponent(d.listingId)}`);
        return res.ok && ((await res.json()) as { ready?: boolean }).ready === true;
      } catch { return false; }
    },

    book(i: BookingInput): Promise<BookResult> {
      if (!bookInflight) bookInflight = doBook(i).finally(() => { bookInflight = null; });
      return bookInflight;
    },

    async loadAvailability(from: string, to: string): Promise<string[]> {
      try {
        const res = await d.fetchFn(`/api/availability?listingId=${encodeURIComponent(d.listingId)}&from=${from}&to=${to}`);
        if (!res.ok) return [];
        return ((await res.json()) as { blocked: string[] }).blocked ?? [];
      } catch { return []; }
    },

    /** canRequest: live pricing is down, but the guest can still send a request (it falls back to email). */
    async requestQuote(checkIn: string, checkOut: string, guests: number, coupon?: string, upsellIds: string[] = []): Promise<QuoteResult | { error: string; canRequest?: true }> {
      try {
        const res = await d.fetchFn('/api/quote', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ listingId: d.listingId, checkIn, checkOut, guests, ...(coupon ? { coupon } : {}), ...(upsellIds.length ? { upsellIds } : {}) }),
        });
        const body = await readJson(res);
        if (res.ok) return { upsells: [], upsellsAvailable: false, appliedUpsellIds: [], ...body };
        if (res.status >= 500 || body.fallback) return { error: LIVE_PRICING_DOWN, canRequest: true };
        if (body.errors) return { error: Object.values(body.errors as Record<string, string>)[0] };
        return { error: body.message ?? 'We couldn’t price those dates. Please try again.' };
      } catch {
        return { error: LIVE_PRICING_DOWN, canRequest: true };
      }
    },

    submit(i: SubmitInput): Promise<SubmitResult> {
      if (!inflight) inflight = doSubmit(i).finally(() => { inflight = null; });
      return inflight;
    },
  };
}
