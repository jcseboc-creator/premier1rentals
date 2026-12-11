import { createBookingController } from './booking-panel';
import { sendWeb3Forms } from './forms';
import { dateRange } from './date-range';
import { addDays } from '../lib/booking/dates';
import { isIsoDate } from '../lib/booking/dates';
import { mountCard, type CardField } from './stripe-card';
import type { PriceSummary } from '../lib/booking/price';
import type { Quote } from '../lib/guesty/types';

declare global { interface Window { turnstile?: { reset: (el?: Element) => void } } }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export function initBookingPanel(root: HTMLElement) {
  const cfg = JSON.parse(root.dataset.booking!);
  const ctl = createBookingController({ ...cfg, fetchFn: (i, init) => fetch(i, init), sendEmail: sendWeb3Forms });
  const datesEl = root.querySelector<HTMLInputElement>('#bk-dates')!;
  const guestsEl = root.querySelector<HTMLSelectElement>('#bk-guests')!;
  const quoteEl = root.querySelector<HTMLElement>('[data-quote]')!;
  const form = root.querySelector<HTMLFormElement>('[data-details]')!;
  const statusEl = root.querySelector<HTMLElement>('[data-status]')!;
  const submitBtn = form.querySelector<HTMLButtonElement>('.submit')!;
  const promoBox = root.querySelector<HTMLElement>('[data-promo]')!;
  const promoInput = root.querySelector<HTMLInputElement>('#bk-promo')!;
  const promoMsg = root.querySelector<HTMLElement>('[data-promo-msg]')!;
  const cardEl = root.querySelector<HTMLElement>('[data-card]')!;
  let range: { checkIn: string; checkOut: string } | null = null;
  let seq = 0;
  let coupon = '';
  let lastQuote: Quote | null = null;
  let card: CardField | null = null;
  let cardLoading: Promise<CardField | null> | null = null;
  // Instant booking needs a Stripe key here and an active Stripe processor for this home in Guesty.
  let instantReady = false;
  const label = () => (instant() ? 'Book now' : 'Request to book');
  const instant = () => instantReady && !!lastQuote;

  const setMode = () => {
    const on = instant();
    form.querySelectorAll<HTMLElement>('[data-instant]').forEach((el) => { el.hidden = !on; });
    form.querySelectorAll<HTMLElement>('[data-request-only]').forEach((el) => { el.hidden = on; });
    // Promo codes only reach Guesty with instant booking (requests are priced by Netty).
    promoBox.hidden = !on;
    submitBtn.textContent = label();
    if (on && lastQuote) void ensureCard(lastQuote);
  };

  function ensureCard(q: Quote): Promise<CardField | null> {
    if (card) { card.setAmount(q.total, q.currency); return Promise.resolve(card); }
    cardLoading ??= mountCard(cardEl, cfg.stripeKey, q.total, q.currency)
      .then((c) => (card = c))
      .catch(() => {
        // Stripe couldn't load: fall back to a request so the guest isn't stuck.
        instantReady = false; cardLoading = null; setMode();
        if (coupon) { coupon = ''; promoInput.value = ''; void quote(); } // requests can't carry a promo code
        return null;
      });
    return cardLoading;
  }

  if (cfg.stripeKey) void ctl.paymentReady().then((ok) => { instantReady = ok; setMode(); });

  const renderSummary = (s: PriceSummary) => {
    quoteEl.innerHTML = `<dl>${s.lines.map((l) => `<dt>${esc(l.label)}</dt><dd>${esc(l.amount)}</dd>`).join('')}
      <dt class="total">Total</dt><dd class="total">${esc(s.total)}</dd></dl>`;
  };

  root.querySelector('[data-promo-apply]')!.addEventListener('click', () => {
    coupon = promoInput.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    promoInput.value = coupon;
    void quote();
  });
  promoInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); root.querySelector<HTMLButtonElement>('[data-promo-apply]')!.click(); } });

  // Mobile sheet
  const bar = document.querySelector<HTMLButtonElement>('.mobile-bar');
  const setOpen = (open: boolean) => { root.classList.toggle('open', open); bar?.setAttribute('aria-expanded', String(open)); };
  bar?.addEventListener('click', () => { setOpen(true); datesEl.nextElementSibling instanceof HTMLElement && datesEl.nextElementSibling.focus(); });
  root.querySelector('.sheet-close')?.addEventListener('click', () => { setOpen(false); bar?.focus(); });

  // Pre-fill from /stays search (?in=&out=&guests=)
  const q = new URLSearchParams(location.search);
  const preIn = q.get('in'); const preOut = q.get('out'); const preGuests = Number(q.get('guests'));
  if (preGuests >= 1 && preGuests <= cfg.maxGuests) guestsEl.value = String(preGuests);

  const picker = dateRange(datesEl, {
    defaultDate: isIsoDate(preIn) && isIsoDate(preOut) ? [preIn!, preOut!] : undefined,
    onRange: (checkIn, checkOut) => { range = { checkIn, checkOut }; void quote(); },
  });
  if (isIsoDate(preIn) && isIsoDate(preOut) && preOut! > preIn!) { range = { checkIn: preIn!, checkOut: preOut! }; void quote(); }

  // Blocked dates for the next 12 months
  const today = new Date();
  const start = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  ctl.loadAvailability(start, addDays(start, 365)).then((blocked) => { if (blocked.length) picker.setBlocked(blocked); });

  guestsEl.addEventListener('change', () => { if (range) void quote(); });

  async function quote() {
    if (!range) return;
    const my = ++seq;
    quoteEl.innerHTML = '<p class="hint">Checking live prices…</p>';
    const r = await ctl.requestQuote(range.checkIn, range.checkOut, Number(guestsEl.value), coupon || undefined);
    if (my !== seq) return; // a newer selection superseded this one
    if ('error' in r) {
      lastQuote = null;
      quoteEl.innerHTML = `<p class="${r.canRequest ? 'hint' : 'err'}">${esc(r.error)}</p>`;
      promoBox.hidden = true;
      form.hidden = !r.canRequest;
      setMode();
      return;
    }
    lastQuote = r.quote;
    renderSummary(r.summary);
    promoMsg.className = 'promo-msg';
    promoMsg.textContent = '';
    if (r.quote.coupon) {
      promoMsg.textContent = r.quote.coupon.applied ? `Promo code ${r.quote.coupon.code} applied.` : `${r.quote.coupon.code} isn’t valid for these dates.`;
      if (!r.quote.coupon.applied) promoMsg.className = 'promo-msg bad';
    }
    form.hidden = false;
    setMode();
  }

  const showErrors = (errors: Record<string, string> = {}) => {
    form.querySelectorAll<HTMLElement>('[data-err]').forEach((p) => {
      const msg = errors[p.dataset.err!] ?? '';
      p.id ||= `err-${p.dataset.err}`;
      p.textContent = msg;
      const input = form.querySelector<HTMLInputElement>(`[name="${p.dataset.err}"]`);
      if (input) { input.setAttribute('aria-invalid', String(!!msg)); if (msg) input.setAttribute('aria-describedby', p.id || ''); }
    });
    const first = Object.keys(errors)[0];
    if (first) form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  };

  const finish = (message: string, isError: boolean, done: boolean) => {
    statusEl.hidden = false;
    statusEl.className = `status form-status${isError ? ' form-status--error' : ''}`;
    statusEl.textContent = message;
    if (done) {
      form.hidden = true;
      quoteEl.hidden = true;
      promoBox.hidden = true;
      root.querySelector('.pick')?.setAttribute('hidden', '');
    } else {
      window.turnstile?.reset(form.querySelector('.cf-turnstile') ?? undefined);
    }
    statusEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!range || submitBtn.disabled) return;
    const fd = new FormData(form);
    const base = {
      checkIn: range.checkIn, checkOut: range.checkOut, guests: Number(guestsEl.value),
      firstName: String(fd.get('firstName') ?? ''), lastName: String(fd.get('lastName') ?? ''),
      email: String(fd.get('email') ?? ''), phone: String(fd.get('phone') ?? ''),
      message: String(fd.get('message') ?? ''), smsConsent: fd.get('smsConsent') === 'on',
      termsAccepted: fd.get('termsAccepted') === 'on',
      turnstileToken: String(fd.get('cf-turnstile-response') ?? ''),
    };
    submitBtn.disabled = true;
    statusEl.hidden = true;

    if (!instant()) {
      submitBtn.textContent = 'Sending request…';
      const result = await ctl.submit(base);
      submitBtn.disabled = false;
      submitBtn.textContent = label();
      showErrors(result.fieldErrors);
      finish(result.message, result.status === 'error', result.status !== 'error');
      return;
    }

    // Instant booking: check the simple fields first so the card isn't tokenized for nothing.
    const protection = fd.get('protection');
    const local: Record<string, string> = {};
    if (protection !== 'hold' && protection !== 'insurance') local.protection = 'Choose a damage protection option.';
    if (fd.get('rulesAccepted') !== 'on') local.rulesAccepted = 'Please confirm you meet the home’s requirements and house rules.';
    if (!base.termsAccepted) local.termsAccepted = 'Please accept the booking terms and privacy policy.';
    submitBtn.textContent = 'Booking…';
    const c = Object.keys(local).length ? null : await ensureCard(lastQuote!);
    const tok = c ? await c.tokenize({ name: `${base.firstName} ${base.lastName}`.trim(), email: base.email, phone: base.phone }) : null;
    if (tok && 'error' in tok) local.ccToken = tok.error;
    if (Object.keys(local).length || !tok || 'error' in tok) {
      submitBtn.disabled = false;
      submitBtn.textContent = label();
      if (!c && !Object.keys(local).length) local.ccToken = 'Card payment isn’t available right now. Please try again.';
      showErrors(local);
      return;
    }
    const result = await ctl.book({
      ...base, ccToken: tok.token, protection: protection as 'hold' | 'insurance',
      rulesAccepted: true, expectedTotal: lastQuote!.total, coupon: coupon || undefined,
    });
    submitBtn.disabled = false;
    submitBtn.textContent = label();
    showErrors(result.fieldErrors);
    if (result.status === 'price-changed' && result.summary && result.quote) {
      lastQuote = result.quote;
      renderSummary(result.summary);
      card?.setAmount(result.quote.total, result.quote.currency);
      finish(`${result.message} Press “Book now” again to book at the new total.`, true, false);
      return;
    }
    finish(result.message, result.status === 'error', result.status === 'booked' || result.status === 'uncertain');
  });
}
