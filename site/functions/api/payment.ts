import { getPaymentProvider } from '../../src/lib/guesty/client';
import { byListingId } from '../../src/config/properties';
import { guestyFetch, type Env } from '../_lib/env';
import { badRequest, json } from '../_lib/http';

/** Can this home take card payment for instant booking? Anything uncertain means "no" (the site falls back to requests). */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const listingId = new URL(request.url).searchParams.get('listingId') ?? '';
  if (!byListingId(listingId)) return badRequest({ listingId: 'Unknown home.' });
  try {
    const p = await getPaymentProvider(env, listingId, guestyFetch(env));
    return json({ ready: p.type === 'stripe' && p.active }, 200, { 'cache-control': 'public, max-age=300' });
  } catch {
    return json({ ready: false });
  }
};
