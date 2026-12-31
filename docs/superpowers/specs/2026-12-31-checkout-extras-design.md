# Checkout extras — design

Date: 31 Dec 2026 · Status: waiting for Jenine's approval

## Why

Netty wants guests to choose extras while they book instead of mentioning them in a message (which is what the homepage asks today). Two goals: earn more per booking, and stop the back-and-forth over email. Her words: pool heating (Palm Springs) and spa (Laughlin) "would be charged for all of the nights of their reservation" once selected; the other items are things guests are "interested in".

## Goals

- On the checkout page, each home shows its own extras as tick boxes.
- **Charged extras** (pool heating, spa) are added to the price and charged with the stay, in the one card charge Guesty already makes.
- **Requested extras** (everything else) are ticked, shown with a guide price, and sent to Netty to confirm and charge afterwards. Nothing extra is charged at checkout for them.
- Netty receives every request, plus the guest's "Message for your host", by email at info@premier1rentals.com.

## Non-goals

- No charging of variable-price items (early/late check-in, lift tickets, hibachi, tea party, groceries) at checkout.
- No quantity pickers or date pickers for extras in this version (e.g. which day housekeeping happens). The guest uses the message box for details.
- No changes to the homes' booking pages before checkout.

## Anti-goals (a failure even if it "works")

- A guest is charged for something they didn't tick, or charged a different total from the one shown.
- A booking fails or is blocked because the extras couldn't load.
- A price shown on the site disagrees with what Guesty charges.

## Constraints

- Checkout is instant booking: `functions/api/book.ts` makes a fresh Guesty quote, refuses if the total moved, then Guesty charges the card (`createInstantReservation`). The site cannot add its own charges.
- Guesty Booking Engine API supports optional extras ("upsells") on a quote: create quote → list upsells for it → add chosen fee IDs to the quote → re-read quote → book. Docs: https://booking-api-docs.guesty.com/docs/understanding-the-upsell-workflow . These endpoints are marked **[Pilot]**; they may need enabling for Netty's account. The lookup takes the quote's **inquiry ID**, not the quote ID.
- In Guesty, each upsell fee must have "Sync fee" for the Booking Engine turned off, or it can be charged twice.
- Request emails go through Web3Forms, whose key is still a placeholder. It must be created on info@premier1rentals.com before go-live.

## Approaches considered

1. **Guesty holds the charged prices (chosen).** Netty sets up Pool heating and Spa as upsell fees in Guesty. Checkout asks Guesty which upsells the quote offers and shows those. Request extras are a fixed list in the site's config. Prices for charged extras live only in Guesty, so they can't disagree. Catch: relies on Guesty's pilot endpoints.
2. **The site holds every price.** All extras and prices in site config; the site maps choices to Guesty fee IDs. Rejected: every charged price lives in two places and can drift.
3. **Everything as requests.** Nothing charged at checkout; Netty charges all extras afterwards. Rejected by Jenine: she wants spa and pool heating charged at booking.

## The design

### What the guest sees (checkout page, new "Extras" section between "Your details" and "Damage protection")

```
Extras
Added to your total
  [ ] Pool heating · $150 / night        ← from Guesty, Palm Springs only
Requests — we'll confirm and charge separately
  [ ] Extra housekeeping · $200 per clean
  [ ] Early check-in · based on nightly rate, subject to availability
  [ ] Late check-out · based on nightly rate, subject to availability
  [ ] Hibachi chef · priced on request
  [ ] Tea party · from $75 per guest
  [ ] Pre-arrival grocery concierge · $95–$150 by grocery total
```

- Ticking a charged extra re-prices the stay (same "Checking live prices…" behaviour as the promo code) and its line appears in the summary's price list.
- Ticked requests appear under the total as "Requested extras (confirmed separately)", with no amount added.
- The confirmation screen lists the requested extras and says Netty will confirm them.

### Extras per home

| Home | Charged (from Guesty) | Requests (site config) |
|---|---|---|
| The Palm Diamond (Palm Springs) | Pool heating, $150/night | Extra housekeeping $200/clean · Early check-in · Late check-out · Hibachi chef · Tea party (from $75/guest, by package) · Pre-arrival grocery concierge (up to $300 groceries: $95; $301–$500: $125; $510–$750: $150; over $750: custom quote) |
| The River's Ace (Laughlin) | Spa, $75/night | Extra housekeeping $200/clean · Early check-in · Late check-out |
| The Summit Social Lodge (Big Bear) | none (spa is free) | Extra housekeeping $200/clean · Early check-in · Late check-out · Discounted lift tickets (Snow Summit, Bear Mountain or Snow Valley) · Hibachi chef |

Charged extras show only if Guesty returns them for that quote. The site never hard-codes their prices.

### Money flow

- `/api/quote` takes an optional list of chosen upsell IDs. It creates the quote, fetches the upsells available for it, adds the chosen ones, re-reads the quote, and returns: the quote (with upsell lines in `lines`), the summary, and the available upsells (id, name, price, unit) for the page to render.
- `/api/book` takes the same upsell IDs, rebuilds the quote the same way, and compares the total with `expectedTotal` as it does today. Only IDs that Guesty offered for that quote are accepted.
- Requested extras are sent as a list of ids from the site config. They never affect the total.

### Getting requests and the message to Netty

- After Guesty confirms the booking, the browser already sends one Web3Forms email to info@ (confirmation code, home, dates, guests, guest details, the "Message for your host", protection choice, promo code). It gains two fields: the charged extras and the requested extras.
- If the email fails, the booking still stands. The confirmation screen tells the guest to email their requests to info@.
- If Guesty's instant-booking call accepts a note or message field, also pass the message and requests there (builder to check the docs; email is the source of truth either way).

### When Guesty's extras don't work

If the upsell lookup errors or the pilot isn't enabled, checkout still works: the charged section is hidden and pool heating / spa appear in the requests list instead ("$150 / night, confirmed separately"). This is the only place their prices appear in site config, marked as a fallback.

### Other copy

The homepage "Add-ons" section changes "Mention what you'd like in your message when you book" to say guests can choose extras at checkout.

## Setup Netty (with Jenine) does in Guesty

1. Create two upsell fees: "Pool heating" ($150 per night, The Palm Diamond) and "Spa" ($75 per night, The River's Ace).
2. Turn off "Sync fee" for the Booking Engine on both.
3. Make sure the Booking Engine API upsell feature is enabled for the account (ask Guesty support if the lookup returns nothing).

## Left to the builder

- Exact request/response shapes for the upsell endpoints (check the API reference; the docs give no full body example).
- Where the inquiry ID comes from in the quote response.
- Field names and tests. Use the existing Guesty mock (`functions/_lib/mock.ts`) for upsell responses.

## Related, separate

- Promo codes: `createQuote` upper-cases codes before sending them. Netty's code is `LACoFD15off`. Check whether Guesty codes are case-sensitive once it's set up; stop upper-casing if they are.
