import type { CalendarDay } from '../guesty/types';

// Dates are listing-local YYYY-MM-DD strings end to end.
// Arithmetic uses UTC noon so no timezone/DST shift can change the day.
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY = 86_400_000;

const toUtcNoon = (s: string) => {
  const [, y, m, d] = ISO.exec(s)!;
  return Date.UTC(Number(y), Number(m) - 1, Number(d), 12);
};
const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function isIsoDate(s: unknown): s is string {
  if (typeof s !== 'string' || !ISO.test(s)) return false;
  return fromUtc(toUtcNoon(s)) === s;
}

export const nightsBetween = (checkIn: string, checkOut: string) =>
  Math.round((toUtcNoon(checkOut) - toUtcNoon(checkIn)) / DAY);

export const addDays = (date: string, days: number) => fromUtc(toUtcNoon(date) + days * DAY);

export function todayIn(timezone: string, now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export const blockedDates = (days: CalendarDay[]) => days.filter((d) => !d.available).map((d) => d.date);

/**
 * Whether a calendar day can't be clicked. `blocked` holds booked nights.
 * With a check-in picked, the first booked night after it is a valid check-out
 * (that night isn't used), and every day beyond it is off-limits so a stay
 * never runs through someone else's booking.
 */
export function isDayDisabled(day: string, blocked: Set<string>, pendingCheckIn: string | null): boolean {
  if (!pendingCheckIn || day <= pendingCheckIn) return blocked.has(day);
  let firstBooked: string | null = null;
  for (const b of blocked) if (b > pendingCheckIn && (!firstBooked || b < firstBooked)) firstBooked = b;
  return firstBooked !== null && day > firstBooked;
}
