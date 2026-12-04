import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getToken, _resetTokenMemo } from '../../src/lib/guesty/token';
import { GuestyError } from '../../src/lib/guesty/types';
import { memoryKV } from './kv';

const tokenResponse = () =>
  new Response(JSON.stringify({ token_type: 'Bearer', expires_in: 86400, access_token: 'fresh-token', scope: 'booking_engine:api' }), { status: 200 });

const env = (kv = memoryKV()) => ({ GUESTY_CLIENT_ID: 'id', GUESTY_CLIENT_SECRET: 'secret', GUESTY_KV: kv });

beforeEach(() => _resetTokenMemo());

describe('getToken', () => {
  it('returns cached token without fetching', async () => {
    const kv = memoryKV({ 'guesty:token': JSON.stringify({ token: 'cached', expiresAt: Date.now() + 3_600_000 }) });
    const fetchFn = vi.fn();
    expect(await getToken(env(kv), { fetchFn })).toBe('cached');
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('fetches and stores token when cache empty', async () => {
    const kv = memoryKV();
    const fetchFn = vi.fn(async () => tokenResponse());
    expect(await getToken(env(kv), { fetchFn })).toBe('fresh-token');
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://booking.guesty.com/oauth2/token');
    expect(String(init.body)).toContain('scope=booking_engine%3Aapi');
    expect(String(init.body)).toContain('grant_type=client_credentials');
    expect(kv.puts[0].key).toBe('guesty:token');
  });

  it('refetches when cached token is within 5 minutes of expiry', async () => {
    const kv = memoryKV({ 'guesty:token': JSON.stringify({ token: 'old', expiresAt: Date.now() + 60_000 }) });
    const fetchFn = vi.fn(async () => tokenResponse());
    expect(await getToken(env(kv), { fetchFn })).toBe('fresh-token');
  });

  it('concurrent callers share one token request', async () => {
    const fetchFn = vi.fn(async () => tokenResponse());
    const e = env();
    const tokens = await Promise.all(Array.from({ length: 5 }, () => getToken(e, { fetchFn })));
    expect(new Set(tokens)).toEqual(new Set(['fresh-token']));
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('forceRefresh ignores cache', async () => {
    const kv = memoryKV({ 'guesty:token': JSON.stringify({ token: 'cached', expiresAt: Date.now() + 3_600_000 }) });
    const fetchFn = vi.fn(async () => tokenResponse());
    expect(await getToken(env(kv), { fetchFn, forceRefresh: true })).toBe('fresh-token');
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('token endpoint 429 throws GuestyError RATE_LIMIT', async () => {
    const fetchFn = vi.fn(async () => new Response('{}', { status: 429 }));
    const err = await getToken(env(), { fetchFn }).catch((e) => e);
    expect(err).toBeInstanceOf(GuestyError);
    expect(err.code).toBe('RATE_LIMIT');
  });
  it('after a 401, reuses a token another request already renewed', async () => {
    const kv = memoryKV({ 'guesty:token': JSON.stringify({ token: 'renewed-elsewhere', expiresAt: Date.now() + 3_600_000 }) });
    const fetchFn = vi.fn(async () => tokenResponse());
    expect(await getToken(env(kv), { fetchFn, rejected: 'old' })).toBe('renewed-elsewhere');
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('after a 401, renews when the stored token is the one that was rejected', async () => {
    const kv = memoryKV({ 'guesty:token': JSON.stringify({ token: 'old', expiresAt: Date.now() + 3_600_000 }) });
    const fetchFn = vi.fn(async () => tokenResponse());
    expect(await getToken(env(kv), { fetchFn, rejected: 'old' })).toBe('fresh-token');
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('after a failed renewal, waits out a cool-down instead of asking Guesty again on every visit', async () => {
    const kv = memoryKV();
    const fetchFn = vi.fn(async () => new Response('{}', { status: 429 }));
    await expect(getToken(env(kv), { fetchFn })).rejects.toMatchObject({ code: 'RATE_LIMIT' });
    _resetTokenMemo();
    await expect(getToken(env(kv), { fetchFn })).rejects.toMatchObject({ code: 'RATE_LIMIT' });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const cool = kv.puts.find((p) => p.key === 'guesty:token-cooldown');
    expect((cool?.opts as { expirationTtl: number }).expirationTtl).toBeGreaterThanOrEqual(60);
  });
});
