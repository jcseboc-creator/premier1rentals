import { describe, it, expect } from 'vitest';
import { properties, bySlug, byListingId } from '../src/config/properties';
import { site } from '../src/config/site';

describe('property config', () => {
  it('has the three homes with unique slugs', () => {
    expect(properties).toHaveLength(3);
    expect(new Set(properties.map((p) => p.slug)).size).toBe(3);
  });
  it('uses valid hex accent colours', () => {
    for (const p of properties) {
      expect(p.accent1).toMatch(/^#[0-9A-F]{6}$/i);
      expect(p.accent2).toMatch(/^#[0-9A-F]{6}$/i);
    }
  });
  it('looks homes up by slug and listing id', () => {
    expect(bySlug('palm-diamond')?.collection).toBe('Desert');
    expect(bySlug('nope')).toBeUndefined();
    const summit = bySlug('summit-social-lodge')!;
    expect(byListingId(summit.guestyListingId)?.slug).toBe('summit-social-lodge');
  });
  it('has a positive guest cap for every home', () => {
    for (const p of properties) expect(p.maxGuests).toBeGreaterThan(0);
  });
});

describe('site config', () => {
  it('sends booking notifications to the Yahoo inbox', () => {
    expect(site.bookingNotifyEmail).toBe('info@premier1rentals.com');
    expect(site.cohostNotifyEmail).toBe('info@premier1rentals.com');
  });
});
