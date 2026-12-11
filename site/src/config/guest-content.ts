/**
 * Guest reviews and optional extras, carried over from Netty's current site
 * (premier1rentals.com, December 2026). Quotes are the guests' own words.
 */

export interface Testimonial {
  quote: string;
  name: string;
  /** Slug of the home the review is for (from properties.ts), if known. */
  home?: string;
}

export const testimonials: Testimonial[] = [
  {
    name: 'Sanjay',
    home: 'palm-diamond',
    quote:
      'We had an absolutely amazing stay! The house itself is absolutely huge, squeaky clean, with comfortable beds and tons of places to hang out. The kids literally spent hours at the air hockey table. Outside, there is a massive pool and even a little putting green for entertainment. One of the best Airbnbs I have stayed at in a long time. As a host Netty was very helpful and super responsive. Don’t hesitate. Just book this house!',
  },
  {
    name: 'Andrew',
    home: 'palm-diamond',
    quote:
      'Stepping into the place, each of my friends separately told me it looked better than the pictures described. We had a lovely 3 night stay here, heated pool the whole time, large kitchen area where meals were easily cooked, and a large living room space for our group of 10 to hang out in during down time. Overall a wonderful experience that I cannot recommend more!',
  },
  {
    name: 'Peggy',
    home: 'rivers-ace',
    quote:
      'The house is in a great location, not too far from the casinos, arcades, bowling alley and a great park across the river. Lots of places to explore and enjoy. We will definitely stay again.',
  },
  {
    name: 'Josh',
    quote:
      'Great space with plenty of places to sleep. Pool was especially great for the kids and we loved how comfortable everything felt.',
  },
];

export interface AddOn {
  id: string;
  title: string;
  body: string;
}

export const addOns: AddOn[] = [
  {
    id: 'dining',
    title: 'Private dining & tea experiences',
    body: 'A private hibachi chef cooks fresh, made-to-order meals at the home. Prefer something quieter? We’ll set an elegant tea party with décor, fine table settings and curated teas.',
  },
  {
    id: 'celebrations',
    title: 'Celebration décor & catering',
    body: 'Themed décor, backdrops and personal touches for bachelorette and bachelor parties, birthdays, anniversaries and retirements, with optional catering.',
  },
  {
    id: 'pool',
    title: 'Pool heating & hot tub',
    body: 'At The Palm Diamond, pool heating is $150 a night with 48 hours’ notice. The River’s Ace hot tub is available for an extra charge. The Summit Social Lodge’s spa is included at no charge.',
  },
  {
    id: 'flex',
    title: 'Early check-in & late check-out',
    body: 'Arrive early or leave late, subject to availability, so the trip doesn’t have to feel rushed.',
  },
];
