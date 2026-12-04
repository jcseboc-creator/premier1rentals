import { describe, it, expect, vi } from 'vitest';
import { createBookingController } from '../../src/scripts/booking-panel';
import { REQUEST_RECEIVED, FALLBACK_RECEIVED } from '../../src/lib/booking/messages';

const res = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s });
const input = {
  checkIn: '2099-12-20', checkOut: '2099-12-23', guests: 4, firstName: 'Ana', lastName: 'Lee',
  email: 'ana@example.com', phone: '7605551234', message: 'Anniversary trip', smsConsent: true, termsAccepted: true, turnstileToken: 'tok',
};
const make = (fetchFn: ReturnType<typeof vi.fn>, sendEmail = vi.fn(async () => true)) => ({
  sendEmail,
  ctl: createBookingController({ fetchFn, sendEmail, listingId: 'L1', propertyName: 'The Palm Diamond', maxGuests: 10, publicEmail: 'hello@example.com' }),
});

describe('booking controller', () => {
  it('sends one request when submit is triggered twice at once', async () => {
    const fetchFn = vi.fn(async () => res({ status: 'received', reservationId: 'R1' }));
    const { ctl } = make(fetchFn);
    const [a, b] = await Promise.all([ctl.submit(input), ctl.submit(input)]);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(a).toEqual(b);
  });

  it('on success emails a notification and confirms receipt (not booking)', async () => {
    const { ctl, sendEmail } = make(vi.fn(async () => res({ status: 'received', reservationId: 'R1' })));
    const r = await ctl.submit(input);
    expect(r).toMatchObject({ status: 'received', message: REQUEST_RECEIVED });
    const [payload, opts] = sendEmail.mock.calls[0] as unknown as [Record<string, string>, { subject: string }];
    expect(opts.subject).toBe('New booking request — The Palm Diamond — 2099-12-20 to 2099-12-23');
    expect(payload['Guesty reservation']).toBe('R1');
    expect(payload['Guest message']).toBe('Anniversary trip');
    expect(payload['OK to text']).toBe('Yes');
  });

  it('when Guesty is down, emails the full request and tells the guest', async () => {
    const { ctl, sendEmail } = make(vi.fn(async () => res({ code: 'UNAVAILABLE', fallback: true }, 503)));
    const r = await ctl.submit(input);
    expect(r).toMatchObject({ status: 'fallback', message: FALLBACK_RECEIVED });
    const [payload, opts] = sendEmail.mock.calls[0] as unknown as [Record<string, string>, { subject: string }];
    expect(opts.subject).toContain('ACTION NEEDED');
    expect(payload.Email).toBe('ana@example.com');
  });

  it('treats a network failure like an outage', async () => {
    const { ctl } = make(vi.fn(async () => { throw new TypeError('offline'); }));
    expect((await ctl.submit(input)).status).toBe('fallback');
  });

  it('if the backup email also fails, points the guest to the contact email', async () => {
    const { ctl } = make(vi.fn(async () => res({ fallback: true }, 503)), vi.fn(async () => false));
    const r = await ctl.submit(input);
    expect(r.status).toBe('error');
    expect(r.message).toContain('hello@example.com');
  });

  it('shows the Guesty reason for a rejected stay without emailing', async () => {
    const { ctl, sendEmail } = make(vi.fn(async () => res({ code: 'DATES_TAKEN', message: 'Sorry — some of these nights were just booked.' }, 422)));
    const r = await ctl.submit(input);
    expect(r).toMatchObject({ status: 'error', message: 'Sorry — some of these nights were just booked.' });
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('returns field errors for a 400', async () => {
    const { ctl } = make(vi.fn(async () => res({ errors: { email: 'Enter a valid email address.' } }, 400)));
    const r = await ctl.submit(input);
    expect(r.fieldErrors?.email).toBeTruthy();
  });

  it('allows a new submit after the first finishes', async () => {
    const fetchFn = vi.fn(async () => res({ code: 'DATES_TAKEN', message: 'x' }, 422));
    const { ctl } = make(fetchFn);
    await ctl.submit(input);
    await ctl.submit(input);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('requests quotes with the exact date strings', async () => {
    const fetchFn = vi.fn(async () => res({ quote: { total: 1 }, summary: { total: '$1' } }));
    const { ctl } = make(fetchFn);
    await ctl.requestQuote('2099-12-20', '2099-12-23', 4);
    expect(JSON.parse(String((fetchFn.mock.calls[0] as unknown as [string, RequestInit])[1].body)))
      .toEqual({ listingId: 'L1', checkIn: '2099-12-20', checkOut: '2099-12-23', guests: 4 });
  });

  it('returns the reason when a quote is refused', async () => {
    const { ctl } = make(vi.fn(async () => res({ code: 'MIN_NIGHTS', message: 'These dates have a 3-night minimum.' }, 422)));
    expect(await ctl.requestQuote('2099-12-20', '2099-12-21', 2)).toEqual({ error: 'These dates have a 3-night minimum.' });
  });

  it('loads blocked dates and survives an availability outage', async () => {
    const ok = make(vi.fn(async () => res({ blocked: ['2099-12-24'], minNights: {} })));
    expect(await ok.ctl.loadAvailability('2099-12-01', '2100-12-01')).toEqual(['2099-12-24']);
    const down = make(vi.fn(async () => res({}, 503)));
    expect(await down.ctl.loadAvailability('2099-12-01', '2100-12-01')).toEqual([]);
  });
  it('lets the guest still send a request when live pricing is down', async () => {
    const down = make(vi.fn(async () => res({ code: 'UNAVAILABLE', message: 'x', fallback: true }, 503)));
    expect(await down.ctl.requestQuote('2099-12-20', '2099-12-23', 2)).toMatchObject({ canRequest: true });
    const offline = make(vi.fn(async () => { throw new TypeError('network'); }));
    expect(await offline.ctl.requestQuote('2099-12-20', '2099-12-23', 2)).toMatchObject({ canRequest: true });
  });

  it('does not offer a request when the stay itself is refused', async () => {
    const { ctl } = make(vi.fn(async () => res({ code: 'MIN_NIGHTS', message: 'm' }, 422)));
    expect(await ctl.requestQuote('2099-12-20', '2099-12-21', 2)).not.toHaveProperty('canRequest');
  });
});
