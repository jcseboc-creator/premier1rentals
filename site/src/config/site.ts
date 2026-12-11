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
}

export const site: SiteConfig = {
  domain: 'premier1rentals.com',
  name: 'Premier 1 Rentals',
  bookingNotifyEmail: 'premier1realty@yahoo.com',
  cohostNotifyEmail: 'premier1realty@yahoo.com',
  publicEmail: 'premier1realty@yahoo.com',
  phone: null,
  hours: 'Every day, 8 AM – 6 PM',
  instagram: null,
  tiktok: null,
  web3formsKey: 'REPLACE_WITH_WEB3FORMS_KEY',
  turnstileSiteKey: '1x00000000000000000000AA',
  mailchimpFormAction: null,
  cfAnalyticsToken: null,
};
