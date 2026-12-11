import { createQuote } from '../../src/lib/guesty/client';
import { byListingId } from '../../src/config/properties';
import { isIsoDate } from '../../src/lib/booking/dates';
import { normalizeCoupon } from '../../src/lib/booking/validate';
import { summarize } from '../../src/lib/booking/price';
import { guestyFetch, type Env } from '../_lib/env';
import { badRequest, json, readJson, sameOrigin } from '../_lib/http';
import { guestyErrorResponse } from '../_lib/errors';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return json({ code: 'FORBIDDEN' }, 403);
  const b = (await readJson(request)) as Record<string, unknown> | null;
  const listingId = String(b?.listingId ?? '');
  const checkIn = String(b?.checkIn ?? '');
  const checkOut = String(b?.checkOut ?? '');
  const guests = Number(b?.guests);
  const home = byListingId(listingId);
  if (!home) return badRequest({ listingId: 'Unknown home.' });
  if (!isIsoDate(checkIn) || !isIsoDate(checkOut) || checkOut <= checkIn) return badRequest({ dates: 'Choose check-in and check-out dates.' });
  if (!Number.isInteger(guests) || guests < 1 || guests > home.maxGuests) return badRequest({ guests: `Choose 1–${home.maxGuests} guests.` });
  try {
    const quote = await createQuote(env, { listingId, checkIn, checkOut, guests, coupon: normalizeCoupon(b?.coupon) }, guestyFetch(env));
    return json({ quote, summary: summarize(quote) });
  } catch (err) {
    return guestyErrorResponse(err);
  }
};
