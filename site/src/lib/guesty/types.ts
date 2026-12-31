/// <reference types="@cloudflare/workers-types" />

export interface GuestyEnv {
  GUESTY_CLIENT_ID: string;
  GUESTY_CLIENT_SECRET: string;
  GUESTY_KV: KVNamespace;
}

export type GuestyErrorCode =
  | 'AUTH'
  | 'RATE_LIMIT'
  | 'UNAVAILABLE'
  | 'MIN_NIGHTS'
  | 'TOO_MANY_GUESTS'
  | 'DATES_TAKEN'
  | 'PAYMENT'
  | 'BAD_REQUEST'
  | 'UNKNOWN';

export class GuestyError extends Error {
  constructor(
    public code: GuestyErrorCode,
    public status: number,
    public guestMessage: string,
    message?: string,
  ) {
    super(message ?? `${code} (${status})`);
    this.name = 'GuestyError';
  }
}

export interface Listing {
  id: string;
  title: string;
  description: string;
  bedrooms: number;
  bathrooms: number;
  accommodates: number;
  amenities: string[];
  photos: { url: string; caption?: string }[];
  houseRules?: string;
  cancellationPolicy?: string;
  checkInTime?: string;
  checkOutTime?: string;
  timezone: string;
  basePrice?: number;
  currency?: string;
}

export interface CalendarDay {
  date: string;
  available: boolean;
  minNights: number;
}

export interface Quote {
  id: string;
  ratePlanId: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  currency: string;
  lines: { label: string; amount: number }[];
  total: number;
  /** Present when the guest entered a promo code; applied is false when Guesty didn't accept it. */
  coupon?: { code: string; applied: boolean };
  /** Set by createQuote; needed to look up and apply upsells. */
  listingId?: string;
  inquiryId?: string;
}

/** An optional extra Guesty offers for a quote (Booking Engine API upsell fee). */
export interface Upsell { id: string; name: string; amount: number; unit: 'night' | 'stay' }

export interface GuestDetails {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

export interface InquiryResult {
  reservationId: string;
  status: string;
}

export interface InstantResult {
  reservationId: string;
  confirmationCode: string;
  status: string;
}

export interface PaymentProvider {
  type: string;
  accountId?: string;
  active: boolean;
}
