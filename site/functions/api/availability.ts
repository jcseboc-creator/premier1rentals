import { getCalendar } from '../../src/lib/guesty/client';
import { byListingId } from '../../src/config/properties';
import { isIsoDate, nightsBetween } from '../../src/lib/booking/dates';
import { guestyFetch, type Env } from '../_lib/env';
import { badRequest, json } from '../_lib/http';
import { guestyErrorResponse } from '../_lib/errors';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const q = new URL(request.url).searchParams;
  const listingId = q.get('listingId') ?? '';
  const from = q.get('from') ?? '';
  const to = q.get('to') ?? '';
  if (!byListingId(listingId)) return badRequest({ listingId: 'Unknown home.' });
  if (!isIsoDate(from) || !isIsoDate(to) || to < from || nightsBetween(from, to) > 400) {
    return badRequest({ range: 'Invalid date range.' });
  }
  try {
    const days = await getCalendar(env, listingId, from, to, guestyFetch(env));
    const minNights: Record<string, number> = {};
    for (const d of days) if (d.available) minNights[d.date] = d.minNights;
    return json(
      { blocked: days.filter((d) => !d.available).map((d) => d.date), minNights },
      200,
      { 'cache-control': 'public, max-age=300' },
    );
  } catch (err) {
    return guestyErrorResponse(err);
  }
};
