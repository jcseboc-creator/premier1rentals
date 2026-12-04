import { listListings } from '../../src/lib/guesty/client';
import { guestyFetch, type Env } from '../_lib/env';
import { json } from '../_lib/http';
import { guestyErrorResponse } from '../_lib/errors';

const KEY = 'guesty:listings';
const TTL = 3600;

// Used by the site build (daily) so the build never spends a Guesty token of its own.
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const cached = await env.GUESTY_KV.get(KEY);
  if (cached) return json({ listings: JSON.parse(cached) }, 200, { 'cache-control': `public, max-age=${TTL}` });
  try {
    const listings = await listListings(env, guestyFetch(env));
    await env.GUESTY_KV.put(KEY, JSON.stringify(listings), { expirationTtl: TTL });
    return json({ listings }, 200, { 'cache-control': `public, max-age=${TTL}` });
  } catch (err) {
    return guestyErrorResponse(err);
  }
};
