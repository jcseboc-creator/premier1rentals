import { describe, it, expect } from 'vitest';
import { checkoutHref, readCheckout } from '../../src/lib/booking/checkout';

const homes = [{ slug: 'palm-diamond', maxGuests: 16 }, { slug: 'rivers-ace', maxGuests: 10 }];

describe('checkout link', () => {
  it('carries the home, dates and guests', () => {
    expect(checkoutHref('palm-diamond', { checkIn: '2027-06-08', checkOut: '2027-06-10', guests: 2 }))
      .toBe('/checkout?home=palm-diamond&in=2027-06-08&out=2027-06-10&guests=2');
  });

  it('reads back what the link carries', () => {
    expect(readCheckout('?home=palm-diamond&in=2027-06-08&out=2027-06-10&guests=2', homes))
      .toEqual({ slug: 'palm-diamond', checkIn: '2027-06-08', checkOut: '2027-06-10', guests: 2 });
  });

  it('rejects an unknown home', () => {
    expect(readCheckout('?home=nowhere&in=2027-06-08&out=2027-06-10&guests=2', homes)).toHaveProperty('error');
  });

  it('rejects missing, impossible or backwards dates', () => {
    expect(readCheckout('?home=palm-diamond&guests=2', homes)).toHaveProperty('error');
    expect(readCheckout('?home=palm-diamond&in=2027-02-30&out=2027-03-02&guests=2', homes)).toHaveProperty('error');
    expect(readCheckout('?home=palm-diamond&in=2027-06-10&out=2027-06-08&guests=2', homes)).toHaveProperty('error');
  });

  it('rejects a guest count the home cannot take', () => {
    expect(readCheckout('?home=rivers-ace&in=2027-06-08&out=2027-06-10&guests=11', homes)).toHaveProperty('error');
    expect(readCheckout('?home=rivers-ace&in=2027-06-08&out=2027-06-10&guests=0', homes)).toHaveProperty('error');
    expect(readCheckout('?home=rivers-ace&in=2027-06-08&out=2027-06-10', homes)).toHaveProperty('error');
  });
});
