import { describe, it, expect } from 'vitest';
import { requestExtrasFor, fallbackChargedFor } from '../src/config/extras';

const PALM = 'palm-diamond';
const RIVER = 'rivers-ace';
const SUMMIT = 'summit-social-lodge';

describe('extras config', () => {
  it('Palm Diamond requests, in order', () => {
    expect(requestExtrasFor(PALM).map((e) => e.id)).toEqual(['housekeeping', 'early-checkin', 'late-checkout', 'hibachi', 'tea-party', 'groceries']);
  });
  it('River’s Ace requests', () => {
    expect(requestExtrasFor(RIVER).map((e) => e.id)).toEqual(['housekeeping', 'early-checkin', 'late-checkout']);
  });
  it('Summit requests', () => {
    expect(requestExtrasFor(SUMMIT).map((e) => e.id)).toEqual(['housekeeping', 'early-checkin', 'late-checkout', 'lift-tickets', 'hibachi']);
  });
  it('prices as Netty gave them', () => {
    const p = Object.fromEntries(requestExtrasFor(PALM).map((e) => [e.id, e.price]));
    expect(p.housekeeping).toBe('$200 per clean');
    expect(p['tea-party']).toBe('From $75 per guest');
    expect(p.groceries).toBe('$95–$150 by grocery total');
    expect(p['early-checkin']).toBe('Based on nightly rate, subject to availability');
    expect(p.hibachi).toBe('Priced on request');
    const s = Object.fromEntries(requestExtrasFor(SUMMIT).map((e) => [e.id, e]));
    expect(s['lift-tickets']).toEqual({ id: 'lift-tickets', title: 'Discounted lift tickets', price: 'Snow Summit, Bear Mountain or Snow Valley' });
  });
  it('fallback charged extras', () => {
    expect(fallbackChargedFor(PALM)).toEqual([{ id: 'pool-heating', title: 'Pool heating', price: '$150 / night, confirmed separately' }]);
    expect(fallbackChargedFor(RIVER)).toEqual([{ id: 'spa', title: 'Spa', price: '$75 / night, confirmed separately' }]);
    expect(fallbackChargedFor(SUMMIT)).toEqual([]);
  });
  it('unknown home has none', () => {
    expect(requestExtrasFor('nope')).toEqual([]);
    expect(fallbackChargedFor('nope')).toEqual([]);
  });
});
