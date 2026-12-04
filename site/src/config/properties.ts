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
  accent1: string;
  accent2: string;
  /** Guest cap used for form validation; keep in sync with Guesty "accommodates". */
  maxGuests: number;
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
    accent1: '#183C32',
    accent2: '#6B7F5E',
    maxGuests: 16,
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
    accent1: '#22807F',
    accent2: '#DCA396',
    maxGuests: 16,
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
    accent1: '#173A5E',
    accent2: '#348EA6',
    maxGuests: 16,
  },
];

export const bySlug = (slug: string) => properties.find((p) => p.slug === slug);
export const byListingId = (id: string) => properties.find((p) => p.guestyListingId === id);
