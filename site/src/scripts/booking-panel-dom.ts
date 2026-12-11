import { createBookingController } from './booking-panel';
import { sendWeb3Forms } from './forms';
import { dateRange } from './date-range';
import { addDays } from '../lib/booking/dates';
import { isIsoDate } from '../lib/booking/dates';
import { checkoutHref } from '../lib/booking/checkout';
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
  const goBox = root.querySelector<HTMLElement>('[data-go]')!;
  const goLink = root.querySelector<HTMLAnchorElement>('[data-checkout-link]')!;
  let range: { checkIn: string; checkOut: string } | null = null;
  let seq = 0;
  let lastQuote: Quote | null = null;
  // Online checkout needs a Stripe key here and an active Stripe processor for this home in Guesty.
  // Without it, guests send a request from this panel instead.
  let instantReady = false;

  const setMode = () => {
    const on = instantReady && !!lastQuote && !!range;
    goBox.hidden = !on;
    if (on) goLink.href = checkoutHref(cfg.slug, { ...range!, guests: Number(guestsEl.value) });
    if (on) form.hidden = true;
  };

  if (cfg.stripeKey) void ctl.paymentReady().then((ok) => { instantReady = ok; setMode(); });

  const renderSummary = (s: PriceSummary) => {
    quoteEl.innerHTML = `<dl>${s.lines.map((l) => `<dt>${esc(l.label)}</dt><dd>${esc(l.amount)}</dd>`).join('')}
      <dt class="total">Total</dt><dd class="total">${esc(s.total)}</dd></dl>`;
  };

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
    const r = await ctl.requestQuote(range.checkIn, range.checkOut, Number(guestsEl.value));
    if (my !== seq) return; // a newer selection superseded this one
    if ('error' in r) {
      lastQuote = null;
      quoteEl.innerHTML = `<p class="${r.canRequest ? 'hint' : 'err'}">${esc(r.error)}</p>`;
      form.hidden = !r.canRequest;
      setMode();
      return;
    }
    lastQuote = r.quote;
    renderSummary(r.summary);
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
      goBox.hidden = true;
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

    submitBtn.textContent = 'Sending request…';
    const result = await ctl.submit(base);
    submitBtn.disabled = false;
    submitBtn.textContent = 'Request to book';
    showErrors(result.fieldErrors);
    finish(result.message, result.status === 'error', result.status !== 'error');
  });
}
