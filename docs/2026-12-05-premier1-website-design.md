# Premier 1 Rentals — Direct Booking + Co-Hosting Website

**Design document** · 2026-12-05 · Status: draft for approval

---

## 1. Intent — why this exists

Premier 1 Rentals is a new short-term-rental business owned by **Netty** (a Premier 1 Realty company) with three branded homes. She tried Guesty's own direct-booking website builder and didn't love it, so this is an independent site that keeps Guesty as the engine: calendar, pricing (including Guesty PriceOptimizer), OTA sync, payments and guest messaging all stay in Guesty. A direct booking blocks the Airbnb/VRBO calendars automatically, and vice versa.

Her homes:

| Home | Location | Accent palette |
|---|---|---|
| The Summit Social Lodge | Big Bear Lake, CA | Forest green, woodland sage, gold, ivory |
| The Palm Diamond | Palm Springs, CA | Desert teal, soft coral, gold, ivory |
| The River's Ace | Laughlin, NV | Deep river blue, turquoise, gold, ivory |

The owner wants two things from one website:

1. **Direct bookings** — guests find a home, see live prices and availability, and send a booking request without going through Airbnb/VRBO. She approves it in Guesty; Guesty then sends the welcome message and the payment request, the same way she already works with Airbnb.
2. **Co-hosting leads** — property owners learn about her co-hosting service and send their details through a form so she can follow up with a quote.

The business is just starting, so **running cost must stay as close to $0/month as possible.**

## 2. Goals, non-goals, anti-goals

**Goals**
- A luxury, editorial site in the Premier 1 brand, inspired by key.co.
- Live nightly prices and blocked dates pulled from Guesty.
- Booking requests created directly in Guesty as pending requests (request-to-book, never instant).
- Email notice of each booking request to **premier1realty@yahoo.com**.
- Co-host form (name, email, phone, property address) emailed to **info@premieronerentals.com** (temporarily premier1realty@yahoo.com until that inbox exists).
- Listing content (photos, description, amenities, bedrooms, etc.) comes from Guesty so she maintains it in one place.
- Works well on phones.

**Non-goals (for this version)**
- Taking card payments on the website. All money goes through Guesty.
- Guest accounts / sign-in.
- An owner portal or dashboard for co-hosted owners.
- Concierge/add-on services, press logos, partner logos, promo banners, blog, multi-language.

**Anti-goals — it fails if any of these happen, even if it "works"**
- A guest is charged or told they're confirmed before she approves.
- A double-booking because the site showed stale availability.
- Guesty credentials visible in the browser or the code repository.
- Any required monthly bill.
- The site looks like a generic template rather than the Premier 1 brand.

## 3. Constraints

- **Guesty plan:** "Guesty PMS" (believed to be the Pro tier). The design depends on the **Guesty Booking Engine API** being available in her account (Integrations → Marketplace). *If it is not available, see §9 Fallback.*
- **Domain:** owned at GoDaddy. Meeting notes point to **premier1rentals.com** (emails planned as info@premier1rentals.com); "PremierOneRentals.com" also appears. To be confirmed. The domain and every email address are single config values.
- **Emails:** professional addresses (info@, support@) will be set up in Outlook through GoDaddy; not live yet. Until then all forms go to premier1realty@yahoo.com.
- **Phone:** a business number with scheduled routing (VA during business hours, then Netty) is being set up — **Quo** per latest direction (the meeting notes said GoDaddy). Shown in header/footer once live.
- **Marketing:** Netty is setting up Mailchimp (free tier) for past-guest campaigns.
- **Operations:** a VA will handle back-end work, including approving requests in Guesty, while Netty travels. The flow must be clear for someone other than Netty.
- **Brand assets** (in this folder): header logo, monogram, Premier 1 Realty logo, three property logos, hero images, palette and font sheets.
- **Fonts:** Bodoni Moda (headings), Montserrat (body/buttons) — both Google Fonts. Brittany Signature (paid) is replaced by **Great Vibes** (Google Fonts) for script accents.

## 4. Approaches considered

| | Approach | Trade-off | Decision |
|---|---|---|---|
| A | Custom site, booking handed off to Guesty's hosted booking pages | Cheapest integration, but guests leave the branded site to book; no live prices on our pages | Not chosen — she wants live prices on the site |
| B | Custom site + plain email request form | Fully on-brand, but she re-types every booking into Guesty; no live prices; double-booking risk | Not chosen |
| C | Guesty's own website builder only | Fastest, but templated look and weak co-host section | Not chosen |
| **D** | **Custom site + Guesty Booking Engine API through a small free server function** | Live prices/dates and requests land in Guesty automatically; needs the API to be on her plan | **Chosen** |

Chosen because it is the only option that gives live prices and dates on a fully branded site while keeping every payment and approval inside Guesty, at no monthly cost.

## 5. Decided with the client

- Two audiences, two areas: booking pages for guests, a separate co-hosting page for owners.
- Request-to-book; she approves in Guesty.
- Guesty sends the welcome message and payment request after approval (Guesty automations, configured by her).
- Co-host form fields: name, email, phone, property address. Pricing shown as **"Contact for a quote."**
- Live nightly prices and blocked-out dates from Guesty.
- Free Google look-alike for the script font.
- Footer line: **"A Premier 1 Realty Company"** with the Realty logo.
- Visual direction from key.co (details in §6.2).

## 6. The design

### 6.1 Site map

| Page | Contents |
|---|---|
| **Home** `/` | Full-screen hero (photo with slow zoom, serif headline + script accent) · sticky search bar (Destination: Big Bear / Palm Springs / Laughlin · Dates · Guests) · "Our Homes" — three large property cards · "Collections" — Mountain, Desert, River · alternating photo/text sections: Why Book Direct, Hosted by Premier 1, About · co-hosting teaser ("Own a property? Let us host it.") · footer |
| **Search results** `/stays?…` | The three homes filtered by guests and marked available/unavailable for the chosen dates, with the live total when available |
| **Property** `/stays/summit-social-lodge`, `/stays/palm-diamond`, `/stays/rivers-ace` | Themed in that home's accent colors and logo · photo gallery (lightbox) · stats (bedrooms, baths, guests) · description · amenities · house rules and cancellation policy · location (city/area, map image, no exact address) · **booking panel**: date-range calendar with blocked dates, guest count, live price breakdown, then the Request to Book form |
| **Co-hosting** `/co-hosting` | Hero · what's included · how it works (3–4 steps) · "Contact for a quote" · lead form |
| **About / Contact** `/about` | Her story, contact email and phone |
| **Policies** `/policies` | General booking terms, privacy notice |
| **Footer (all pages)** | Logo · "A Premier 1 Realty Company" · email + phone · Instagram and TikTok links · Mailchimp newsletter sign-up (free embedded form) |
| **Thank-you states** | Shown inline after each form is sent |

### 6.2 Visual system

- **Palette:** Luxury Black `#000000` (header, footer) · Warm Ivory `#F7F1E3` (page background) · Champagne Gold `#D4B477` (booking buttons, dividers, icons) · Soft Charcoal `#252525` (body text, dark sections) · Warm Sand `#E8E0D4` (alternating sections) · Deep Forest `#183C32` and Muted Sage `#A8B5A2` (secondary).
- **Per-property accents** applied on property pages and cards only: Summit (forest/sage), Palm Diamond (teal/coral), River's Ace (river blue/turquoise). Gold and ivory always stay.
- **Type:** Bodoni Moda for headings and property names; Great Vibes for short script accents only (a word or a tagline, never body); Montserrat for body, navigation and buttons.
- **From key.co:** generous white space, large photography, thin outlined buttons, thin gold rule under section headings, property card = big photo + name + city + "4 bedrooms · 3 baths · 10 guests", alternating image/text story blocks, sticky search bar.
- **Motion:** slow hero zoom, gentle fade-up on scroll. Turned off for visitors who choose reduced motion.
- Accessibility target: WCAG 2.2 AA (contrast, keyboard use, labelled form fields).

### 6.3 How a booking works

```
Guest picks dates + guests on property page
        │
        ▼
Site asks our server function for a quote ──► Guesty Booking Engine API (quote)
        │  shows nightly rate, cleaning fee, taxes, total
        ▼
Guest fills Request to Book form (first/last name, email, phone, message)
        │  + invisible bot check (Cloudflare Turnstile)
        ▼
Server function creates a request-to-book (inquiry) from the quote in Guesty
        │
        ├──► Guesty: pending request + Guesty's own notification to her
        └──► Website also emails premier1realty@yahoo.com a summary (Web3Forms)
        ▼
Guest sees: "Request received — you'll hear from us shortly. You have not been charged."
        ▼
She approves in Guesty ──► Guesty automation sends welcome message + payment request
```

Rules:
- The site never says "confirmed" and never collects card details.
- If Guesty rejects the quote (minimum stay, unavailable dates, too many guests), the site shows Guesty's reason in plain words.
- If the Guesty API is unreachable, the form still sends the request by email so no lead is lost, and tells the guest she'll confirm availability personally.

### 6.4 Co-host lead form

Fields: full name, email, phone, property address (all required), plus optional "anything we should know?" note. Sent through Web3Forms to the temporary inbox; switching to info@premieronerentals.com is one setting. Spam protection via honeypot field + Turnstile.

### 6.5 Technical shape

- **Site:** Astro, built to static pages for speed and search engines.
- **Hosting:** Cloudflare Pages (free). Domain stays registered at GoDaddy; DNS pointed to Cloudflare.
- **Server functions** (Cloudflare Pages Functions, free tier): `GET /api/availability`, `POST /api/quote`, `POST /api/request`. They hold the Guesty Client ID/Secret as encrypted environment variables. The Guesty access token is cached in Cloudflare KV (free) because Guesty limits how often a new token can be requested.
- **Listing content:** pulled from Guesty at build time; the site rebuilds once a day on a free schedule so edits in Guesty appear within 24 hours. A "rebuild now" link is documented for urgent changes.
- **Brand mapping:** a small config file links each Guesty listing ID to its slug, logo, accent colors and collection (Mountain/Desert/River). A new property = new Guesty listing + one config entry.
- **Forms/email:** Web3Forms (free up to 250/month).
- **Analytics:** Cloudflare Web Analytics (free, no cookie banner needed).
- **SEO:** page titles/descriptions, Open Graph images, sitemap, structured data for vacation rentals.

### 6.6 Monthly cost

| Item | Cost |
|---|---|
| Hosting, functions, KV, Turnstile, analytics (Cloudflare) | $0 |
| Forms (Web3Forms) | $0 |
| Fonts (Google) | $0 |
| Domain (already owned, GoDaddy) | existing renewal only |
| Guesty Booking Engine API | expected $0 on her plan — **confirm in Guesty** |

## 6.7 Guest messaging & automations (direct bookings)

Airbnb carries its own messaging; direct bookings don't, so Guesty automations must cover them explicitly. Worked out together by Jenine + Claude in Netty's Guesty account.

**Email (Guesty, $0, part of launch)** — Guesty automated messages scoped to the website/direct channel:

| Trigger | Message |
|---|---|
| New request received | "We got your request" (holding message, not a confirmation) |
| Request approved / reservation confirmed | Welcome message + payment request (Guesty invoice / payment link) |
| Payment due reminder | If balance unpaid by X days |
| 3–7 days before check-in | Arrival guide, house rules |
| Check-in day | Door code / Wi-Fi |
| Day after check-out | Thank-you + review / come-back-direct offer |
| Request declined | Polite decline + other homes/dates |

**Text messages (Quo) — decided: guests get every automated message by email AND text.**

Chosen route — *Quo bridge*: Guesty sends a webhook when a reservation is created or changes status (Guesty Open API, on her PMS plan) → our free Cloudflare function matches it to the message schedule above → Quo API sends a short text version from her Quo business number. Replies land in Quo, where the VA works. Time-based messages (pre-arrival, check-in day, post-stay) are sent by a free daily Cloudflare scheduled job that checks upcoming reservations. Message text lives in one editable file so wording changes need no code. $0 extra beyond Quo itself.

Fallback — if the bridge can't be built or approved in time: Guesty's native SMS for the same automations (if her plan has it), or the VA sends texts manually from Quo using saved templates.

Texts only go to guests who gave a mobile number and agreed to texts on the request form (required checkbox wording for carrier compliance).

Either way, US business texting requires **A2P 10DLC registration** for the number (one-time fee plus a small monthly carrier fee; approval can take days to weeks), so it should start as soon as the Quo number exists.

## 6.8 What's in her Guesty today (checked 2026-12-05, read-only)

- **Booking Engine API:** available in the Distribution Hub, not yet set up. Guesty Websites + Guesty Booking Engine are already integrated (her current Guesty site, 3 listings).
- **Channels:** Airbnb (3 listings), Vrbo (2), Booking.com (2), Expedia (0).
- **Payments:** one Stripe processor, active, card payments, assigned to **2 of 3 properties** — the third needs it before direct bookings can be paid.
- **Automated messages:** two sets, both "at booking confirmation", all channels, sent "via Booking Channel":
  - The River's Ace — 7 messages (confirmation, 2 days before, door lock 5 h before, check-in, 2 h after check-in, 1 day before checkout, review).
  - The Palm Diamond — 8 messages (same plus Pool Heating offer and Pool Heating reminder).
  - **The Summit Social Lodge has no automations.**
  - None cover the request stage (request received / declined) or payment reminders, which direct bookings need.

## 7. Setup the client must do in Guesty

1. Confirm **Booking Engine API** is in Integrations → Marketplace, create an instance set to **request to book**, and include all three listings.
2. Give us the **Client ID and Client Secret** in a private settings file (never in chat or email).
3. Make one test reservation in Guesty's UI (Guesty requires this to activate the booking engine).
4. Connect a payment processor (GuestyPay or Stripe) so payment requests can be sent.
5. Set notification email to premier1realty@yahoo.com and set up the direct-booking automations in §6.7. (Jenine + Claude do this in her account; we supply all message text for her approval.)
6. GoDaddy DNS changes to point the domain at the site — done by Jenine with Netty's access; credentials are never shared with Claude.

## 8. Content still needed from the client (placeholders until then)

- Short bio / About text and a photo.
- Co-hosting: what's included, how it works.
- House rules, cancellation policy, check-in/out times (may come from Guesty).
- Contact phone number to show publicly.
- Final domain choice.

## 9. Fallback if the Booking Engine API is not on her plan

Keep the same site and design. Replace live quotes with "from $X/night", show blocked dates from Guesty's calendar export feed, and send booking requests by email only; she creates the reservation in Guesty manually. Everything else is unchanged.

## 10. Left to the builder

- Exact copywriting within the brand voice (marked for her review).
- Component structure, image sizes, animation timing.
- Exact Booking Engine API endpoint names and payloads — verify against the current Guesty docs during the build.
- Map image provider (static, free).

## 11. Calls made by Claude (please check)

- Astro + Cloudflare Pages/Functions as the stack.
- Daily rebuild for listing content rather than fetching it live on every visit.
- Website sends its own email copy of each booking request in addition to Guesty's notification.
- Cloudflare Turnstile bot check on both forms.
- No exact property address shown before booking.
- Search results page and "Collections" shown even with three homes, so it scales as she adds properties.
- Quo texts built as our own bridge (Guesty webhooks → Cloudflare → Quo API) so replies land in Quo for the VA, rather than Guesty's own SMS.
- Text-message consent checkbox on the booking form.
- Build order: website + booking + email automations first (launch), Quo text bridge second (as soon as the Quo number and A2P registration are approved).
