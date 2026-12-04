import { describe, it, expect, vi, afterEach } from 'vitest';
import worker from '../../workers/daily-rebuild/index';

afterEach(() => vi.unstubAllGlobals());

describe('daily rebuild worker', () => {
  it('POSTs to the deploy hook once', async () => {
    const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await worker.scheduled({} as never, { DEPLOY_HOOK_URL: 'https://api.cloudflare.com/hook/abc' }, {} as never);
    expect(fetchMock).toHaveBeenCalledWith('https://api.cloudflare.com/hook/abc', { method: 'POST' });
  });
  it('logs and does not throw when the hook fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 500 })));
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(worker.scheduled({} as never, { DEPLOY_HOOK_URL: 'https://x' }, {} as never)).resolves.toBeUndefined();
    expect(err).toHaveBeenCalled();
    err.mockRestore();
  });
});
