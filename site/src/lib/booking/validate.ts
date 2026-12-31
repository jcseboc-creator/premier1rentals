import { isIsoDate } from './dates';

export interface RequestInput {
  listingId: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  message?: string;
  smsConsent: boolean;
  termsAccepted: boolean;
  turnstileToken: string;
}

export type Validation<T> = { ok: true; value: T } | { ok: false; errors: Record<string, string> };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
export const phoneDigits = (v: string) => v.replace(/\D/g, '');
export const isEmail = (v: string) => EMAIL.test(v);
export const isPhone = (v: string) => phoneDigits(v).length >= 10 && phoneDigits(v).length <= 15;

export function validateRequest(body: unknown, ctx: { maxGuests: number; today: string }): Validation<RequestInput> {
  if (!body || typeof body !== 'object') return { ok: false, errors: { form: 'Invalid request.' } };
  const b = body as Record<string, unknown>;
  const v: RequestInput = {
    listingId: str(b.listingId),
    checkIn: str(b.checkIn),
    checkOut: str(b.checkOut),
    guests: Number(b.guests),
    firstName: str(b.firstName),
    lastName: str(b.lastName),
    email: str(b.email).toLowerCase(),
    phone: str(b.phone),
    message: str(b.message).slice(0, 2000) || undefined,
    smsConsent: b.smsConsent === true,
    termsAccepted: b.termsAccepted === true,
    turnstileToken: str(b.turnstileToken),
  };
  const e: Record<string, string> = {};
  if (!v.listingId) e.listingId = 'Choose a home.';
  if (!isIsoDate(v.checkIn)) e.checkIn = 'Choose a check-in date.';
  else if (v.checkIn < ctx.today) e.checkIn = 'Check-in can’t be in the past.';
  if (!isIsoDate(v.checkOut)) e.checkOut = 'Choose a check-out date.';
  else if (isIsoDate(v.checkIn) && v.checkOut <= v.checkIn) e.checkOut = 'Check-out must be after check-in.';
  if (!Number.isInteger(v.guests) || v.guests < 1) e.guests = 'Add at least one guest.';
  else if (v.guests > ctx.maxGuests) e.guests = `This home welcomes up to ${ctx.maxGuests} guests.`;
  if (!v.firstName) e.firstName = 'Enter your first name.';
  if (!v.lastName) e.lastName = 'Enter your last name.';
  if (!isEmail(v.email)) e.email = 'Enter a valid email address.';
  if (!isPhone(v.phone)) e.phone = 'Enter a valid phone number, including area code.';
  if (!v.termsAccepted) e.termsAccepted = 'Please accept the booking terms and privacy policy.';
  if (!v.turnstileToken) e.turnstileToken = 'Please complete the security check.';
  return Object.keys(e).length ? { ok: false, errors: e } : { ok: true, value: v };
}

export type Protection = 'hold' | 'insurance';

export interface BookInput extends RequestInput {
  ccToken: string;
  protection: Protection;
  rulesAccepted: boolean;
  expectedTotal: number;
  coupon?: string;
  upsellIds: string[];
}

/** Promo codes: Guesty only redeems letters and numbers. Case is kept (Netty's code is LACoFD15off). */
export const normalizeCoupon = (v: unknown) => str(v).replace(/[^A-Za-z0-9]/g, '').slice(0, 30) || undefined;

/** Upsell fee ids from the browser: plain id strings only, no repeats, at most 5. */
export function normalizeUpsellIds(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const ids = v.filter((x): x is string => typeof x === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(x));
  return [...new Set(ids)].slice(0, 5);
}

export function validateBooking(body: unknown, ctx: { maxGuests: number; today: string }): Validation<BookInput> {
  const base = validateRequest(body, ctx);
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const extra = {
    ccToken: str(b.ccToken),
    protection: b.protection as Protection,
    rulesAccepted: b.rulesAccepted === true,
    expectedTotal: Number(b.expectedTotal),
    coupon: normalizeCoupon(b.coupon),
    upsellIds: normalizeUpsellIds(b.upsellIds),
  };
  const e: Record<string, string> = base.ok ? {} : { ...base.errors };
  if (!/^pm_[A-Za-z0-9_]+$/.test(extra.ccToken)) e.ccToken = 'Enter your card details.';
  if (extra.protection !== 'hold' && extra.protection !== 'insurance') e.protection = 'Choose a damage protection option.';
  if (!extra.rulesAccepted) e.rulesAccepted = 'Please confirm you meet the home’s requirements and house rules.';
  if (!Number.isFinite(extra.expectedTotal) || extra.expectedTotal <= 0) e.expectedTotal = 'Choose your dates again to see the total.';
  if (Object.keys(e).length || !base.ok) return { ok: false, errors: e };
  return { ok: true, value: { ...base.value, ...extra } };
}
