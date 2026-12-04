import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

describe('brand tokens', () => {
  it('defines the exact brand palette', () => {
    const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
    expect(css).toContain('--gold: #D4B477');
    expect(css).toContain('--ivory: #F7F1E3');
    expect(css).toContain('--charcoal: #252525');
  });
});
