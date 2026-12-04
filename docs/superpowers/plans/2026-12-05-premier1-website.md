# Premier 1 Rentals Website (Phase 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A branded direct-booking + co-hosting website for Premier 1 Rentals that shows live Guesty prices/availability, creates request-to-book inquiries in Guesty, and emails form submissions — at $0/month.

**Architecture:** Astro builds static pages (listing content pulled from Guesty at build time, with a committed fallback). Three Cloudflare Pages Functions under `/api/*` hold the Guesty Booking Engine API credentials and proxy availability, quotes and inquiries; the access token is cached in Cloudflare KV. Forms email through Web3Forms from the browser; Cloudflare Turnstile guards both forms. A tiny scheduled Worker triggers a daily rebuild.

**Tech Stack:** Astro 5, TypeScript, Cloudflare Pages + Pages Functions + KV + Turnstile + Web Analytics, Wrangler 4, Vitest 3, flatpickr 4.6.13, Web3Forms, Google Fonts (Bodoni Moda, Montserrat, Great Vibes).

**Spec:** `docs/2026-12-05-premier1-website-design.md`

**Out of scope for this plan:** the Quo text-message bridge (spec §6.7) — separate plan once the Quo number and A2P registration exist. Guesty account configuration (spec §7) is done by Jenine + Claude in the browser with approval at each step; Task 14 only produces the message texts for Netty's approval.

## Global Constraints

- Running cost $0/month: only free tiers (Cloudflare, Web3Forms, Google Fonts). No paid dependency.
- Request-to-book only. The site never says "confirmed", never collects card details. After a request: "Request received — you'll hear from us shortly. You have not been charged."
- Guesty Client ID/Secret, Turnstile secret exist only as Cloudflare env vars / local `.dev.vars` (git-ignored). Never in client code, never committed.
- Palette (exact): Luxury Black `#000000`, Warm Ivory `#F7F1E3`, Champagne Gold `#D4B477`, Soft Charcoal `#252525`, Warm Sand `#E8E0D4`, Deep Forest `#183C32`, Muted Sage `#A8B5A2`.
- Fonts: Bodoni Moda (headings, property names), Montserrat (body, nav, buttons), Great Vibes (short script accents only).
- Footer on every page: "A Premier 1 Realty Company" + Realty logo, email, phone, Instagram, TikTok, Mailchimp sign-up.
- Booking request notification email: premier1realty@yahoo.com. Co-host form: premier1realty@yahoo.com until info@ is live. Both are values in `src/config/site.ts`.
- Domain is one config value (`site.domain`), default `premier1rentals.com`.
- Co-hosting pricing copy: "Contact for a quote."
- No exact property address anywhere on the site.
- Dates are handled as listing-local `YYYY-MM-DD` strings end to end; never construct `Date` objects from them for comparison or display offsets.
- WCAG 2.2 AA; motion respects `prefers-reduced-motion`. Works at 375px width.
- All Guesty endpoint paths/payloads live only in `src/lib/guesty/client.ts` (verify against https://booking-api-docs.guesty.com during Task 4; adjust there only).

## Review Focus

1. **Off-by-one dates** — a guest in any timezone picking Dec 20–23 must send exactly `2026-12-20`/`2026-12-23` to Guesty and see 3 nights. (Test in Task 5.)
2. **Guesty token rate limit** — cold KV + several simultaneous visitors must not burn multiple token requests; an expired/401 token is refreshed once, not looped. (Tests in Task 3.)
3. **Guesty unreachable or 5xx** — the request is not lost: the browser falls back to emailing the full request and still tells the guest they were not charged. (Tests in Tasks 6 and 10.)
4. **Guesty rejects the stay** (minimum nights, dates taken between quote and submit, too many guests) — the guest sees a plain-English reason, not a generic error. (Tests in Tasks 5 and 6.)
5. **Double-submit / bots** — a double-click creates one inquiry; requests without a valid Turnstile token are refused before Guesty is called. (Tests in Tasks 6 and 10.)

---

## File Structure

```
site/
  package.json  astro.config.mjs  tsconfig.json  wrangler.toml  vitest.config.ts
  .dev.vars.example            # GUESTY_CLIENT_ID, GUESTY_CLIENT_SECRET, TURNSTILE_SECRET
  public/brand/                # optimized logos + hero images (from project root)
  src/config/site.ts           # domain, emails, phone, socials, public keys
  src/config/properties.ts     # brand mapping per home
  src/styles/tokens.css  global.css
  src/lib/guesty/types.ts  token.ts  client.ts
  src/lib/booking/dates.ts  validate.ts  price.ts  messages.ts
  src/lib/listings/load.ts
  src/data/listings.fallback.json
  src/scripts/booking-panel.ts  forms.ts  search.ts
  src/components/  Header Footer Hero SearchBar PropertyCard Collections StoryBlock
                   Gallery BookingPanel CohostForm NewsletterForm Seo
  src/layouts/Base.astro  Property.astro
  src/pages/ index.astro  stays/index.astro  stays/[slug].astro  co-hosting.astro
             about.astro  policies.astro  404.astro
  functions/_lib/env.ts  http.ts  turnstile.ts
  functions/api/availability.ts  quote.ts  request.ts
  workers/daily-rebuild/  index.ts  wrangler.toml
  tests/ (mirrors src/ and functions/)
docs/guest-messages.md
docs/launch-checklist.md
```

---

### Task 1: Project scaffold, brand tokens, git

**Files:**
- Create: `site/package.json`, `site/astro.config.mjs` (`output: 'static'`, `site: 'https://premier1rentals.com'`), `site/tsconfig.json` (Astro strict), `site/vitest.config.ts`, `site/wrangler.toml` (Pages project `premier1rentals`, KV binding `GUESTY_KV`), `site/.dev.vars.example`, `.gitignore` (root: `node_modules`, `dist`, `.dev.vars`, `.wrangler`, `.DS_Store`)
- Create: `site/src/styles/tokens.css`, `site/src/styles/global.css`
- Create: `site/public/brand/*` — copy from project root: header logo, monogram, Realty logo, three property logos, `4.jpeg` → `palm-diamond-hero.jpg`, `5.jpeg` → `rivers-ace-hero.jpg`, `6.jpeg` → `summit-hero.jpg`; resize to max 2400px wide, JPEG quality 80 (`sips -Z 2400`).
- Test: `site/tests/smoke.test.ts`

**Interfaces:**
- Produces: CSS custom properties `--black --ivory --gold --charcoal --sand --forest --sage`, `--accent-1 --accent-2` (default forest/sage), `--font-display` (Bodoni Moda), `--font-body` (Montserrat), `--font-script` (Great Vibes); npm scripts `dev`, `build`, `test`, `preview` (`wrangler pages dev dist`).

- [ ] **Step 1:** `git init` at project root; add `.gitignore`.
- [ ] **Step 2:** In `site/`, `npm create astro@latest . -- --template minimal --typescript strict --no-install --no-git`, then `npm i -D vitest@^3 wrangler@^4 @cloudflare/workers-types` and `npm i flatpickr@4.6.13`.
- [ ] **Step 3: Write the failing test** `tests/smoke.test.ts`: reads `src/styles/tokens.css` and asserts it contains `--gold: #D4B477`, `--ivory: #F7F1E3`, `--charcoal: #252525`.
- [ ] **Step 4:** `npx vitest run tests/smoke.test.ts` → FAIL (file missing).
- [ ] **Step 5:** Write `tokens.css` (all Global Constraints colors + font vars) and `global.css` (Google Fonts `@import` for Bodoni Moda 400/500/700, Montserrat 400/500/600, Great Vibes 400 with `display=swap`; body ivory background, charcoal text; thin outlined button style `.btn-outline`; gold solid `.btn-gold`; `.rule` thin gold divider; `@media (prefers-reduced-motion: reduce)` disables animations).
- [ ] **Step 6:** `npx vitest run` → PASS; `npm run build` → succeeds.
- [ ] **Step 7: Commit** `git add -A && git commit -m "chore: scaffold Astro site with brand tokens"`

---

### Task 2: Site and property config

**Files:**
- Create: `site/src/config/site.ts`, `site/src/config/properties.ts`
- Test: `site/tests/config.test.ts`

**Interfaces:**
- Produces:
  - `export const site: { domain: string; name: 'Premier 1 Rentals'; bookingNotifyEmail: string; cohostNotifyEmail: string; publicEmail: string; phone: string | null; instagram: string | null; tiktok: string | null; web3formsKey: string; turnstileSiteKey: string; mailchimpFormAction: string | null; cfAnalyticsToken: string | null }`
  - `export type Collection = 'Mountain' | 'Desert' | 'River'`
  - `export interface PropertyBrand { slug: string; guestyListingId: string; name: string; city: string; region: string; collection: Collection; logo: string; hero: string; accent1: string; accent2: string }`
  - `export const properties: PropertyBrand[]`; `export function bySlug(slug: string): PropertyBrand | undefined`; `export function byListingId(id: string): PropertyBrand | undefined`

Values: slugs `summit-social-lodge`, `palm-diamond`, `rivers-ace`; names "The Summit Social Lodge", "The Palm Diamond", "The River's Ace"; cities Big Bear Lake CA / Palm Springs CA / Laughlin NV; collections Mountain / Desert / River; accents Summit `#183C32`/`#6B7F5E`, Palm Diamond `#22807F`/`#DCA396`, River's Ace `#173A5E`/`#348EA6`. `guestyListingId` = `'TODO_FROM_GUESTY'` until Task 15. Unknown socials/phone = `null` (components hide them).

- [ ] **Step 1: Write the failing tests:** `properties` has length 3; slugs unique; every accent matches `/^#[0-9A-F]{6}$/i`; `bySlug('palm-diamond')?.collection === 'Desert'`; `bySlug('nope') === undefined`; `site.bookingNotifyEmail === 'premier1realty@yahoo.com'`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement both files.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `feat: add site and property brand config`

---

### Task 3: Guesty access-token cache

**Files:**
- Create: `site/src/lib/guesty/types.ts`, `site/src/lib/guesty/token.ts`
- Test: `site/tests/guesty/token.test.ts`

**Interfaces:**
- Produces:
  - `export interface GuestyEnv { GUESTY_CLIENT_ID: string; GUESTY_CLIENT_SECRET: string; GUESTY_KV: KVNamespace }`
  - `export async function getToken(env: GuestyEnv, opts?: { forceRefresh?: boolean; fetchFn?: typeof fetch }): Promise<string>`
  - `export class GuestyError extends Error { status: number; code: 'AUTH' | 'RATE_LIMIT' | 'UNAVAILABLE' | 'MIN_NIGHTS' | 'TOO_MANY_GUESTS' | 'DATES_TAKEN' | 'BAD_REQUEST' | 'UNKNOWN'; guestMessage: string }` (in `types.ts`)

Behavior: POST `https://booking.guesty.com/oauth2/token`, form body `grant_type=client_credentials&scope=booking_engine:api&client_id=…&client_secret=…`. Cache `{ token, expiresAt }` in KV key `guesty:token` with `expirationTtl = expires_in - 300`. Return cached token if `expiresAt - now > 300s`. Within one isolate, share an in-flight promise so concurrent callers make one request.

- [ ] **Step 1: Write the failing tests** (in-memory KV fake + `vi.fn()` fetch):
  - `returns cached token without fetching` — KV pre-seeded, fetch called 0 times.
  - `fetches and stores token when cache empty` — fetch called once with the URL and `scope=booking_engine%3Aapi`; KV `put` called with key `guesty:token`.
  - `concurrent callers share one token request` — `Promise.all` of 5 `getToken` calls → fetch called once.
  - `forceRefresh ignores cache` — fetch called once even with seeded KV.
  - `token endpoint 429 throws GuestyError code RATE_LIMIT`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `feat: cache Guesty booking engine token in KV`

---

### Task 4: Guesty Booking Engine client

**Files:**
- Create: `site/src/lib/guesty/client.ts`; extend `types.ts`
- Test: `site/tests/guesty/client.test.ts`

**Interfaces:**
- Consumes: `getToken`, `GuestyEnv`, `GuestyError` (Task 3)
- Produces (types in `types.ts`):
  - `interface Listing { id: string; title: string; description: string; bedrooms: number; bathrooms: number; accommodates: number; amenities: string[]; photos: { url: string; caption?: string }[]; houseRules?: string; cancellationPolicy?: string; checkInTime?: string; checkOutTime?: string; timezone: string }`
  - `interface CalendarDay { date: string; available: boolean; minNights: number; price: number }`
  - `interface Quote { id: string; ratePlanId: string; checkIn: string; checkOut: string; nights: number; guests: number; currency: string; lines: { label: string; amount: number }[]; total: number }`
  - `interface GuestDetails { firstName: string; lastName: string; email: string; phone: string; message?: string; smsConsent: boolean }`
  - `interface InquiryResult { reservationId: string; confirmationCode?: string }`
- Produces (functions in `client.ts`, each takes `env: GuestyEnv` first and optional `fetchFn`):
  - `listListings(env): Promise<Listing[]>`
  - `getCalendar(env, listingId: string, from: string, to: string): Promise<CalendarDay[]>`
  - `createQuote(env, input: { listingId: string; checkIn: string; checkOut: string; guests: number }): Promise<Quote>`
  - `createInquiry(env, quote: Quote, guest: GuestDetails): Promise<InquiryResult>`

Base URL `https://booking.guesty.com/api`. Endpoints to verify against current docs before implementing: `GET /listings`, `GET /listings/{id}/calendar?from=&to=`, `POST /reservations/quotes` (`listingId, checkInDateLocalized, checkOutDateLocalized, guestsCount`), `POST /reservations/quotes/{quoteId}/inquiry` (`ratePlanId, guest{firstName,lastName,email,phone}`; put `message` and `SMS consent: yes/no` in the inquiry notes field the API offers). Every call sends `Authorization: Bearer <token>`. On 401: call `getToken(env, { forceRefresh: true })` and retry once. Map Guesty error responses to `GuestyError` codes; `guestMessage` comes from `src/lib/booking/messages.ts` (Task 5). Normalize raw responses into the types above in private `toListing/toCalendarDay/toQuote` helpers.

- [ ] **Step 1: Write the failing tests** (fetch mocked with recorded-shape JSON fixtures in `tests/fixtures/guesty/`):
  - `createQuote sends localized dates and guest count` — body has `checkInDateLocalized: '2026-12-20'`, `checkOutDateLocalized: '2026-12-23'`, `guestsCount: 4`.
  - `createQuote normalizes total and nights` — fixture → `nights === 3`, `total` equals fixture total, `lines` non-empty.
  - `401 refreshes token once then succeeds` — fetch sequence 401, 200 → result returned; token refreshed exactly once.
  - `second 401 throws AUTH` — no infinite retry.
  - `min-nights error maps to MIN_NIGHTS`, `unavailable dates maps to DATES_TAKEN`, `5xx maps to UNAVAILABLE`.
  - `createInquiry includes smsConsent text in notes`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Read https://booking-api-docs.guesty.com (quote flow + inquiry) and record exact request/response shapes as fixtures; implement.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `feat: Guesty booking engine client`

---

### Task 5: Booking rules — dates, validation, price, guest messages

**Files:**
- Create: `site/src/lib/booking/dates.ts`, `validate.ts`, `price.ts`, `messages.ts`
- Test: `site/tests/booking/*.test.ts`

**Interfaces:**
- Produces:
  - `dates.ts`: `isIsoDate(s: string): boolean`; `nightsBetween(checkIn: string, checkOut: string): number` (pure string/UTC-noon math); `todayIn(timezone: string, now?: Date): string`; `blockedDates(days: CalendarDay[]): string[]`
  - `validate.ts`: `type RequestInput = { listingId: string; checkIn: string; checkOut: string; guests: number; firstName: string; lastName: string; email: string; phone: string; message?: string; smsConsent: boolean; turnstileToken: string }`; `validateRequest(body: unknown, ctx: { maxGuests: number; today: string }): { ok: true; value: RequestInput } | { ok: false; errors: Record<string, string> }`
  - `price.ts`: `formatMoney(amount: number, currency: string): string` (en-US, no cents when whole); `summarize(quote: Quote): { perNightLabel: string; lines: { label: string; amount: string }[]; total: string }`
  - `messages.ts`: `guestMessageFor(code: GuestyError['code'], detail?: { minNights?: number; maxGuests?: number }): string`; exported constants `REQUEST_RECEIVED = "Request received — you'll hear from us shortly. You have not been charged."` and `FALLBACK_RECEIVED = "Request received — we'll confirm availability personally and get back to you shortly. You have not been charged."`

- [ ] **Step 1: Write the failing tests:**
  - `nightsBetween('2026-12-20','2026-12-23') === 3`; across DST `nightsBetween('2027-03-13','2027-03-15') === 2`; across year `('2026-12-30','2027-01-02') === 3`.
  - `validateRequest` rejects: checkOut ≤ checkIn; checkIn before `today`; guests 0; guests > maxGuests; bad email `a@b`; phone with < 10 digits; missing firstName; missing turnstileToken. Accepts a valid body and trims strings.
  - `guestMessageFor('MIN_NIGHTS', { minNights: 3 })` contains `"3-night minimum"`; `'DATES_TAKEN'` contains `"just booked"`; `'TOO_MANY_GUESTS', { maxGuests: 10 }` contains `"up to 10 guests"`; `'UNAVAILABLE'` returns a message that does not mention errors/codes.
  - `summarize` → `total === '$1,245'` for fixture total 1245 USD.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `feat: booking date, validation, price and message rules`

---

### Task 6: API functions — availability, quote, request

**Files:**
- Create: `site/functions/_lib/env.ts` (`type Env = GuestyEnv & { TURNSTILE_SECRET: string; GUESTY_MOCK?: string }`; `guestyFetch(env): typeof fetch` returns a fixture-backed fetch from `tests/fixtures/guesty/` when `GUESTY_MOCK === '1'`, else global `fetch` — used for local UI work before real keys exist; production never sets it), `functions/_lib/http.ts` (`json(data, status?)`, `badRequest(errors)`, `withCors` same-origin only), `functions/_lib/turnstile.ts` (`verifyTurnstile(token: string, secret: string, ip?: string, fetchFn?): Promise<boolean>` → POST `https://challenges.cloudflare.com/turnstile/v0/siteverify`)
- Create: `site/functions/api/availability.ts`, `quote.ts`, `request.ts` (each exports `onRequestGet`/`onRequestPost: PagesFunction<Env>`)
- Test: `site/tests/functions/*.test.ts`

**Interfaces:**
- Consumes: Task 3–5 exports, `byListingId` (Task 2)
- Produces (HTTP):
  - `GET /api/availability?listingId=&from=&to=` → `200 { blocked: string[]; minNights: Record<string, number>; nightly: Record<string, number> }`; responses cached at the edge 5 minutes (`Cache-Control: public, max-age=300`).
  - `POST /api/quote` `{ listingId, checkIn, checkOut, guests }` → `200 { quote: Quote; summary: ReturnType<typeof summarize> }` | `422 { code, message }`
  - `POST /api/request` `RequestInput` → `200 { status: 'received', reservationId }` | `400 { errors }` | `403 { code: 'BOT' }` | `422 { code, message }` | `503 { code: 'UNAVAILABLE', fallback: true }`
- Rules: unknown `listingId` (not in `properties`) → 400. `request` order: validate → Turnstile → fresh `createQuote` → `createInquiry`. Never cache POST responses.

- [ ] **Step 1: Write the failing tests** (mock fetch for Guesty + Turnstile, in-memory KV):
  - `availability returns blocked dates and cache header`.
  - `availability rejects unknown listingId with 400`.
  - `quote returns 422 with MIN_NIGHTS message`.
  - `request without valid Turnstile returns 403 and never calls Guesty` (assert no request to `booking.guesty.com`).
  - `request with invalid body returns 400 with field errors`.
  - `request success creates fresh quote then inquiry, returns received`.
  - `request when Guesty 5xx returns 503 fallback:true`.
  - `request when dates taken returns 422 DATES_TAKEN`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run → PASS. Then `npm run build && npx wrangler pages dev dist` and `curl -s localhost:8788/api/availability?listingId=bad` → 400.
- [ ] **Step 5: Commit** `feat: availability, quote and request API functions`

---

### Task 7: Build-time listing loader with fallback

**Files:**
- Create: `site/src/lib/listings/load.ts`, `site/src/data/listings.fallback.json` (three listings with placeholder copy marked `[PLACEHOLDER]`, photos pointing to `/brand/*-hero.jpg`)
- Test: `site/tests/listings/load.test.ts`

**Interfaces:**
- Consumes: `listListings` (Task 4), `properties` (Task 2)
- Produces: `export interface Home extends Listing { brand: PropertyBrand }`; `export async function loadHomes(opts?: { env?: Partial<GuestyEnv>; fetchFn?: typeof fetch }): Promise<Home[]>` — returns one `Home` per entry in `properties`, in config order. Uses Guesty when `GUESTY_CLIENT_ID` is set in `process.env`, else fallback JSON. If Guesty fails during a build, log a warning and use fallback (build never fails because of Guesty). Build-time token cache uses an in-memory KV shim.

- [ ] **Step 1: Write the failing tests:** without env → 3 homes from fallback with matching `brand.slug`; with env + mocked Guesty → data from Guesty matched by `guestyListingId`; Guesty throws → fallback used and `console.warn` called; listing missing from Guesty → fallback entry for that home only.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `feat: load listing content from Guesty at build with fallback`

---

### Task 8: Base layout, header, footer, newsletter

**Files:**
- Create: `site/src/layouts/Base.astro` (props `title`, `description`, `image?`, `accent?: {a1,a2}` sets `--accent-1/2` on `<body>`), `site/src/components/Header.astro`, `Footer.astro`, `NewsletterForm.astro`, `Seo.astro`

**Interfaces:**
- Consumes: `site` (Task 2), tokens (Task 1)
- Produces: `<Base>` used by every page; `<Seo>` emits title, description, canonical (`https://${site.domain}${path}`), Open Graph, and accepts `jsonLd?: object`.

Header: black bar, header logo left, nav (Stays, Co-Hosting, About), gold outline "Book Your Stay" → `/stays`; mobile: menu button toggling a full-height panel (keyboard accessible, `aria-expanded`). Footer: monogram, "A Premier 1 Realty Company" + Realty logo, `site.publicEmail`, phone (if set), Instagram/TikTok icons (if set), newsletter (renders only when `mailchimpFormAction` set), links to Policies; © year.

- [ ] **Step 1:** Implement components and a temporary `src/pages/index.astro` using `<Base>`.
- [ ] **Step 2:** `npm run dev`; open in the built-in browser at 1280px and 375px; confirm header/footer render, menu opens/closes with keyboard, null socials hidden.
- [ ] **Step 3:** `npm run build` → no errors.
- [ ] **Step 4: Commit** `feat: base layout, header and footer`

---

### Task 9: Home page

**Files:**
- Create: `site/src/components/Hero.astro`, `SearchBar.astro`, `PropertyCard.astro`, `Collections.astro`, `StoryBlock.astro`, `site/src/scripts/search.ts`
- Modify: `site/src/pages/index.astro`
- Test: `site/tests/scripts/search.test.ts`

**Interfaces:**
- Consumes: `loadHomes` (Task 7), `<Base>` (Task 8)
- Produces: `buildSearchUrl(input: { destination: Collection | 'any'; checkIn?: string; checkOut?: string; guests?: number }): string` in `search.ts` → `/stays?dest=Mountain&in=2026-12-20&out=2026-12-23&guests=4` (omits empty params). `<PropertyCard home={Home} quote?={summary}>` reused on `/stays`.

Sections in order: Hero (full-bleed `summit-hero.jpg` cycling slowly to the other two heroes; Bodoni headline + Great Vibes accent word; slow zoom), sticky SearchBar (Destination: Big Bear / Palm Springs / Laughlin mapped to collections; date range; guests) that pins under the header after scrolling past the hero, "Our Homes" (3 cards: photo, name, city, "N bedrooms · N baths · N guests"), Collections (Mountain/Desert/River tiles → `/stays?dest=`), StoryBlocks alternating image/text with gold rule: "Why Book Direct" (best rate, direct contact with host, no platform fees), "Hosted by Premier 1", "About Netty" (placeholder), co-hosting teaser "Own a property? Let us host it." → `/co-hosting`.

- [ ] **Step 1: Write the failing test** for `buildSearchUrl` (full input; destination `any` omits `dest`; no dates omits `in/out`).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement `search.ts` → PASS.
- [ ] **Step 4:** Build components and page. Verify in built-in browser at 1280px and 375px: no horizontal scroll, search bar sticks, reduced-motion disables zoom (emulate via devtools JS `matchMedia` check or OS setting), images lazy-load below the fold.
- [ ] **Step 5: Commit** `feat: home page`

---

### Task 10: Property page + booking panel

**Files:**
- Create: `site/src/layouts/Property.astro`, `site/src/components/Gallery.astro`, `BookingPanel.astro`, `site/src/scripts/booking-panel.ts`, `site/src/scripts/forms.ts`
- Create: `site/src/pages/stays/[slug].astro` (`getStaticPaths` from `loadHomes`)
- Test: `site/tests/scripts/booking-panel.test.ts`, `site/tests/scripts/forms.test.ts`

**Interfaces:**
- Consumes: `/api/availability`, `/api/quote`, `/api/request` (Task 6); `summarize`, messages (Task 5)
- Produces:
  - `forms.ts`: `sendWeb3Forms(payload: Record<string, string>, opts: { accessKey: string; subject: string; fetchFn?: typeof fetch }): Promise<boolean>`
  - `booking-panel.ts`: `createBookingController(deps: { fetchFn: typeof fetch; sendEmail: typeof sendWeb3Forms; listingId: string; propertyName: string; maxGuests: number }): { loadAvailability(from: string, to: string): Promise<string[]>; requestQuote(checkIn: string, checkOut: string, guests: number): Promise<{ quote: Quote; summary: ReturnType<typeof summarize> } | { error: string }>; submit(input: Omit<RequestInput,'listingId'>): Promise<{ status: 'received' | 'fallback' | 'error'; message: string; fieldErrors?: Record<string,string> }> }` plus DOM wiring in `initBookingPanel(root: HTMLElement)`.

Page (themed via `accent`): property logo over hero, Gallery (grid + accessible lightbox, Esc closes, arrow keys navigate), stats row, description, amenities (two-column list), house rules, cancellation policy, check-in/out times, location (city + region text and a static area image; no address). BookingPanel (sticky on desktop, bottom bar → sheet on mobile): flatpickr range with blocked dates disabled and `minDate` today, guests stepper (1..accommodates), live price breakdown, then form (first/last name, email, mobile phone, message, checkbox "Text me updates about my stay. Msg & data rates may apply. Reply STOP to opt out." unchecked by default), Turnstile widget, gold "Request to Book" button, line "You won't be charged until your request is approved."

Submit behavior: disable button while in flight (ignore repeat clicks); on `received` → show `REQUEST_RECEIVED` and email a summary via Web3Forms to `site.bookingNotifyEmail` (subject `New booking request — {property} — {checkIn} to {checkOut}`); on 503 `fallback` → email the full request via Web3Forms and show `FALLBACK_RECEIVED`; on 400/422 → show field errors / Guesty reason, keep form filled.

- [ ] **Step 1: Write the failing tests** (`booking-panel.test.ts`, fetch + sendEmail mocked):
  - `submit twice concurrently sends one request`.
  - `received sends notification email and returns REQUEST_RECEIVED`.
  - `503 fallback emails full request and returns FALLBACK_RECEIVED`.
  - `503 fallback when email also fails returns error message with publicEmail`.
  - `422 DATES_TAKEN returns Guesty reason and no email`.
  - `requestQuote uses exact YYYY-MM-DD strings from the picker` (no Date conversion).
  - `forms.test.ts`: `sendWeb3Forms posts access_key, subject and fields; returns false on non-200`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement → PASS.
- [ ] **Step 4:** Build pages. With `.dev.vars` (Turnstile test keys `1x00000000000000000000AA` / `1x0000000000000000000000000000000AA`; `GUESTY_MOCK=1` until real keys exist) run `npm run build && npx wrangler pages dev dist`; in the built-in browser verify: blocked dates greyed out, choosing dates shows breakdown, double-click submits once, success message wording exact, mobile sheet works at 375px, lightbox keyboard works.
- [ ] **Step 5: Commit** `feat: property pages with live booking panel`

---

### Task 11: Search results page

**Files:**
- Create: `site/src/pages/stays/index.astro`, extend `site/src/scripts/search.ts`
- Test: extend `site/tests/scripts/search.test.ts`

**Interfaces:**
- Consumes: `buildSearchUrl`, `PropertyCard`, `/api/availability`, `/api/quote`
- Produces: `parseSearchParams(params: URLSearchParams): { dest: Collection | 'any'; checkIn?: string; checkOut?: string; guests?: number }` (drops invalid dates/guests); `filterHomes(homes: Pick<Home,'accommodates'|'brand'>[], q): Home[]` (by collection and accommodates ≥ guests).

Static page lists all homes; client script reads params, filters, and when dates present calls quote per home in parallel: available → shows total + "Request to Book" link to `/stays/{slug}?in=&out=&guests=` (property page pre-fills from params); unavailable → "Not available for these dates" muted card. Empty filter → "No homes match — try different dates or guests."

- [ ] **Step 1: Write failing tests** for `parseSearchParams` (invalid date dropped, guests "abc" dropped) and `filterHomes` (guests 12 excludes homes with accommodates 10; dest `Desert` returns Palm Diamond only).
- [ ] **Step 2:** FAIL → **Step 3:** implement → PASS.
- [ ] **Step 4:** Browser-verify home search → results → property page pre-filled.
- [ ] **Step 5: Commit** `feat: stays search results`

---

### Task 12: Co-hosting, About, Policies, 404

**Files:**
- Create: `site/src/pages/co-hosting.astro`, `about.astro`, `policies.astro`, `404.astro`, `site/src/components/CohostForm.astro`, `site/src/scripts/cohost-form.ts`
- Test: `site/tests/scripts/cohost-form.test.ts`

**Interfaces:**
- Consumes: `sendWeb3Forms` (Task 10), `site` (Task 2)
- Produces: `validateCohost(input: unknown): { ok: true; value: { name: string; email: string; phone: string; address: string; notes?: string } } | { ok: false; errors: Record<string,string> }`

Co-hosting page: hero, "What's included" (listing creation & photography coordination, pricing with PriceOptimizer, guest communication, cleaning & maintenance coordination, multi-channel distribution, reporting — all marked `[CONFIRM WITH NETTY]`), "How it works" 4 steps (Tell us about your property → Free consultation → Custom quote → We handle the rest), "Contact for a quote." heading above the form. Form fields: Full name, Email, Phone, Property address (required), Anything we should know? (optional); honeypot field `botcheck`; Turnstile widget; sends via Web3Forms to `site.cohostNotifyEmail`, subject `New co-hosting inquiry — {name}`; success copy "Thank you — we'll be in touch within one business day." About: placeholder bio `[PLACEHOLDER]`, contact. Policies: booking terms (request-to-book, payment via secure link after approval, cancellation per listing), privacy notice (what forms collect, Web3Forms/Cloudflare as processors, SMS consent wording). 404 with links home and to stays.

- [ ] **Step 1: Write failing tests** for `validateCohost` (each required field missing → error; bad email; phone < 10 digits; trims; honeypot filled → `ok:false` with `errors.bot`).
- [ ] **Step 2:** FAIL → **Step 3:** implement → PASS.
- [ ] **Step 4:** Browser-verify pages at 1280/375; submit co-host form with Web3Forms key and confirm the email arrives at the configured inbox.
- [ ] **Step 5: Commit** `feat: co-hosting, about, policies and 404 pages`

---

### Task 13: SEO, analytics, accessibility pass

**Files:**
- Modify: `site/astro.config.mjs` (add `@astrojs/sitemap`), `src/pages/stays/[slug].astro` (JSON-LD `VacationRental` / `LodgingBusiness` with name, city, region, image, numberOfRooms, occupancy — no street address), `src/layouts/Base.astro` (Cloudflare Web Analytics beacon, rendered only when `site.cfAnalyticsToken` is set)
- Create: `site/public/robots.txt`, `site/public/og-default.jpg`
- Test: `site/tests/build-output.test.ts`

- [ ] **Step 1: Write the failing test** `build-output.test.ts` (runs against `dist/` after `npm run build`): every HTML file has exactly one `<h1>`, a `<title>`, a meta description, `lang="en"`; no file contains `GUESTY_CLIENT_SECRET` or `client_secret`; every `<img>` has `alt`; `sitemap-index.xml` exists; no HTML contains a street-number pattern next to the home names (address leak check: `/\d{2,5}\s+\w+\s+(St|Ave|Rd|Dr|Ln|Way|Blvd)\b/`).
- [ ] **Step 2:** `npm run build && npx vitest run tests/build-output.test.ts` → FAIL.
- [ ] **Step 3:** Implement sitemap, JSON-LD, analytics, robots, fix any failures.
- [ ] **Step 4:** PASS. Then in the built-in browser, keyboard-only walk-through of home → property → request form; check gold-on-ivory text is never used for body text (contrast) — gold only on black/charcoal or as button fill with black text.
- [ ] **Step 5: Commit** `feat: SEO, analytics and accessibility checks`

---

### Task 14: Guest message texts for Netty's approval

**Files:**
- Create: `docs/guest-messages.md`

Write the email copy (with Guesty variables `{{guest_first}}`, `{{listing_nickname}}`, `{{checkin}}`, `{{checkout}}`, `{{guests_count}}`) for each trigger in spec §6.7: request received (holding, not confirmation), approved/welcome + payment request, payment reminder, 3–7 days before check-in, check-in day, day after checkout (thank-you + book-direct offer), request declined. Plus a short SMS version (≤ 300 chars, ends "Reply STOP to opt out" on the first text) of each for the Phase 2 Quo bridge. Note which existing River's Ace / Palm Diamond messages to reuse, and that The Summit Social Lodge needs its own set (door/Wi-Fi details `[FROM NETTY]`). Sign-off "Netty, Premier 1 Rentals".

- [ ] **Step 1:** Write the doc; every message signed and in brand voice (warm, polished, brief).
- [ ] **Step 2:** Check: no message promises confirmation before approval; payment message says the link comes from Guesty/secure payment page.
- [ ] **Step 3: Commit** `docs: guest message templates for approval`

---

### Task 15: Deploy, daily rebuild, launch checklist

**Files:**
- Create: `site/workers/daily-rebuild/index.ts` (`scheduled` handler POSTs to `env.DEPLOY_HOOK_URL`), `site/workers/daily-rebuild/wrangler.toml` (cron `0 11 * * *` = 3am Pacific), `docs/launch-checklist.md`
- Modify: `site/src/config/properties.ts` (real `guestyListingId`s), `site/src/config/site.ts` (real public keys)
- Test: `site/tests/workers/daily-rebuild.test.ts`

**Interfaces:**
- Produces: `export default { scheduled(event, env: { DEPLOY_HOOK_URL: string }, ctx): Promise<void> }`

- [ ] **Step 1: Write the failing test:** scheduled handler calls fetch once with `DEPLOY_HOOK_URL` and method POST; logs and does not throw on non-200.
- [ ] **Step 2:** FAIL → **Step 3:** implement → PASS.
- [ ] **Step 4:** Write `docs/launch-checklist.md` — steps Jenine performs (Claude may assist in the browser, each step with approval): create Cloudflare account + Pages project from this repo (build `npm run build`, root `site`, output `dist`); create KV namespace and bind as `GUESTY_KV`; add env vars `GUESTY_CLIENT_ID`, `GUESTY_CLIENT_SECRET`, `TURNSTILE_SECRET` (encrypted); create Turnstile widget for the domain; create Web3Forms key for the notification inbox; Cloudflare Web Analytics token; deploy hook → `wrangler secret put DEPLOY_HOOK_URL` for the worker and `wrangler deploy`; Guesty: create Booking Engine API instance (request-to-book, 3 listings), one UI test reservation, Stripe on the third home; add GoDaddy DNS records Cloudflare provides (or move nameservers); end-to-end test: real request for far-future dates on each home → appears in Guesty as inquiry + email arrives → decline it in Guesty.
- [ ] **Step 5:** After keys exist: fill real listing IDs/keys, `npm run build` with Guesty env locally → listing content comes from Guesty (fallback warning absent); `npm test` all PASS.
- [ ] **Step 6: Commit** `chore: deploy config, daily rebuild worker and launch checklist`
