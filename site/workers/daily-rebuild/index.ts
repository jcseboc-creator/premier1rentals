// Cloudflare cron Worker: rebuilds the Pages site daily so listing content from Guesty stays fresh.
interface Env { DEPLOY_HOOK_URL: string }

export default {
  async scheduled(_event: unknown, env: Env, _ctx: unknown): Promise<void> {
    try {
      const res = await fetch(env.DEPLOY_HOOK_URL, { method: 'POST' });
      if (!res.ok) console.error(`Deploy hook returned ${res.status}`);
    } catch (err) {
      console.error('Deploy hook failed', err);
    }
  },
};
