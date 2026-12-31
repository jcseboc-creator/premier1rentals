import { createInstantReservation } from '../../src/lib/guesty/client';
import { priceStay } from '../../src/lib/booking/price-stay';
import { byListingId } from '../../src/config/properties';
import { todayIn } from '../../src/lib/booking/dates';
import { summarize } from '../../src/lib/booking/price';
import { validateBooking } from '../../src/lib/booking/validate';
import { GuestyError } from '../../src/lib/guesty/types';
import { BOOKING_UNCERTAIN } from '../../src/lib/booking/messages';
import { guestyFetch, type Env } from '../_lib/env';
import { badRequest, json, readJson, sameOrigin } from '../_lib/http';
import { verifyTurnstile } from '../_lib/turnstile';
import { guestyErrorResponse } from '../_lib/errors';

/** Instant booking: fresh quote (with promo code and chosen extras), refuse if extras changed or the total moved, then Guesty charges the card. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return json({ code: 'FORBIDDEN' }, 403);
  const body = await readJson(request);
  const home = byListingId(String((body as Record<string, unknown> | null)?.listingId ?? ''));
  if (!home) return badRequest({ listingId: 'Unknown home.' });

  const v = validateBooking(body, { maxGuests: home.maxGuests, today: todayIn('America/Los_Angeles') });
  if (!v.ok) return badRequest(v.errors);
  const r = v.value;

  const check = await verifyTurnstile(r.turnstileToken, env.TURNSTILE_SECRET, request.headers.get('cf-connecting-ip') ?? undefined);
  if (check === 'error') return json({ code: 'UNAVAILABLE', message: 'We couldn’t run the security check. Please try again in a moment.' }, 503);
  if (check === 'bot') return json({ code: 'BOT', message: 'Please complete the security check and try again.' }, 403);

  const f = guestyFetch(env);
  let quote;
  try {
    const priced = await priceStay(env, { listingId: r.listingId, checkIn: r.checkIn, checkOut: r.checkOut, guests: r.guests, coupon: r.coupon, upsellIds: r.upsellIds }, f);
    if (priced.rejectedUpsellIds.length) {
      return json({ code: 'EXTRAS_CHANGED', message: 'The extras for this stay have changed. Please review them and try again.' }, 409);
    }
    quote = priced.quote;
  } catch (err) {
    // Nothing charged yet: a plain outage is safe to report as one.
    return guestyErrorResponse(err);
  }
  if (Math.abs(quote.total - r.expectedTotal) > 0.5) {
    return json({ code: 'PRICE_CHANGED', message: 'The price for these dates has changed. Please review the new total.', quote, summary: summarize(quote) }, 409);
  }

  try {
    const res = await createInstantReservation(env, quote, { firstName: r.firstName, lastName: r.lastName, email: r.email, phone: r.phone }, r.ccToken, f);
    return json({ status: 'confirmed', reservationId: res.reservationId, confirmationCode: res.confirmationCode });
  } catch (err) {
    if (err instanceof GuestyError && ['PAYMENT', 'DATES_TAKEN', 'MIN_NIGHTS', 'TOO_MANY_GUESTS'].includes(err.code)) return guestyErrorResponse(err);
    // The card may or may not have been charged: never invite a retry or a silent fallback.
    console.error('Instant booking failed', err instanceof Error ? err.message : err);
    return json({ code: 'UNAVAILABLE', uncertain: true, message: BOOKING_UNCERTAIN }, 503);
  }
};
