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

import { parseSearchParams, filterHomes } from '../../src/scripts/search';

describe('parseSearchParams', () => {
  it('reads valid params', () => {
    expect(parseSearchParams(new URLSearchParams('dest=Desert&in=2099-01-10&out=2099-01-13&guests=4')))
      .toEqual({ dest: 'Desert', checkIn: '2099-01-10', checkOut: '2099-01-13', guests: 4 });
  });
  it('drops invalid dates, reversed ranges, bad guests and unknown destinations', () => {
    expect(parseSearchParams(new URLSearchParams('dest=Moon&in=2099-02-30&out=2099-03-01&guests=abc'))).toEqual({ dest: 'any' });
    expect(parseSearchParams(new URLSearchParams('in=2099-03-05&out=2099-03-01'))).toEqual({ dest: 'any' });
  });
});

describe('filterHomes', () => {
  const homes = [
    { accommodates: 12, brand: { collection: 'Mountain' } },
    { accommodates: 10, brand: { collection: 'Desert' } },
    { accommodates: 8, brand: { collection: 'River' } },
  ] as never[];
  it('filters by guest capacity', () => {
    expect(filterHomes(homes, { dest: 'any', guests: 11 })).toHaveLength(1);
  });
  it('filters by destination', () => {
    const r = filterHomes(homes, { dest: 'Desert' }) as { brand: { collection: string } }[];
    expect(r.map((h) => h.brand.collection)).toEqual(['Desert']);
  });
});
