export interface SiteConfig {
  domain: string;
  name: 'Premier 1 Rentals';
  /** Booking-request notification copies (website → Web3Forms). */
  bookingNotifyEmail: string;
  /** Co-host leads. Switch to info@ once the Outlook inbox is live. */
  cohostNotifyEmail: string;
  /** Shown publicly on the site. */
  publicEmail: string;
  phone: string | null;
  /** Business hours shown on the About page and footer. */
  hours: string;
  instagram: string | null;
  tiktok: string | null;
  /** Web3Forms public access key (safe to expose; tied to the notify inbox). */
  web3formsKey: string;
  /** Cloudflare Turnstile site key (public). Test key until launch. */
  turnstileSiteKey: string;
  /** Mailchimp embedded-form action URL; footer sign-up hidden while null. */
  mailchimpFormAction: string | null;
  /** Cloudflare Web Analytics token; beacon omitted while null. */
  cfAnalyticsToken: string | null;
  /**
   * Stripe *publishable* key (pk_live_…) of the Stripe account connected to Guesty. Public by design:
   * it can only create card tokens, never charge. null = card payment off, the site takes requests instead.
   * For local testing set PUBLIC_STRIPE_PUBLISHABLE_KEY to a pk_test_… key instead of editing this.
   */
  stripePublishableKey: string | null;
  /** Trip-insurance partner offered instead of the $500 hold. null until Netty picks one. */
  insurance: { name: string; url: string } | null;
}

export const site: SiteConfig = {
  domain: 'premier1rentals.com',
  name: 'Premier 1 Rentals',
  bookingNotifyEmail: 'info@premier1rentals.com',
  cohostNotifyEmail: 'info@premier1rentals.com',
  publicEmail: 'info@premier1rentals.com',
  phone: '(323) 422-5192',
  hours: 'Every day, 8 AM – 6 PM Pacific Time',
  instagram: 'https://www.instagram.com/premier1rentals/',
  tiktok: 'https://www.tiktok.com/@premier1rentals',
  web3formsKey: 'REPLACE_WITH_WEB3FORMS_KEY',
  turnstileSiteKey: '0x4AAAAAAGreivB41HQ-kU3A',
  mailchimpFormAction: null,
  cfAnalyticsToken: null,
  stripePublishableKey: (import.meta.env?.PUBLIC_STRIPE_PUBLISHABLE_KEY as string | undefined) || null,
  insurance: null,
};
