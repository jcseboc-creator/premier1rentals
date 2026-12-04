import { GuestyError } from '../../src/lib/guesty/types';
import { guestMessageFor } from '../../src/lib/booking/messages';
import { json } from './http';

const OUTAGE = new Set(['UNAVAILABLE', 'RATE_LIMIT', 'AUTH', 'UNKNOWN']);

/** Guest-fixable rejections → 422; outages → 503 with fallback flag. */
export function guestyErrorResponse(err: unknown): Response {
  if (err instanceof GuestyError && !OUTAGE.has(err.code)) {
    return json({ code: err.code, message: err.guestMessage }, 422);
  }
  console.error('Guesty outage', err instanceof Error ? err.message : err);
  return json({ code: 'UNAVAILABLE', message: guestMessageFor('UNAVAILABLE'), fallback: true }, 503);
}
