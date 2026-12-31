import { createBookingController } from './booking-panel';
import { sendWeb3Forms } from './forms';
import { mountCard, type CardField } from './stripe-card';
import { readCheckout } from '../lib/booking/checkout';
import type { PriceSummary } from '../lib/booking/price';
import type { Quote, Upsell } from '../lib/guesty/types';
import type { RequestExtra } from '../config/extras';

declare global { interface Window { turnstile?: { reset: (el?: Element) => void } } }

interface CheckoutHome {
  slug: string; name: string; place: string; listingId: string; maxGuests: number;
  minAge: number | null; photo: string; checkInTime: string; checkOutTime: string;
  accent1: string; accent2: string;
  requests: RequestExtra[]; fallbackCharged: RequestExtra[];
}
interface CheckoutConfig { stripeKey: string | null; publicEmail: string; accessKey?: string; homes: CheckoutHome[] }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const longDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function initCheckout(root: HTMLElement) {
  const cfg = JSON.parse(root.dataset.checkout!) as CheckoutConfig;
  const $ = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const notice = $('[data-notice]');
  const main = $('[data-main]');
  const form = $<HTMLFormElement>('[data-form]');
  const submitBtn = $<HTMLButtonElement>('[data-submit]');
  const statusEl = $('[data-status]');
  const quoteEl = $('[data-quote]');
  const promoInput = $<HTMLInputElement>('#co-promo');
  const promoMsg = $('[data-promo-msg]');

  const stop = (html: string) => { main.hidden = true; notice.hidden = false; notice.innerHTML = html; };

  const read = readCheckout(location.search, cfg.homes);
  if ('error' in read) {
    stop(`${esc(read.error)} <a href="/stays">See our homes</a>.`);
    return;
  }
  const stay = read;
  const home = cfg.homes.find((h) => h.slug === stay.slug)!;
  const homeUrl = `/stays/${home.slug}?${new URLSearchParams({ in: stay.checkIn, out: stay.checkOut, guests: String(stay.guests) })}`;
  const backLink = `<a href="${esc(homeUrl)}">send a booking request from ${esc(home.name)}’s page</a>`;

  document.body.style.setProperty('--accent-1', home.accent1);
  document.body.style.setProperty('--accent-2', home.accent2);
  $<HTMLAnchorElement>('[data-back]').href = homeUrl;
  $<HTMLAnchorElement>('[data-back]').textContent = `← Back to ${home.name}`;
  $<HTMLAnchorElement>('[data-change]').href = homeUrl;
  $<HTMLImageElement>('[data-photo]').src = home.photo;
  $('[data-place]').textContent = home.place;
  $('[data-name]').textContent = home.name;
  $('[data-in]').textContent = `${longDate(stay.checkIn)}${home.checkInTime ? ` · after ${home.checkInTime}` : ''}`;
  $('[data-out]').textContent = `${longDate(stay.checkOut)}${home.checkOutTime ? ` · by ${home.checkOutTime}` : ''}`;
  $('[data-guests]').textContent = `${stay.guests} ${stay.guests === 1 ? 'guest' : 'guests'}`;
  $('[data-rules]').textContent = home.minAge
    ? `I’m ${home.minAge} or older, I’ll be staying at the home, and I agree to its house rules.`
    : 'I’ll be staying at the home and I agree to its house rules.';
  document.title = `Checkout · ${home.name} | Premier 1 Rentals`;

  if (!cfg.stripeKey) {
    stop(`Online checkout isn’t open yet. Please ${backLink} instead; you won’t be charged until it’s approved.`);
    return;
  }

  const ctl = createBookingController({
    fetchFn: (i, init) => fetch(i, init), sendEmail: sendWeb3Forms,
    listingId: home.listingId, propertyName: home.name, maxGuests: home.maxGuests,
    publicEmail: cfg.publicEmail, accessKey: cfg.accessKey,
  });

  let lastQuote: Quote | null = null;
  let coupon = '';
  let seq = 0;
  let card: CardField | null = null;
  let cardLoading: Promise<CardField | null> | null = null;

  /* ---------- Extras ---------- */
  const extrasEl = $('[data-extras]');
  const chargedGroup = $('[data-charged-group]');
  const chargedList = $('[data-charged]');
  const requestsGroup = $('[data-requests-group]');
  const requestsList = $('[data-requests]');
  const requestedBox = $('[data-requested]');
  const requestedList = $('[data-requested-list]');
  const chosenUpsells = new Set<string>();
  const chosenRequests = new Set<string>();
  const extrasMsg = $('[data-extras-msg]');
  let offered: Upsell[] = [];
  let extrasTimer: ReturnType<typeof setTimeout> | undefined;
  /** Last successful quote, so a failed re-price after ticking an extra can roll back instead of closing checkout. */
  let lastGood: { quote: Quote; summary: PriceSummary; upsells: Upsell[]; available: boolean; applied: string[] } | null = null;
  let requestOptions: RequestExtra[] = home.requests;

  const money = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
  const optionHtml = (name: string, value: string, title: string, price: string, checked: boolean) =>
    `<label class="option"><input type="checkbox" name="${name}" value="${esc(value)}"${checked ? ' checked' : ''} /> <span><strong>${esc(title)}</strong><span class="price">${esc(price)}</span></span></label>`;

  const renderRequested = () => {
    const picked = requestOptions.filter((r) => chosenRequests.has(r.id));
    requestedBox.hidden = !picked.length;
    requestedList.innerHTML = picked.map((r) => `<li>${esc(r.title)}</li>`).join('');
  };

  /** Charged extras come from Guesty; when Guesty can't offer them, the home's fallback entries become requests. */
  const renderExtras = (upsells: Upsell[], available: boolean) => {
    offered = available ? upsells : [];
    for (const id of [...chosenUpsells]) if (!offered.some((u) => u.id === id)) chosenUpsells.delete(id);
    requestOptions = offered.length ? home.requests : [...home.fallbackCharged, ...home.requests];
    for (const id of [...chosenRequests]) if (!requestOptions.some((r) => r.id === id)) chosenRequests.delete(id);
    chargedList.innerHTML = offered
      .map((u) => optionHtml('upsell', u.id, u.name, `${money(u.amount)} ${u.unit === 'night' ? '/ night' : 'per stay'}`, chosenUpsells.has(u.id)))
      .join('');
    requestsList.innerHTML = requestOptions.map((r) => optionHtml('request', r.id, r.title, r.price, chosenRequests.has(r.id))).join('');
    chargedGroup.hidden = !offered.length;
    requestsGroup.hidden = !requestOptions.length;
    extrasEl.hidden = !offered.length && !requestOptions.length;
    renderRequested();
  };

  chargedList.addEventListener('change', (e) => {
    const box = e.target as HTMLInputElement;
    if (box.checked) chosenUpsells.add(box.value); else chosenUpsells.delete(box.value);
    // Wait for the guest to finish ticking, and drop any quote already in flight.
    seq++;
    submitBtn.disabled = true;
    quoteEl.innerHTML = '<p class="hint">Checking live prices…</p>';
    clearTimeout(extrasTimer);
    extrasTimer = setTimeout(() => void quote(true), 400);
  });
  requestsList.addEventListener('change', (e) => {
    const box = e.target as HTMLInputElement;
    if (box.checked) chosenRequests.add(box.value); else chosenRequests.delete(box.value);
    renderRequested();
  });
  renderExtras([], true);

  const renderSummary = (s: PriceSummary) => {
    quoteEl.innerHTML = `<p class="hint">${esc(s.perNightLabel)}</p><dl>${s.lines.map((l) => `<dt>${esc(l.label)}</dt><dd>${esc(l.amount)}</dd>`).join('')}
      <dt class="total">Total</dt><dd class="total">${esc(s.total)}</dd></dl>`;
  };

  function ensureCard(q: Quote): Promise<CardField | null> {
    if (card) { card.setAmount(q.total, q.currency); return Promise.resolve(card); }
    cardLoading ??= mountCard($('[data-card]'), cfg.stripeKey!, q.total, q.currency)
      .then((c) => (card = c))
      .catch(() => {
        cardLoading = null;
        stop(`Card payment couldn’t load just now. Please refresh to try again, or ${backLink}.`);
        return null;
      });
    return cardLoading;
  }

  async function quote(fromExtras = false) {
    const my = ++seq;
    extrasMsg.textContent = '';
    quoteEl.innerHTML = '<p class="hint">Checking live prices…</p>';
    submitBtn.disabled = true;
    const r = await ctl.requestQuote(stay.checkIn, stay.checkOut, stay.guests, coupon || undefined, [...chosenUpsells]);
    if (my !== seq) return; // a newer promo code superseded this one
    if ('error' in r && fromExtras && lastGood) {
      // Keep checkout open: undo the change and show the last good price.
      lastQuote = lastGood.quote;
      chosenUpsells.clear();
      lastGood.applied.forEach((id) => chosenUpsells.add(id));
      renderSummary(lastGood.summary);
      renderExtras(lastGood.upsells, lastGood.available);
      extrasMsg.textContent = 'We couldn’t update the price for that extra just now. Please try again in a moment.';
      submitBtn.disabled = false;
      return;
    }
    if ('error' in r) {
      lastQuote = null;
      if (r.canRequest) stop(`We couldn’t load live prices just now, so online checkout is paused. Please ${backLink}.`);
      else stop(`${esc(r.error)} <a href="${esc(homeUrl)}">Choose other dates</a>.`);
      return;
    }
    lastQuote = r.quote;
    renderSummary(r.summary);
    // Tick only what Guesty actually added to the total.
    const wanted = [...chosenUpsells];
    chosenUpsells.clear();
    r.appliedUpsellIds.forEach((id) => chosenUpsells.add(id));
    if (wanted.some((id) => !chosenUpsells.has(id))) {
      extrasMsg.textContent = 'That extra couldn’t be added to your total online. You can tick it under requests instead.';
    }
    renderExtras(r.upsells, r.upsellsAvailable);
    lastGood = { quote: r.quote, summary: r.summary, upsells: r.upsells, available: r.upsellsAvailable, applied: r.appliedUpsellIds };
    promoMsg.className = 'promo-msg';
    promoMsg.textContent = '';
    if (r.quote.coupon) {
      promoMsg.textContent = r.quote.coupon.applied ? `Promo code ${r.quote.coupon.code} applied.` : `${r.quote.coupon.code} isn’t valid for these dates.`;
      if (!r.quote.coupon.applied) promoMsg.className = 'promo-msg bad';
    }
    submitBtn.disabled = false;
    void ensureCard(r.quote);
  }

  main.hidden = false;
  void ctl.paymentReady().then((ok) => {
    if (!ok) stop(`Online checkout isn’t available for ${esc(home.name)} right now. Please ${backLink} instead.`);
  });
  void quote();

  root.querySelector('[data-promo-apply]')!.addEventListener('click', () => {
    coupon = promoInput.value.trim().replace(/[^A-Za-z0-9]/g, '');
    promoInput.value = coupon;
    void quote();
  });
  promoInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); root.querySelector<HTMLButtonElement>('[data-promo-apply]')!.click(); } });

  const showErrors = (errors: Record<string, string> = {}) => {
    form.querySelectorAll<HTMLElement>('[data-err]').forEach((p) => {
      const msg = errors[p.dataset.err!] ?? '';
      p.id ||= `co-err-${p.dataset.err}`;
      p.textContent = msg;
      const input = form.querySelector<HTMLInputElement>(`[name="${p.dataset.err}"]`);
      if (input) { input.setAttribute('aria-invalid', String(!!msg)); if (msg) input.setAttribute('aria-describedby', p.id); }
    });
    const first = Object.keys(errors)[0];
    if (first) (form.querySelector<HTMLElement>(`[name="${first}"]`) ?? form.querySelector<HTMLElement>(`[data-err="${first}"]`))?.focus();
  };

  const say = (message: string, isError: boolean) => {
    statusEl.hidden = false;
    statusEl.className = `form-status${isError ? ' form-status--error' : ''}`;
    statusEl.textContent = message;
    window.turnstile?.reset(form.querySelector('.cf-turnstile') ?? undefined);
  };

  const showBooked = (code: string, email: string, protection: 'hold' | 'insurance', emailSent: boolean) => {
    main.hidden = true;
    $('[data-title]').hidden = true;
    $('[data-back]').hidden = true;
    $('[data-code]').textContent = code;
    $('[data-done-stay]').textContent = `${home.name}, ${longDate(stay.checkIn)} to ${longDate(stay.checkOut)}, ${stay.guests} ${stay.guests === 1 ? 'guest' : 'guests'}.`;
    $('[data-done-email]').textContent = email;
    const asked = requestOptions.filter((r) => chosenRequests.has(r.id)).map((r) => r.title);
    const doneExtras = $('[data-done-extras]');
    doneExtras.hidden = !asked.length;
    doneExtras.textContent = !asked.length ? ''
      : emailSent ? `Requested extras: ${asked.join(', ')}. We’ll confirm these with you by email.`
        : `Requested extras: ${asked.join(', ')}. Please email these to ${cfg.publicEmail} so we can arrange them.`;
    $('[data-done-protect]').textContent = protection === 'hold'
      ? 'A $500 refundable security hold will be placed on your card before check-in and released 48 hours after check-out.'
      : 'We’ll email you how to buy your trip insurance. Please buy it before check-in.';
    const done = $('[data-done]');
    done.hidden = false;
    done.focus();
    window.scrollTo({ top: 0 });
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!lastQuote || submitBtn.disabled) return;
    const fd = new FormData(form);
    const base = {
      checkIn: stay.checkIn, checkOut: stay.checkOut, guests: stay.guests,
      firstName: String(fd.get('firstName') ?? ''), lastName: String(fd.get('lastName') ?? ''),
      email: String(fd.get('email') ?? ''), phone: String(fd.get('phone') ?? ''),
      message: String(fd.get('message') ?? ''), smsConsent: fd.get('smsConsent') === 'on',
      termsAccepted: fd.get('termsAccepted') === 'on',
      turnstileToken: String(fd.get('cf-turnstile-response') ?? ''),
    };
    statusEl.hidden = true;

    // Check the simple fields first so the card isn't tokenized for nothing.
    const protection = fd.get('protection');
    const local: Record<string, string> = {};
    if (!base.firstName.trim()) local.firstName = 'Enter your first name.';
    if (!base.lastName.trim()) local.lastName = 'Enter your last name.';
    if (!/^\S+@\S+\.\S+$/.test(base.email.trim())) local.email = 'Enter a valid email address.';
    if (base.phone.replace(/\D/g, '').length < 7) local.phone = 'Enter a mobile number we can reach you on.';
    if (protection !== 'hold' && protection !== 'insurance') local.protection = 'Choose a damage protection option.';
    if (fd.get('rulesAccepted') !== 'on') local.rulesAccepted = 'Please confirm you meet the home’s requirements and house rules.';
    if (!base.termsAccepted) local.termsAccepted = 'Please accept the booking terms and privacy policy.';
    if (Object.keys(local).length) { showErrors(local); return; }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Booking…';
    const reset = () => { submitBtn.disabled = false; submitBtn.textContent = 'Confirm and pay'; };
    const c = await ensureCard(lastQuote);
    if (!c) { reset(); return; }
    const tok = await c.tokenize({ name: `${base.firstName} ${base.lastName}`.trim(), email: base.email, phone: base.phone });
    if ('error' in tok) { reset(); showErrors({ ccToken: tok.error }); return; }

    const result = await ctl.book({
      ...base, ccToken: tok.token, protection: protection as 'hold' | 'insurance',
      rulesAccepted: true, expectedTotal: lastQuote.total, coupon: coupon || undefined,
      upsellIds: [...chosenUpsells],
      chargedExtraNames: offered.filter((u) => chosenUpsells.has(u.id)).map((u) => u.name),
      requestedExtraTitles: requestOptions.filter((r) => chosenRequests.has(r.id)).map((r) => r.title),
    });
    reset();
    showErrors(result.fieldErrors);
    if (result.status === 'booked') { showBooked(result.confirmationCode ?? '', base.email, protection as 'hold' | 'insurance', result.emailSent !== false); return; }
    if (result.status === 'price-changed' && result.summary && result.quote) {
      lastQuote = result.quote;
      renderSummary(result.summary);
      card?.setAmount(result.quote.total, result.quote.currency);
      say(`${result.message} Check the new total, then press “Confirm and pay” again.`, true);
      return;
    }
    if (result.status === 'extras-changed') { say(result.message, true); void quote(); return; }
    if (result.status === 'uncertain') { form.hidden = true; say(result.message, true); statusEl.hidden = false; form.insertAdjacentElement('afterend', statusEl); return; }
    say(result.message, true);
  });
}
