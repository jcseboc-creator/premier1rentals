import { describe, it, expect, vi } from 'vitest';
import { createBookingController } from '../../src/scripts/booking-panel';

const res = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s });
const input = {
  checkIn: '2099-12-20', checkOut: '2099-12-23', guests: 4, firstName: 'Ana', lastName: 'Lee',
  email: 'ana@example.com', phone: '7605551234', message: '', smsConsent: false, termsAccepted: true, turnstileToken: 'tok',
  ccToken: 'pm_1', protection: 'insurance' as const, rulesAccepted: true, expectedTotal: 1245, coupon: 'WELCOME10', upsellIds: [] as string[],
};
const make = (fetchFn: ReturnType<typeof vi.fn>, sendEmail = vi.fn(async () => true)) => ({
  sendEmail,
  ctl: createBookingController({ fetchFn, sendEmail, listingId: 'L1', propertyName: 'The Palm Diamond', maxGuests: 10, publicEmail: 'hello@example.com' }),
});

describe('instant booking controller', () => {
  it('books, confirms with the code, and emails the host the protection choice', async () => {
    const fetchFn = vi.fn(async () => res({ status: 'confirmed', reservationId: 'R9', confirmationCode: 'ABC123' }));
    const { ctl, sendEmail } = make(fetchFn);
    const r = await ctl.book(input);
    expect(String(fetchFn.mock.calls[0][0])).toBe('/api/book');
    expect(r.status).toBe('booked');
    expect(r.message).toContain('ABC123');
    expect(r.confirmationCode).toBe('ABC123');
    const [payload, opts] = sendEmail.mock.calls[0] as unknown as [Record<string, string>, { subject: string }];
    expect(opts.subject).toBe('New booking — The Palm Diamond — 2099-12-20 to 2099-12-23');
    expect(payload['Damage protection']).toMatch(/insurance/i);
    expect(payload['Promo code']).toBe('WELCOME10');
  });
  it('sends one booking when triggered twice at once', async () => {
    const fetchFn = vi.fn(async () => res({ status: 'confirmed', reservationId: 'R9', confirmationCode: 'ABC123' }));
    const { ctl } = make(fetchFn);
    await Promise.all([ctl.book(input), ctl.book(input)]);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });
  it('returns the new price when it changed, without emailing', async () => {
    const { ctl, sendEmail } = make(vi.fn(async () => res({ code: 'PRICE_CHANGED', summary: { total: '$1,300', lines: [], perNightLabel: '' }, quote: { total: 1300 } }, 409)));
    const r = await ctl.book(input);
    expect(r.status).toBe('price-changed');
    expect(r.summary?.total).toBe('$1,300');
    expect(sendEmail).not.toHaveBeenCalled();
  });
  it('shows the card problem so the guest can try another card', async () => {
    const { ctl } = make(vi.fn(async () => res({ code: 'PAYMENT', message: 'Your card was declined.' }, 402)));
    const r = await ctl.book(input);
    expect(r).toMatchObject({ status: 'error', message: 'Your card was declined.' });
  });
  it('on an outage tells the guest not to retry and alerts the host', async () => {
    const { ctl, sendEmail } = make(vi.fn(async () => res({ code: 'UNAVAILABLE', uncertain: true }, 503)));
    const r = await ctl.book(input);
    expect(r.status).toBe('uncertain');
    expect(r.message).toMatch(/don.t try again/i);
    const [, opts] = sendEmail.mock.calls[0] as unknown as [unknown, { subject: string }];
    expect(opts.subject).toMatch(/^ACTION NEEDED/);
  });
  it('sends the promo code with quote requests', async () => {
    const fetchFn = vi.fn(async () => res({ quote: {}, summary: {} }));
    await make(fetchFn).ctl.requestQuote('2099-12-20', '2099-12-23', 4, 'WELCOME10');
    expect(JSON.parse(String((fetchFn.mock.calls[0] as unknown as [string, RequestInit])[1].body)).coupon).toBe('WELCOME10');
  });
  it('checks whether card payment is ready, defaulting to not ready on failure', async () => {
    expect(await make(vi.fn(async () => res({ ready: true }))).ctl.paymentReady()).toBe(true);
    expect(await make(vi.fn(async () => { throw new TypeError('net'); })).ctl.paymentReady()).toBe(false);
  });
});

describe('instant booking controller — extras', () => {
  const booked = () => vi.fn(async () => res({ status: 'confirmed', reservationId: 'R9', confirmationCode: 'ABC123' }));
  it('emails the charged and requested extras, and sends only upsell ids to /api/book', async () => {
    const fetchFn = booked();
    const { ctl, sendEmail } = make(fetchFn);
    await ctl.book({ ...input, upsellIds: ['f-pool'], chargedExtraNames: ['Pool heating'], requestedExtraTitles: ['Extra housekeeping', 'Hibachi chef'] });
    const sent = JSON.parse(String((fetchFn.mock.calls[0][1] as RequestInit).body));
    expect(sent.upsellIds).toEqual(['f-pool']);
    expect(sent.chargedExtraNames).toBeUndefined();
    expect(sent.requestedExtraTitles).toBeUndefined();
    const [payload] = sendEmail.mock.calls[0] as unknown as [Record<string, string>];
    expect(payload['Extras charged']).toBe('Pool heating');
    expect(payload['Extras requested']).toBe('Extra housekeeping, Hibachi chef');
  });
  it('shows — when there are no extras', async () => {
    const { ctl, sendEmail } = make(booked());
    await ctl.book({ ...input, upsellIds: [] });
    const [payload] = sendEmail.mock.calls[0] as unknown as [Record<string, string>];
    expect(payload['Extras charged']).toBe('—');
    expect(payload['Extras requested']).toBe('—');
  });
  it('is still booked when the email fails', async () => {
    const { ctl } = make(booked(), vi.fn(async () => { throw new Error('web3forms down'); }));
    const r = await ctl.book({ ...input, upsellIds: [], requestedExtraTitles: ['Late check-out'] });
    expect(r.status).toBe('booked');
  });
  it('shows the extras-changed message', async () => {
    const fetchFn = vi.fn(async () => res({ code: 'EXTRAS_CHANGED', message: 'The extras for this stay have changed. Please review them and try again.' }, 409));
    const { ctl } = make(fetchFn);
    const r = await ctl.book({ ...input, upsellIds: ['gone'] });
    expect(r.status).toBe('extras-changed');
    expect(r.message).toMatch(/extras for this stay have changed/);
  });
  it('requestQuote sends upsellIds and returns the upsells', async () => {
    const fetchFn = vi.fn(async () => res({ quote: { total: 1 }, summary: {}, upsells: [{ id: 'f-pool', name: 'Pool heating', amount: 150, unit: 'night' }], upsellsAvailable: true }));
    const { ctl } = make(fetchFn);
    const r = await ctl.requestQuote('2099-12-20', '2099-12-23', 4, undefined, ['f-pool']);
    expect(JSON.parse(String((fetchFn.mock.calls[0][1] as RequestInit).body)).upsellIds).toEqual(['f-pool']);
    expect('upsells' in r && r.upsells[0].name).toBe('Pool heating');
  });
  it('says whether the host email went out', async () => {
    const ok = await make(booked()).ctl.book({ ...input, upsellIds: [] });
    expect(ok.emailSent).toBe(true);
    const failed = await make(booked(), vi.fn(async () => false)).ctl.book({ ...input, upsellIds: [] });
    expect(failed.status).toBe('booked');
    expect(failed.emailSent).toBe(false);
  });
  it('gives EXTRAS_CHANGED its own status', async () => {
    const fetchFn = vi.fn(async () => res({ code: 'EXTRAS_CHANGED', message: 'x' }, 409));
    const r = await make(fetchFn).ctl.book({ ...input, upsellIds: ['gone'] });
    expect(r.status).toBe('extras-changed');
  });
});
