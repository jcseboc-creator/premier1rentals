import { applyUpsells, createQuote, listUpsells } from '../guesty/client';
import type { GuestyEnv, Quote, Upsell } from '../guesty/types';

export interface PricedStay {
  quote: Quote;
  /** Extras Guesty offers for this stay (empty when unavailable). */
  upsells: Upsell[];
  /** False when Guesty's upsell lookup failed; checkout then treats charged extras as requests. */
  upsellsAvailable: boolean;
  /** Chosen ids that weren't applied because Guesty didn't offer them. */
  rejectedUpsellIds: string[];
  /** Ids actually added to the quote; checkout ticks exactly these. */
  appliedUpsellIds: string[];
}

export interface StayInput {
  listingId: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  coupon?: string;
  upsellIds?: string[];
}

/**
 * Prices a stay with the chosen extras. Used by both /api/quote and /api/book, so the total a guest
 * sees and the total Guesty charges come from the same steps. Upsell problems never block the stay.
 */
export async function priceStay(env: GuestyEnv, input: StayInput, fetchFn: typeof fetch = fetch): Promise<PricedStay> {
  const chosen = input.upsellIds ?? [];
  const quote = await createQuote(
    env, { listingId: input.listingId, checkIn: input.checkIn, checkOut: input.checkOut, guests: input.guests, coupon: input.coupon }, fetchFn,
  );

  let upsells: Upsell[];
  try {
    upsells = await listUpsells(env, quote, fetchFn);
  } catch (err) {
    console.warn('Upsells unavailable', err instanceof Error ? err.message : err);
    return { quote, upsells: [], upsellsAvailable: false, rejectedUpsellIds: [...chosen], appliedUpsellIds: [] };
  }

  const offered = new Set(upsells.map((u) => u.id));
  const apply = chosen.filter((id) => offered.has(id));
  const rejectedUpsellIds = chosen.filter((id) => !offered.has(id));
  if (!apply.length) return { quote, upsells, upsellsAvailable: true, rejectedUpsellIds, appliedUpsellIds: [] };

  try {
    return { quote: await applyUpsells(env, quote, apply, fetchFn), upsells, upsellsAvailable: true, rejectedUpsellIds, appliedUpsellIds: apply };
  } catch (err) {
    console.warn('Applying upsells failed', err instanceof Error ? err.message : err);
    return { quote, upsells: [], upsellsAvailable: false, rejectedUpsellIds: [...chosen], appliedUpsellIds: [] };
  }
}
