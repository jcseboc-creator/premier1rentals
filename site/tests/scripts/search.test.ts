import { describe, it, expect } from 'vitest';
import { buildSearchUrl } from '../../src/scripts/search';

describe('buildSearchUrl', () => {
  it('includes every filled field', () => {
    expect(buildSearchUrl({ destination: 'Mountain', checkIn: '2026-12-20', checkOut: '2026-12-23', guests: 4 }))
      .toBe('/stays?dest=Mountain&in=2026-12-20&out=2026-12-23&guests=4');
  });
  it('omits "any" destination and missing dates', () => {
    expect(buildSearchUrl({ destination: 'any', guests: 2 })).toBe('/stays?guests=2');
  });
  it('returns the bare stays page when nothing is chosen', () => {
    expect(buildSearchUrl({ destination: 'any' })).toBe('/stays');
  });
});
