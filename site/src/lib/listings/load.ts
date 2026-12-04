import { properties, type PropertyBrand } from '../../config/properties';
import type { Listing } from '../guesty/types';
import fallback from '../../data/listings.fallback.json';

export interface Home extends Listing {
  brand: PropertyBrand;
}

/**
 * Listing content for the static build.
 * Reads the deployed site's /api/listings (which reuses the cached Guesty token —
 * Guesty allows only ~3 token renewals a day), else the committed fallback.
 * The build never fails because of Guesty.
 */
export async function loadHomes(
  opts: { sourceUrl?: string; fetchFn?: typeof fetch } = { sourceUrl: process.env.LISTINGS_SOURCE_URL },
): Promise<Home[]> {
  const fallbackById = new Map((fallback as Listing[]).map((l) => [l.id, l]));
  let live = new Map<string, Listing>();

  if (opts.sourceUrl) {
    try {
      const res = await (opts.fetchFn ?? fetch)(opts.sourceUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { listings: Listing[] };
      live = new Map(data.listings.map((l) => [l.id, l]));
    } catch (err) {
      console.warn(`[listings] Using fallback content: ${(err as Error).message}`);
    }
  }

  return properties.map((brand) => {
    const fb = fallbackById.get(brand.guestyListingId) ?? (fallback as Listing[])[properties.indexOf(brand)];
    const l = live.get(brand.guestyListingId);
    if (opts.sourceUrl && live.size && !l) console.warn(`[listings] ${brand.name} not found in Guesty; using fallback.`);
    const merged: Listing = l ? { ...l, photos: l.photos.length ? l.photos : fb.photos } : fb;
    return { ...merged, brand };
  });
}
