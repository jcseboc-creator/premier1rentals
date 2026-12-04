import { describe, it, expect } from 'vitest';
import { validateCohost } from '../../src/scripts/cohost-form';

const valid = { name: ' Maria Gomez ', email: 'maria@example.com', phone: '(909) 555-0100', address: '123 Pine Knot Ave, Big Bear Lake, CA', notes: '', botcheck: '' };

describe('validateCohost', () => {
  it('accepts a complete form and trims values', () => {
    const r = validateCohost(valid);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.name).toBe('Maria Gomez');
  });
  it.each(['name', 'email', 'phone', 'address'])('requires %s', (field) => {
    const r = validateCohost({ ...valid, [field]: ' ' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[field]).toBeTruthy();
  });
  it('rejects a malformed email and a short phone', () => {
    const r = validateCohost({ ...valid, email: 'maria@', phone: '555-0100' });
    expect(r.ok).toBe(false);
    if (!r.ok) { expect(r.errors.email).toBeTruthy(); expect(r.errors.phone).toBeTruthy(); }
  });
  it('flags a filled honeypot as a bot', () => {
    const r = validateCohost({ ...valid, botcheck: 'spam' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.bot).toBeTruthy();
  });
});
