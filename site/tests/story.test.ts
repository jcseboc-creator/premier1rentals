import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const about = readFileSync('src/pages/about.astro', 'utf8');
const home = readFileSync('src/pages/index.astro', 'utf8');

describe('Netty’s story', () => {
  it('About page uses Netty’s full story', () => {
    expect(about).toContain('A Passion for Hospitality. A Signature of Luxury.');
    expect(about).toContain('Our journey began in 2022');
    expect(about).not.toContain('Draft');
  });
  it('homepage uses Netty’s shorter version', () => {
    expect(home).toContain('Where Luxury Meets Exceptional Hospitality.');
    expect(home).toContain('Established in 2022');
    expect(home).not.toContain('Draft');
  });
  it('no placeholders left', () => {
    expect(about + home).not.toContain('[PLACEHOLDER');
  });
  it('homepage add-ons point guests to checkout extras', () => {
    const addOns = readFileSync('src/components/AddOns.astro', 'utf8');
    expect(addOns).not.toContain('Mention what you’d like in your message');
    expect(addOns).toContain('Choose extras when you book');
  });
});
