import { describe, it, expect } from 'vitest';
import { launchProblems, shouldEnforceLaunchCheck } from '../src/config/launch-check';
import { site } from '../src/config/site';
import { properties } from '../src/config/properties';

const ready = {
  site: { ...site, web3formsKey: 'a1b2c3d4-real', turnstileSiteKey: '0x4AAAAAAAreal' },
  properties: properties.map((p, i) => ({ ...p, guestyListingId: `64f0real${i}` })),
};

describe('launch placeholder guard', () => {
  it('lists every placeholder still in the config', () => {
    const placeholders = {
      site: { ...site, web3formsKey: 'REPLACE_WITH_WEB3FORMS_KEY', turnstileSiteKey: '1x00000000000000000000AA' },
      properties: properties.map((p) => ({ ...p, guestyListingId: `TODO_GUESTY_ID_${p.slug}` })),
    };
    const problems = launchProblems(placeholders.site, placeholders.properties);
    expect(problems.join('\n')).toMatch(/web3formsKey/);
    expect(problems.join('\n')).toMatch(/turnstileSiteKey/);
    expect(problems.filter((p) => p.includes('guestyListingId'))).toHaveLength(3);
  });
  it('passes a fully filled-in config', () => {
    expect(launchProblems(ready.site, ready.properties)).toEqual([]);
  });
  it('enforces only on the production branch build, with an explicit escape hatch', () => {
    expect(shouldEnforceLaunchCheck({ CF_PAGES_BRANCH: 'main' })).toBe(true);
    expect(shouldEnforceLaunchCheck({ CF_PAGES_BRANCH: 'feat/website' })).toBe(false);
    expect(shouldEnforceLaunchCheck({})).toBe(false);
    expect(shouldEnforceLaunchCheck({ CF_PAGES_BRANCH: 'main', SKIP_LAUNCH_CHECK: '1' })).toBe(false);
  });
});
