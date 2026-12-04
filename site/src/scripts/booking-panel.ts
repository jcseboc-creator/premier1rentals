import type { RequestInput } from '../lib/booking/validate';
import type { PriceSummary } from '../lib/booking/price';
import type { Quote } from '../lib/guesty/types';
import { FALLBACK_RECEIVED, REQUEST_RECEIVED } from '../lib/booking/messages';
import type { sendWeb3Forms } from './forms';

export type SubmitInput = Omit<RequestInput, 'listingId'>;
export interface SubmitResult {
  status: 'received' | 'fallback' | 'error';
  message: string;
  fieldErrors?: Record<string, string>;
}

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
const readJson = async (res: Response) => { try { return await res.json(); } catch { return {}; } };

export function createBookingController(d: Deps) {
  let inflight: Promise<SubmitResult> | null = null;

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

  return {
    async loadAvailability(from: string, to: string): Promise<string[]> {
      try {
        const res = await d.fetchFn(`/api/availability?listingId=${encodeURIComponent(d.listingId)}&from=${from}&to=${to}`);
        if (!res.ok) return [];
        return ((await res.json()) as { blocked: string[] }).blocked ?? [];
      } catch { return []; }
    },

    /** canRequest: live pricing is down, but the guest can still send a request (it falls back to email). */
    async requestQuote(checkIn: string, checkOut: string, guests: number): Promise<{ quote: Quote; summary: PriceSummary } | { error: string; canRequest?: true }> {
      try {
        const res = await d.fetchFn('/api/quote', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ listingId: d.listingId, checkIn, checkOut, guests }),
        });
        const body = await readJson(res);
        if (res.ok) return body;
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
