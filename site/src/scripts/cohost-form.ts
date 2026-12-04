import { isEmail, isPhone, type Validation } from '../lib/booking/validate';

export interface CohostLead { name: string; email: string; phone: string; address: string; notes?: string }

export function validateCohost(input: unknown): Validation<CohostLead> {
  const b = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const s = (k: string) => (typeof b[k] === 'string' ? (b[k] as string).trim() : '');
  const v: CohostLead = { name: s('name'), email: s('email').toLowerCase(), phone: s('phone'), address: s('address'), notes: s('notes') || undefined };
  const e: Record<string, string> = {};
  if (s('botcheck')) e.bot = 'Submission blocked.';
  if (!v.name) e.name = 'Enter your full name.';
  if (!isEmail(v.email)) e.email = 'Enter a valid email address.';
  if (!isPhone(v.phone)) e.phone = 'Enter a valid phone number, including area code.';
  if (!v.address) e.address = 'Enter the property address.';
  return Object.keys(e).length ? { ok: false, errors: e } : { ok: true, value: v };
}
