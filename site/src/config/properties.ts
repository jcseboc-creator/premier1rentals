export type Collection = 'Mountain' | 'Desert' | 'River';

export interface PropertyBrand {
  slug: string;
  /** Guesty listing _id — fill in from Guesty (launch checklist). */
  guestyListingId: string;
  name: string;
  city: string;
  region: string;
  collection: Collection;
  /** Search-bar label for the destination. */
  destination: string;
  logo: string;
  hero: string;
  /** Clean photo (no lettering) for places where page text sits on or beside it, e.g. the homepage. */
  feature: string;
  accent1: string;
  accent2: string;
  /** Guest cap used for form validation; keep in sync with Guesty "accommodates". */
  maxGuests: number;
  /** Shown under "Good to know" on the home's page (confirmed with Netty, Dec 2026). */
  parking?: string;
  poolSpa?: string;
  /** Minimum age of the guest who books, if stricter than the site-wide rule. */
  minAge?: number;
  /** Short-term rental permit, shown on the home's page where the city requires it. */
  permit?: string;
}

export const properties: PropertyBrand[] = [
  {
    slug: 'summit-social-lodge',
    guestyListingId: '6af7e5d2560f3e0014add79c',
    name: 'The Summit Social Lodge',
    city: 'Big Bear Lake',
    region: 'California',
    collection: 'Mountain',
    destination: 'Big Bear',
    logo: '/brand/summit-logo.jpg',
    hero: '/brand/summit-hero.jpg',
    feature: '/photos/summit-social-lodge/05-exterior.webp',
    accent1: '#183C32',
    accent2: '#6B7F5E',
    maxGuests: 16,
    parking: 'Free parking for up to 5 cars.',
    poolSpa: 'Spa included at no extra charge.',
  },
  {
    slug: 'palm-diamond',
    guestyListingId: '69988f3999b9dd0014e0b969',
    name: 'The Palm Diamond',
    city: 'Palm Springs',
    region: 'California',
    collection: 'Desert',
    destination: 'Palm Springs',
    logo: '/brand/palm-diamond-logo.jpg',
    hero: '/brand/palm-diamond-hero.jpg',
    feature: '/photos/palm-diamond/16-pool.webp',
    accent1: '#22807F',
    accent2: '#DCA396',
    maxGuests: 16,
    parking: 'Free parking for up to 4 cars.',
    poolSpa: 'Heated pool and jacuzzi. Pool heating is $150 a night, charged for every night of the stay; request it at least 48 hours before arrival. The pool is kept at 85°F. The spa isn’t heated separately and has no jets.',
    minAge: 25,
    permit: 'City of Palm Springs Permit #051730',
  },
  {
    slug: 'rivers-ace',
    guestyListingId: '69988f395d3b950014280b21',
    name: "The River's Ace",
    city: 'Laughlin',
    region: 'Nevada',
    collection: 'River',
    destination: 'Laughlin',
    logo: '/brand/rivers-ace-logo.jpg',
    hero: '/brand/rivers-ace-hero.jpg',
    feature: '/photos/rivers-ace/20-pool.webp',
    accent1: '#173A5E',
    accent2: '#348EA6',
    maxGuests: 16,
    poolSpa: 'Hot tub available for an extra charge.',
  },
];

export const bySlug = (slug: string) => properties.find((p) => p.slug === slug);
export const byListingId = (id: string) => properties.find((p) => p.guestyListingId === id);
