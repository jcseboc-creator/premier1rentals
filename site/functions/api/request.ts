import { createInquiry, createQuote } from '../../src/lib/guesty/client';
import { byListingId } from '../../src/config/properties';
import { todayIn } from '../../src/lib/booking/dates';
import { validateRequest } from '../../src/lib/booking/validate';
import { guestyFetch, type Env } from '../_lib/env';
import { badRequest, json, readJson, sameOrigin } from '../_lib/http';
import { verifyTurnstile } from '../_lib/turnstile';
import { guestyErrorResponse } from '../_lib/errors';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return json({ code: 'FORBIDDEN' }, 403);
  const body = await readJson(request);
  const home = byListingId(String((body as Record<string, unknown> | null)?.listingId ?? ''));
  if (!home) return badRequest({ listingId: 'Unknown home.' });

  const v = validateRequest(body, { maxGuests: home.maxGuests, today: todayIn('America/Los_Angeles') });
  if (!v.ok) return badRequest(v.errors);
  const r = v.value;

  const check = await verifyTurnstile(r.turnstileToken, env.TURNSTILE_SECRET, request.headers.get('cf-connecting-ip') ?? undefined);
  // The check itself failed (network or our config): don't lose the lead — the browser emails it instead.
  if (check === 'error') return guestyErrorResponse(new Error('Turnstile verification unavailable'));
  if (check === 'bot') return json({ code: 'BOT', message: 'Please complete the security check and try again.' }, 403);

  try {
    const f = guestyFetch(env);
    // Fresh quote at submit time: prices/availability may have changed since the guest looked.
    const quote = await createQuote(env, { listingId: r.listingId, checkIn: r.checkIn, checkOut: r.checkOut, guests: r.guests }, f);
    const inquiry = await createInquiry(env, quote, { firstName: r.firstName, lastName: r.lastName, email: r.email, phone: r.phone }, f);
    return json({ status: 'received', reservationId: inquiry.reservationId });
  } catch (err) {
    return guestyErrorResponse(err);
  }
};
