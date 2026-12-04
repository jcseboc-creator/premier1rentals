// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { launchProblems, shouldEnforceLaunchCheck } from './src/config/launch-check.ts';
import { site as siteConfig } from './src/config/site.ts';
import { properties } from './src/config/properties.ts';

/** Stops a production build that still has placeholder keys or listing IDs (see docs/launch-checklist.md). */
const launchGuard = {
  name: 'launch-guard',
  hooks: {
    'astro:build:start': () => {
      if (!shouldEnforceLaunchCheck(process.env)) return;
      const problems = launchProblems(siteConfig, properties);
      if (problems.length) {
        throw new Error(`Launch check failed — fix these before deploying to production:\n- ${problems.join('\n- ')}\n(Set SKIP_LAUNCH_CHECK=1 only for a deliberate demo deploy.)`);
      }
    },
  },
};

export default defineConfig({
  site: 'https://premier1rentals.com',
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'directory' },
  integrations: [launchGuard, sitemap({ filter: (page) => !page.includes('/404') })],
});
