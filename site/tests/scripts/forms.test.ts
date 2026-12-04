import { describe, it, expect, vi } from 'vitest';
import { sendWeb3Forms } from '../../src/scripts/forms';

describe('sendWeb3Forms', () => {
  it('posts access key, subject and fields as JSON', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ success: true }), { status: 200 }));
    const ok = await sendWeb3Forms({ Name: 'Ana' }, { accessKey: 'k', subject: 'Hello', fetchFn });
    expect(ok).toBe(true);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.web3forms.com/submit');
    expect(JSON.parse(String(init.body))).toEqual({ access_key: 'k', subject: 'Hello', from_name: 'Premier 1 Rentals website', Name: 'Ana' });
  });
  it('returns false on a non-200 or a network failure', async () => {
    expect(await sendWeb3Forms({}, { accessKey: 'k', subject: 's', fetchFn: vi.fn(async () => new Response('{}', { status: 500 })) })).toBe(false);
    expect(await sendWeb3Forms({}, { accessKey: 'k', subject: 's', fetchFn: vi.fn(async () => { throw new Error('x'); }) })).toBe(false);
  });
});
