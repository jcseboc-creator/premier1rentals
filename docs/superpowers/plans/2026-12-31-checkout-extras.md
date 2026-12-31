# Checkout Extras Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Guests tick extras on the checkout page: pool heating and spa are charged with the stay through Guesty upsells, and everything else is emailed to info@ as a request.

**Architecture:** A shared server helper prices a stay with the chosen Guesty upsell IDs. `/api/quote` and `/api/book` both use it, so the total that's shown and the total that's charged come from the same code. Request extras are a static per-home list in site config. The existing post-booking Web3Forms email carries both kinds of extras. The checkout page renders an Extras section from the quote response and the config.

**Tech Stack:** Astro (static), Cloudflare Pages Functions, TypeScript, Vitest, Guesty Booking Engine API.

**Spec:** `docs/superpowers/specs/2026-12-31-checkout-extras-design.md`

## Global Constraints

- Charged-extra prices come only from Guesty. The only charged-extra prices in site config are the fallback request entries (pool heating $150/night, spa $75/night).
- A booking must never fail or be blocked because extras couldn't load.
- Nothing is charged for request extras. They never change the total.
- `/api/book` accepts only upsell IDs that Guesty offered for that quote.
- Copy (exact): section heading "Extras"; charged group "Added to your total"; request group "Requests — we'll confirm and charge separately"; summary label "Requested extras (confirmed separately)".
- Email fields (exact): `Extras charged`, `Extras requested` (value `—` when none).
- Run all commands from `site/`. Full suite: `npm test`; build: `npm run build`.

## Review Focus

1. Upsell lookup returns 403/404 (pilot off) → quote still succeeds, `upsellsAvailable: false`, and pool/spa show as requests (Task 3 test `falls back when upsells are unavailable`).
2. A tampered `upsellIds` at `/api/book` (an ID Guesty didn't offer) → 409 `EXTRAS_CHANGED`, no reservation created (Task 4 test).
3. A guest ticks and unticks quickly → only the latest quote renders, and the submit button stays disabled while pricing (Task 6 uses the existing `seq` guard; manual check).
4. Total moves between quote and book with upsells applied → existing `PRICE_CHANGED` 409 path (Task 4 test).
5. The Web3Forms email fails after a successful booking → result is still `booked` (Task 5 test).

---

### Task 1: Extras config

**Files:**
- Create: `src/config/extras.ts`
- Test: `tests/extras-config.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface RequestExtra { id: string; title: string; price: string }
  export function requestExtrasFor(slug: string): RequestExtra[]
  export function fallbackChargedFor(slug: string): RequestExtra[]
  ```
  Slugs are the `brand.slug` values in `src/config/properties.ts`. Use `grep slug src/config/properties.ts` for the exact strings.

- [ ] **Step 1: Write the failing tests**

```ts
it('Palm Diamond requests, in order', () => {
  expect(requestExtrasFor(PALM).map((e) => e.id)).toEqual(['housekeeping', 'early-checkin', 'late-checkout', 'hibachi', 'tea-party', 'groceries']);
});
it('River’s Ace requests', () => { expect(requestExtrasFor(RIVER).map((e) => e.id)).toEqual(['housekeeping', 'early-checkin', 'late-checkout']); });
it('Summit requests', () => { expect(requestExtrasFor(SUMMIT).map((e) => e.id)).toEqual(['housekeeping', 'early-checkin', 'late-checkout', 'lift-tickets', 'hibachi']); });
it('prices as Netty gave them', () => {
  const p = Object.fromEntries(requestExtrasFor(PALM).map((e) => [e.id, e.price]));
  expect(p.housekeeping).toBe('$200 per clean');
  expect(p['tea-party']).toBe('From $75 per guest');
  expect(p.groceries).toBe('$95–$150 by grocery total');
  expect(p['early-checkin']).toBe('Based on nightly rate, subject to availability');
});
it('fallback charged extras', () => {
  expect(fallbackChargedFor(PALM)).toEqual([{ id: 'pool-heating', title: 'Pool heating', price: '$150 / night, confirmed separately' }]);
  expect(fallbackChargedFor(RIVER)).toEqual([{ id: 'spa', title: 'Spa', price: '$75 / night, confirmed separately' }]);
  expect(fallbackChargedFor(SUMMIT)).toEqual([]);
});
it('unknown home has none', () => { expect(requestExtrasFor('nope')).toEqual([]); });
```

Titles: Extra housekeeping, Early check-in, Late check-out, Hibachi chef, Tea party, Pre-arrival grocery concierge, Discounted lift tickets (price `Snow Summit, Bear Mountain or Snow Valley`). The price for Hibachi chef is `Priced on request`.

- [ ] **Step 2:** Run `npx vitest run tests/extras-config.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement `src/config/extras.ts`.
- [ ] **Step 4:** Rerun. Expected: PASS.
- [ ] **Step 5:** Commit `feat: extras config per home`.

### Task 2: Guesty upsell calls

**Files:**
- Modify: `src/lib/guesty/types.ts`, `src/lib/guesty/client.ts`, `functions/_lib/mock.ts`
- Test: `tests/guesty/upsells.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // types.ts
  export interface Upsell { id: string; name: string; amount: number; unit: 'night' | 'stay' }
  // Quote gains: inquiryId?: string
  // client.ts
  export async function listUpsells(env: GuestyEnv, quote: Quote, fetchFn?: FetchFn): Promise<Upsell[]>
  export async function applyUpsells(env: GuestyEnv, quote: Quote, feeIds: string[], fetchFn?: FetchFn): Promise<Quote>
  ```
- Endpoints (from the spec's Guesty link): GET `/reservations/upsell/{inquiryId}/{listingId}/fee`, POST `/reservations/upsell/{quoteId}`, GET `/reservations/quotes/{quoteId}`. Read the request and response bodies from https://booking-api-docs.guesty.com/reference before writing the mapping. `createQuote` must keep the input it was given (listingId, coupon) so that `applyUpsells` can rebuild a full `Quote` from the re-read quote: reuse the existing RawQuote→Quote mapping, extracted into `toQuote(raw, input)`.

- [ ] **Step 1: Write the failing tests** using a stubbed `fetchFn` (follow `tests/guesty/client.test.ts`):
  - `listUpsells maps Guesty fees to Upsell` → expects `[{ id: 'f1', name: 'Pool heating', amount: 150, unit: 'night' }]` and that the URL contains the inquiry ID, not the quote ID.
  - `applyUpsells posts the fee ids then returns the re-read quote` → expects the POST body to contain `f1`, and the returned `quote.lines` to include `{ label: 'Pool heating', amount: 450 }`, with the total updated.
  - `applyUpsells with no ids returns the quote unchanged without calling Guesty`.
- [ ] **Step 2:** Run `npx vitest run tests/guesty/upsells.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. In `mock.ts`, add the three endpoints. The quote response carries `inquiryId: 'mocki'`. The Palm Diamond's listing offers `{ Pool heating, $150, per night }`, the River's Ace's offers `{ Spa, $75, per night }`, and the Summit offers none. A re-read quote adds an invoice item of amount × nights for each applied fee.
- [ ] **Step 4:** Rerun the new tests and `npx vitest run tests/guesty`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: Guesty upsell calls`.

### Task 3: Price a stay with extras

**Files:**
- Create: `src/lib/booking/price-stay.ts`
- Test: `tests/booking/price-stay.test.ts`

**Interfaces:**
- Consumes: `createQuote`, `listUpsells`, `applyUpsells` (Task 2).
- Produces:
  ```ts
  export interface PricedStay { quote: Quote; upsells: Upsell[]; upsellsAvailable: boolean; rejectedUpsellIds: string[] }
  export async function priceStay(env: GuestyEnv, input: { listingId: string; checkIn: string; checkOut: string; guests: number; coupon?: string; upsellIds?: string[] }, fetchFn?: FetchFn): Promise<PricedStay>
  ```
  Order of operations: create the quote, list the upsells, apply only the chosen IDs that are in the list, and report any others in `rejectedUpsellIds`. If `listUpsells` throws, return the plain quote with `upsells: []` and `upsellsAvailable: false`, and put every chosen ID in `rejectedUpsellIds`. Errors from `createQuote` propagate unchanged.

- [ ] **Step 1: Write the failing tests** (with `mockGuestyFetch` from `functions/_lib/mock.ts`):
  - `adds chosen upsells to the total`: Palm Diamond, 3 nights, `upsellIds: [poolId]` → total equals the plain total + 450; `rejectedUpsellIds` is `[]`.
  - `ignores ids Guesty did not offer`: `upsellIds: ['bogus']` → total equals the plain total; `rejectedUpsellIds` is `['bogus']`.
  - `falls back when upsells are unavailable`: a fetch that returns 403 for `/reservations/upsell/` → `upsellsAvailable: false`, a plain quote, no throw.
- [ ] **Step 2:** Run `npx vitest run tests/booking/price-stay.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Rerun. Expected: PASS.
- [ ] **Step 5:** Commit `feat: price a stay with extras`.

### Task 4: Quote and book APIs take extras

**Files:**
- Modify: `functions/api/quote.ts`, `functions/api/book.ts`, `src/lib/booking/validate.ts`
- Test: `tests/functions/api.test.ts`, `tests/functions/book.test.ts`, `tests/booking/validate.test.ts`

**Interfaces:**
- Consumes: `priceStay` (Task 3).
- Produces:
  - `normalizeUpsellIds(v: unknown): string[]` in `validate.ts`: keeps strings matching `/^[A-Za-z0-9_-]{1,64}$/`, removes duplicates, at most 5.
  - `BookInput` gains `upsellIds: string[]` and `requestedExtras: string[]`. The second is normalized the same way and checked against `requestExtrasFor` by the client only; the server just passes it through.
  - `POST /api/quote` body gains `upsellIds?: string[]`. The 200 response is `{ quote, summary, upsells: Upsell[], upsellsAvailable: boolean }`.
  - `POST /api/book`: if `rejectedUpsellIds` is not empty, it returns 409 `{ code: 'EXTRAS_CHANGED', message: 'The extras for this stay have changed. Please review them and try again.' }` before booking. Otherwise the flow is unchanged, with `priceStay` replacing `createQuote`.
- Also: update `normalizeCoupon` and the coupon handling in `client.ts` to **keep the case** (`LACoFD15off`). Strip only non-alphanumerics, and compare `applied` case-insensitively. Update the existing coupon tests to match.

- [ ] **Step 1: Write the failing tests:**
  - `quote returns upsells for the Palm Diamond` → `body.upsells[0].name === 'Pool heating'` and `upsellsAvailable === true`.
  - `quote with upsellIds includes the extra in the total`.
  - `book rejects an upsell Guesty did not offer` → 409 `EXTRAS_CHANGED`, and the `/instant` mock is not called.
  - `book with a chosen upsell books when expectedTotal includes it`.
  - `book returns PRICE_CHANGED when expectedTotal excludes the chosen upsell`.
  - `normalizeUpsellIds drops junk and caps at 5`.
  - `normalizeCoupon keeps case: 'LACoFD15off'`.
- [ ] **Step 2:** Run `npx vitest run tests/functions tests/booking/validate.test.ts`. Expected: new tests FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. Expected: all PASS.
- [ ] **Step 5:** Commit `feat: quote and book with extras`.

### Task 5: Booking controller carries extras

**Files:**
- Modify: `src/scripts/booking-panel.ts`
- Test: `tests/scripts/booking-instant.test.ts`

**Interfaces:**
- Consumes: the API shapes from Task 4.
- Produces:
  - `requestQuote(checkIn, checkOut, guests, coupon?, upsellIds?: string[])` resolves to `{ quote, summary, upsells, upsellsAvailable } | { error, canRequest? }`.
  - `book(i)`, where `i` includes `upsellIds` and `requestedExtras`. Its booking email adds `'Extras charged'` (comma-joined upsell names, or `—`) and `'Extras requested'` (comma-joined request titles, or `—`). The controller receives names and titles, not IDs, through two new fields on the input: `chargedExtraNames: string[]` and `requestedExtraTitles: string[]`. These go only into the email and are never sent to `/api/book`.
  - A 409 `EXTRAS_CHANGED` maps to `{ status: 'error', message: body.message }`.

- [ ] **Step 1: Write the failing tests:**
  - `email lists charged and requested extras` → `payload['Extras charged'] === 'Pool heating'` and `payload['Extras requested'] === 'Extra housekeeping, Hibachi chef'`.
  - `email shows — when no extras`.
  - `still booked when the email fails` → `sendEmail` rejects, and `r.status === 'booked'`.
  - `requestQuote sends upsellIds`.
- [ ] **Step 2:** Run `npx vitest run tests/scripts/booking-instant.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: booking email carries extras`.

### Task 6: Checkout Extras section

**Files:**
- Modify: `src/pages/checkout.astro`, `src/scripts/checkout-dom.ts`
- Test: `tests/build-output.test.ts` (add one assertion)

**Interfaces:**
- Consumes: `requestExtrasFor`, `fallbackChargedFor` (Task 1, passed to the page through `cfg.homes[].requests` and `cfg.homes[].fallbackCharged`), and `requestQuote` and `book` (Task 5).
- Behaviour:
  - New `<fieldset data-extras>` between "Your details" and "Damage protection", with the exact copy from Global Constraints.
  - After each quote, render the charged group from `upsells` as checkboxes labelled `Name · $150 / night` (or `· $X per stay`). Keep ticked state across re-quotes. If `upsellsAvailable` is false, or the list is empty, hide the charged group, and if the home has fallback entries, prepend them to the requests.
  - Ticking or unticking a charged box re-runs `quote()` with the ticked IDs. The `seq` guard and the disabled submit button already cover overlapping clicks.
  - Ticked requests show in the summary under the total as "Requested extras (confirmed separately)" with their titles. They're re-rendered on change, with no re-quote.
  - On submit, pass `upsellIds`, `requestedExtras`, `chargedExtraNames` and `requestedExtraTitles` to `ctl.book`. On `booked`, the done screen adds a `<li>` "Requested extras: … We'll confirm these with you by email." when any were ticked.
  - Hide the section entirely when a home has no charged and no request extras.

- [ ] **Step 1: Write the failing test** in `tests/build-output.test.ts`: the built `dist/checkout.html` contains `data-extras` and `Requests — we'll confirm and charge separately`.
- [ ] **Step 2:** Run `npm run build && npx vitest run tests/build-output.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm run build && npm test`. Expected: PASS.
- [ ] **Step 5: Manual check** with the local server in mock mode (`GUESTY_MOCK=1`, port 8788). On the Palm Diamond checkout page, ticking Pool heating adds $150 × nights to the total, and unticking removes it. The Summit page shows no charged group. Make the upsell mock return 403 and check that pool heating moves into the requests list. Check at 1280 px and 375 px wide.
- [ ] **Step 6:** Commit `feat: Extras section on checkout`.

### Task 7: Homepage add-ons copy

**Files:**
- Modify: `src/components/AddOns.astro`
- Test: `tests/story.test.ts` (add one case)

- [ ] **Step 1: Write the failing test:** `AddOns.astro` doesn't contain `Mention what you’d like in your message`, and does contain `Choose extras when you book`.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** Replace the sentence with: "Optional extras we arrange for you. Choose extras when you book: pool heating and spa are added to your total, and we'll confirm everything else with you."
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: homepage add-ons point to checkout extras`.
