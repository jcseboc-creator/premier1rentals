// Stripe's Payment Element (cards only). Card details stay inside Stripe's iframe; we only ever see a
// single-use pm_… token, which Guesty charges. Loaded on demand from js.stripe.com (Stripe requires that).

/* eslint-disable @typescript-eslint/no-explicit-any */
type StripeJs = any;
declare global { interface Window { Stripe?: (key: string) => StripeJs } }

let loading: Promise<void> | null = null;
function loadStripeJs(): Promise<void> {
  if (window.Stripe) return Promise.resolve();
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://js.stripe.com/v3/';
    s.onload = () => resolve();
    s.onerror = () => { loading = null; reject(new Error('Stripe.js failed to load')); };
    document.head.appendChild(s);
  });
  return loading;
}

export interface CardField {
  setAmount(total: number, currency: string): void;
  /** Validates the card and returns a fresh pm_ token, or a guest-facing error. */
  tokenize(billing: { name: string; email: string; phone: string }): Promise<{ token: string } | { error: string }>;
}

const cents = (n: number) => Math.max(50, Math.round(n * 100));

export async function mountCard(el: HTMLElement, key: string, total: number, currency: string): Promise<CardField> {
  await loadStripeJs();
  const stripe = window.Stripe!(key);
  const elements = stripe.elements({
    mode: 'payment',
    amount: cents(total),
    currency: currency.toLowerCase(),
    paymentMethodCreation: 'manual',
    paymentMethodTypes: ['card'],
    appearance: {
      theme: 'stripe',
      variables: { colorPrimary: '#1a1a1a', borderRadius: '0px', fontFamily: 'Montserrat, system-ui, sans-serif' },
    },
    fonts: [{ cssSrc: 'https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500&display=swap' }],
  });
  elements.create('payment', { layout: 'tabs', fields: { billingDetails: { name: 'never', email: 'never', phone: 'never' } } }).mount(el);

  return {
    setAmount(t, c) { elements.update({ amount: cents(t), currency: c.toLowerCase() }); },
    async tokenize(billing) {
      const submitted = await elements.submit();
      if (submitted.error) return { error: submitted.error.message ?? 'Check your card details.' };
      const { paymentMethod, error } = await stripe.createPaymentMethod({
        elements,
        params: { billing_details: { ...billing, address: undefined } },
      });
      if (error || !paymentMethod) return { error: error?.message ?? 'Check your card details.' };
      return { token: paymentMethod.id as string };
    },
  };
}
