import { GuestyError, type GuestyEnv } from './types';

const TOKEN_URL = 'https://booking.guesty.com/oauth2/token';
const KEY = 'guesty:token';
const MARGIN_MS = 5 * 60 * 1000;

// One in-flight request per isolate, so simultaneous visitors share a token fetch.
// Guesty allows only ~3 token renewals per 24h.
let inflight: Promise<string> | null = null;
export const _resetTokenMemo = () => { inflight = null; };

export async function getToken(
  env: GuestyEnv,
  opts: { forceRefresh?: boolean; fetchFn?: typeof fetch } = {},
): Promise<string> {
  if (!opts.forceRefresh) {
    const cached = await env.GUESTY_KV.get(KEY);
    if (cached) {
      const { token, expiresAt } = JSON.parse(cached) as { token: string; expiresAt: number };
      if (expiresAt - Date.now() > MARGIN_MS) return token;
    }
  }
  if (!inflight) {
    inflight = requestToken(env, opts.fetchFn ?? fetch).finally(() => { inflight = null; });
  }
  return inflight;
}

async function requestToken(env: GuestyEnv, fetchFn: typeof fetch): Promise<string> {
  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    scope: 'booking_engine:api',
    client_id: env.GUESTY_CLIENT_ID,
    client_secret: env.GUESTY_CLIENT_SECRET,
  });
  let res: Response;
  try {
    res = await fetchFn(TOKEN_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      body: body.toString(),
    });
  } catch {
    throw new GuestyError('UNAVAILABLE', 0, '', 'token request failed');
  }
  if (res.status === 429) throw new GuestyError('RATE_LIMIT', 429, '', 'token rate limited');
  if (!res.ok) throw new GuestyError(res.status >= 500 ? 'UNAVAILABLE' : 'AUTH', res.status, '', 'token request rejected');
  const data = (await res.json()) as { access_token: string; expires_in: number };
  const expiresAt = Date.now() + data.expires_in * 1000;
  await env.GUESTY_KV.put(KEY, JSON.stringify({ token: data.access_token, expiresAt }), {
    expirationTtl: Math.max(60, data.expires_in - 300),
  });
  return data.access_token;
}
