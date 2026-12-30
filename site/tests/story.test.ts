import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('Netty’s story', () => {
  for (const page of ['src/pages/about.astro', 'src/pages/index.astro']) {
    it(`${page} has story text, not a placeholder`, () => {
      const src = readFileSync(page, 'utf8');
      expect(src).not.toContain('[PLACEHOLDER');
      expect(src).toContain('cared for');
    });
  }
});
