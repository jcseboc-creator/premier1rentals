import type { SiteConfig } from './site';
import type { PropertyBrand } from './properties';

const PLACEHOLDER = /^(REPLACE_|TODO_)|^1x0{20}AA$|^[123]x0{20}[AB]{2}$/;

/** Placeholder values that would silently break bookings if they reached production. */
export function launchProblems(site: SiteConfig, properties: PropertyBrand[]): string[] {
  const problems: string[] = [];
  if (PLACEHOLDER.test(site.web3formsKey)) problems.push('site.ts web3formsKey is still a placeholder');
  if (PLACEHOLDER.test(site.turnstileSiteKey)) problems.push('site.ts turnstileSiteKey is still the Cloudflare test key');
  for (const p of properties) {
    if (PLACEHOLDER.test(p.guestyListingId)) problems.push(`properties.ts guestyListingId for ${p.name} is still a placeholder`);
  }
  return problems;
}

/** Enforce on Cloudflare's production-branch build only. SKIP_LAUNCH_CHECK=1 allows a deliberate demo deploy. */
export function shouldEnforceLaunchCheck(env: Record<string, string | undefined>): boolean {
  return env.CF_PAGES_BRANCH === 'main' && env.SKIP_LAUNCH_CHECK !== '1';
}
