// Web3Forms delivers form submissions to the inbox tied to the access key (free tier).
export async function sendWeb3Forms(
  payload: Record<string, string>,
  opts: { accessKey: string; subject: string; fetchFn?: typeof fetch },
): Promise<boolean> {
  try {
    const res = await (opts.fetchFn ?? fetch)('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ access_key: opts.accessKey, subject: opts.subject, from_name: 'Premier 1 Rentals website', ...payload }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
