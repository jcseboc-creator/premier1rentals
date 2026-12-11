import { isIsoDate } from './dates';

export interface Stay { checkIn: string; checkOut: string; guests: number }

/** The checkout page link for a home and stay; the home page's "Book now" sends guests here. */
export function checkoutHref(slug: string, s: Stay): string {
  const q = new URLSearchParams({ home: slug, in: s.checkIn, out: s.checkOut, guests: String(s.guests) });
  return `/checkout?${q}`;
}

/** Reads a checkout link back, rejecting anything a guest couldn't have chosen on the home page. */
export function readCheckout(
  search: string,
  homes: { slug: string; maxGuests: number }[],
): (Stay & { slug: string }) | { error: string } {
  const q = new URLSearchParams(search);
  const home = homes.find((h) => h.slug === q.get('home'));
  if (!home) return { error: 'We couldn’t tell which home you’re booking.' };
  const checkIn = q.get('in') ?? '';
  const checkOut = q.get('out') ?? '';
  if (!isIsoDate(checkIn) || !isIsoDate(checkOut) || checkOut <= checkIn) return { error: 'Your dates are missing. Please choose them again.' };
  const guests = Number(q.get('guests'));
  if (!Number.isInteger(guests) || guests < 1 || guests > home.maxGuests) return { error: 'Please choose the number of guests again.' };
  return { slug: home.slug, checkIn, checkOut, guests };
}
