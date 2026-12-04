# Launch checklist: premier1rentals.com

Everything here is free. Do the steps in order. Claude can help in the browser, with your OK at each step. **Never paste passwords, API secrets or keys into chat.** Put them straight into the Cloudflare dashboard, or into `site/.dev.vars` on your own computer.

## 1. Guesty (Netty's account)

- [ ] **Booking Engine API:** Growth → Distribution → Booking Engine API → **Create a new API key**.
  - Booking type: **Request to book (inquiry)**.
  - Include all three listings.
  - Copy the **Client ID** and **Client Secret** straight into Cloudflare (step 3).
- [ ] **Test reservation:** make one test reservation in Guesty's own screens. Guesty requires this to activate the booking engine. Cancel it afterwards.
- [ ] **Payments:** Financials → Payment processing. Assign the Stripe account to the **third** home; today it covers only 2 of 3.
- [ ] **Listing IDs:** copy each listing's ID from its Guesty URL into `site/src/config/properties.ts` (`guestyListingId`), and set `maxGuests` to each home's real guest limit.
- [ ] **Notifications:** make sure new-inquiry notifications go to premier1realty@yahoo.com.
- [ ] **Automated messages:** set up the direct-booking messages from `docs/guest-messages.md` once Netty has approved the wording.

## 2. Free accounts

- [ ] **GitHub** (free, private repository): push this project. Cloudflare builds the site from it.
- [ ] **Cloudflare** (free plan).
- [ ] **Web3Forms** (free): create an access key for **premier1realty@yahoo.com** and put it in `site/src/config/site.ts` (`web3formsKey`). The key is public by design. Later, when info@premier1rentals.com is live, create a second key for it and use that for the co-host form.

## 3. Cloudflare setup

- [ ] **Workers & Pages → Create → Pages → Connect to Git →** choose the repository.
  - Root directory: `site`
  - Build command: `npm run build`
  - Output directory: `dist`
- [ ] **Storage → KV → Create namespace** `premier1rentals-guesty`. Put its ID in `site/wrangler.toml`, then bind it to the Pages project as `GUESTY_KV`.
- [ ] **Pages project → Settings → Variables and secrets** (Production):
  - `GUESTY_CLIENT_ID`: secret
  - `GUESTY_CLIENT_SECRET`: secret
  - `TURNSTILE_SECRET`: secret, from the next step
  - `LISTINGS_SOURCE_URL` = `https://premier1rentals.com/api/listings`: plain text, used at build time
  - **Do not** set `GUESTY_MOCK` in production.
- [ ] **Turnstile → Add widget** for `premier1rentals.com`, mode **Managed**.
  - Site key → `site/src/config/site.ts` (`turnstileSiteKey`).
  - Secret key → `TURNSTILE_SECRET`.
- [ ] **Web Analytics → Add site.** Put the token in `site/src/config/site.ts` (`cfAnalyticsToken`).
- [ ] **Daily refresh:**
  - Pages project → Settings → Builds → **Deploy hooks** → create one called "daily", and copy its URL.
  - In `site/workers/daily-rebuild`, run `npx wrangler secret put DEPLOY_HOOK_URL` (paste the URL when asked), then `npx wrangler deploy`.

## 4. Domain (GoDaddy → Cloudflare)

> ⚠️ **Email warning:** Netty's Outlook email for @premier1rentals.com depends on DNS records (MX, autodiscover, SPF). If you move the domain's DNS to Cloudflare, **check that every existing GoDaddy DNS record was copied over before switching**, or email will stop working.

- **Recommended:** add the domain to Cloudflare. Cloudflare imports the existing records; compare them against GoDaddy's list one by one. Then change the nameservers at GoDaddy to the two Cloudflare gives you.
- In the Pages project, go to **Custom domains** and add both `premier1rentals.com` and `www.premier1rentals.com`.
- If the final domain changes, update `domain` in `site/src/config/site.ts`, `site` in `site/astro.config.mjs` and `public/robots.txt`.

> **Safety check:** a build of the `main` branch on Cloudflare **fails on purpose** while any placeholder (Web3Forms key, Turnstile test key, `TODO_` listing IDs) is still in the config, and the build log lists what's missing. For a deliberate demo deploy before launch, set the variable `SKIP_LAUNCH_CHECK` = `1`, and remove it before go-live.

## 5. Go-live test (do this before announcing the site)

- [ ] Open the site. All three homes show **real Guesty photos and descriptions**, not "[PLACEHOLDER]" text. The first deploy uses fallback content, so trigger the deploy hook once after the first deploy.
- [ ] On each home, booked dates are greyed out in the calendar and match Guesty's calendar.
- [ ] Pick dates **far in the future** and check the total matches Guesty's quote for the same dates.
- [ ] Send a real booking request. Then confirm:
  - the request appears in Guesty as an inquiry
  - premier1realty@yahoo.com gets the website's notification email
  - the guest gets message 1
- [ ] **Decline** the test inquiry in Guesty.
- [ ] Send the co-hosting form and confirm the email arrives.
- [ ] Check the site on a phone: menu, booking panel, calendar, forms.
- [ ] Replace every "[PLACEHOLDER]" and "[REVIEW WITH NETTY]" item: About text, the co-hosting service list and the policies.

## Running costs

| Item | Cost |
|---|---|
| Cloudflare Pages, Functions, KV, Turnstile, Analytics, cron Worker | $0 (free plan) |
| Web3Forms | $0 (up to 250 emails/month) |
| GitHub private repository | $0 |
| Domain | Netty's existing GoDaddy renewal |
