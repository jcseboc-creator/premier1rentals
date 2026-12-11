import type { GuestyErrorCode } from '../guesty/types';

export const REQUEST_RECEIVED =
  "Request received — you'll hear from us shortly. You have not been charged.";
export const FALLBACK_RECEIVED =
  "Request received — we'll confirm availability personally and get back to you shortly. You have not been charged.";

export function guestMessageFor(
  code: GuestyErrorCode,
  detail: { minNights?: number; maxGuests?: number } = {},
): string {
  switch (code) {
    case 'MIN_NIGHTS':
      return detail.minNights
        ? `These dates have a ${detail.minNights}-night minimum. Please extend your stay or choose other dates.`
        : 'These dates have a minimum-night requirement. Please extend your stay or choose other dates.';
    case 'DATES_TAKEN':
      return 'Sorry — some of these nights were just booked. Please choose different dates.';
    case 'TOO_MANY_GUESTS':
      return detail.maxGuests
        ? `This home welcomes up to ${detail.maxGuests} guests. Please adjust your guest count.`
        : 'This home cannot host that many guests. Please adjust your guest count.';
    case 'PAYMENT':
      return 'Your card couldn’t be charged. Please check the details or try a different card. You have not been booked.';
    case 'BAD_REQUEST':
      return "We couldn't price those dates. Please check your dates and guest count and try again.";
    case 'RATE_LIMIT':
    case 'UNAVAILABLE':
    case 'AUTH':
    case 'UNKNOWN':
    default:
      return "We're having trouble reaching our live calendar right now. You can still send your request and we'll confirm availability personally.";
  }
}

export const bookedMessage = (code: string) =>
  `You’re booked! Your confirmation code is ${code}. A confirmation email is on its way.`;
export const BOOKING_UNCERTAIN =
  'We couldn’t confirm your booking just now. Please don’t try again yet, so you aren’t charged twice: we’ll check and email you shortly.';
