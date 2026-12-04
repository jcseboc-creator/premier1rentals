/** 'human' = token valid; 'bot' = token missing or rejected; 'error' = the check itself failed (network or our config). */
export type TurnstileResult = 'human' | 'bot' | 'error';

const CONFIG_ERRORS = ['missing-input-secret', 'invalid-input-secret', 'internal-error'];

export async function verifyTurnstile(token: string, secret: string, ip?: string, fetchFn: typeof fetch = fetch): Promise<TurnstileResult> {
  if (!token) return 'bot';
  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set('remoteip', ip);
  try {
    const res = await fetchFn('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    const data = (await res.json()) as { success?: boolean; 'error-codes'?: string[] };
    if (data.success === true) return 'human';
    return (data['error-codes'] ?? []).some((c) => CONFIG_ERRORS.includes(c)) ? 'error' : 'bot';
  } catch {
    return 'error';
  }
}
