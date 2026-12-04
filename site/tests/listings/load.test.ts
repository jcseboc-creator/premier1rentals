import { describe, it, expect, vi } from 'vitest';
import { loadHomes } from '../../src/lib/listings/load';
import { properties } from '../../src/config/properties';

const live = (overrides: Record<string, unknown>[] = []) => ({
  listings: properties.map((p, i) => ({
    id: p.guestyListingId, title: `Live ${p.name}`, description: 'live', bedrooms: 4, bathrooms: 3, accommodates: 10,
    amenities: ['Pool'], photos: [{ url: 'https://assets.guesty.com/x.jpg' }], timezone: 'America/Los_Angeles', ...overrides[i],
  })),
});

describe('loadHomes', () => {
  it('uses fallback content when no source URL is configured', async () => {
    const homes = await loadHomes({});
    expect(homes.map((h) => h.brand.slug)).toEqual(properties.map((p) => p.slug));
    expect(homes[0].description).toContain('[PLACEHOLDER]');
  });

  it('uses live Guesty content from the listings endpoint', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify(live())));
    const homes = await loadHomes({ sourceUrl: 'https://premier1rentals.com/api/listings', fetchFn });
    expect(fetchFn).toHaveBeenCalledWith('https://premier1rentals.com/api/listings');
    expect(homes[1].title).toBe('Live The Palm Diamond');
    expect(homes[1].brand.slug).toBe('palm-diamond');
  });

  it('falls back and warns when the endpoint fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const homes = await loadHomes({ sourceUrl: 'https://x/api/listings', fetchFn: vi.fn(async () => new Response('', { status: 503 })) });
    expect(homes[0].description).toContain('[PLACEHOLDER]');
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('falls back per home when one listing is missing from Guesty', async () => {
    const data = live();
    data.listings.splice(2, 1);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const homes = await loadHomes({ sourceUrl: 'https://x/api/listings', fetchFn: vi.fn(async () => new Response(JSON.stringify(data))) });
    expect(homes[0].title).toContain('Live');
    expect(homes[2].description).toContain('[PLACEHOLDER]');
    warn.mockRestore();
  });

  it('keeps fallback photos when Guesty returns none', async () => {
    const homes = await loadHomes({
      sourceUrl: 'https://x/api/listings',
      fetchFn: vi.fn(async () => new Response(JSON.stringify(live([{ photos: [] }])))),
    });
    expect(homes[0].photos.length).toBeGreaterThan(0);
  });
});
