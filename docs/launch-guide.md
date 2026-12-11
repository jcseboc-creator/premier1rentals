# Launch guide: premier1rentals.com, step by step

This is the plain-English, click-by-click version of [launch-checklist.md](launch-checklist.md). Work through the parts in order; each part says **who** does it. Total cost: **$0** beyond Netty's existing domain.

Plan on about **3–4 hours** spread over a few days. Part 1 needs Netty or her Guesty login, so try to finish it **before she travels**.

---

## Before you start: what's safe to share with Claude

| ✅ Fine to paste into chat (public by design) | ❌ Never paste into chat |
|---|---|
| Web3Forms access key | Guesty **Client ID** and **Client Secret** |
| Turnstile **site** key (starts `0x4…`) | Turnstile **secret** key |
| Guesty listing IDs | The deploy-hook URL |
| KV namespace ID | Any password or one-time code |
| Cloudflare Web Analytics token | Stripe **secret** key (`sk_live_…`) |
| Stripe **publishable** key (`pk_live_…`) | |
| The GitHub repository link | |

The ❌ items go **straight into the Cloudflare dashboard** (Part 4), never into chat, email or the project files.

---

## Part 1 — Guesty (Jenine, logged in as Netty) · ~45 min

**1.1 Create the Booking Engine API key**
1. In Guesty, go to **Growth → Distribution → Booking Engine API**.
2. Click **Create a new API key** (it may say "New instance").
3. Name it `premier1rentals.com website`.
4. **Booking type:** choose **Instant booking**. *Decided 12 Dec 2026: guests book and pay straight away. The type must match what the site does, or Guesty refuses the booking: make this change on the same day Claude adds the Stripe key (1.8). In between, requests still reach Netty, by email instead of in Guesty.*
5. **Listings:** tick all three homes.
6. Save. Guesty shows a **Client ID** and **Client Secret**.
7. Keep that browser tab open (or copy both into a password manager). You'll paste them into Cloudflare in Part 4. **Don't paste them anywhere else.**

**1.2 Activate it with one test reservation**
Guesty activates a new booking engine only after one reservation goes through it.
1. Make one test reservation in Guesty for a date far in the future.
2. Cancel it straight away.

**1.3 Turn on payments for the third home**
1. Go to **Financials → Payment processing**.
2. The Stripe account covers only 2 of the 3 homes. Assign it to the missing one.
3. Check: each home's listing page in Guesty shows Stripe as its payment processor.

**1.4 Copy the three listing IDs**
1. Open each home in Guesty (**Properties → Listings → click the home**).
2. The ID is the long code in the browser's address bar after `/listings/`, for example `64f1a2b3c4d5e6f7a8b9c0d1`.
3. Note each home's **maximum guests** too.
4. Send Claude all three IDs and guest limits in one message. **Claude updates the site.**

**1.5 Check notifications**
- Go to **Account → Notifications** (sometimes under your profile icon). Make sure **new inquiry** notifications go to **premier1realty@yahoo.com**.

**1.6 Guest messages (can wait until Netty is back)**
- Netty reads and approves the wording in [guest-messages.md](guest-messages.md).
- Then, in a session with Claude, set up messages 1, 2, 3 and 7 in **Automations → Message automation**, scoped to the **direct/booking engine** channel only. Claude asks before every change in Guesty.

**1.7 Instant booking extras (from the 12 Dec meeting)**
1. **Check-in / check-out:** set 3:00 PM and 10:00 AM on all three listings (the site reads them from Guesty).
2. **$500 security hold:** in Guesty's security deposit / authorization hold settings, add a $500 hold for direct bookings, released 2 days (48 hours) after check-out. Card holds expire after 5–7 days, so for longer stays also turn on Guesty's **Security Deposit Extender**. When a guest picks **trip insurance** instead, the booking email says so: cancel the hold for that reservation in Guesty.
3. **Promo codes:** create them in **Revenue Management → Coupons** (letters and numbers only, e.g. `WELCOME10`). Codes made in the old Booking Engine API coupon settings don't work any more.
4. **Trip insurance:** once Netty picks a provider, send Claude its name and web link. The site already offers the choice; it just names the partner.

**1.8 Stripe publishable key (safe to share)**
1. Sign in to the Stripe account that's connected to Guesty: **Developers → API keys**.
2. Copy the **Publishable key** (starts with `pk_live_`). This one is public by design: it can only tokenize cards, never charge them. It's safe to send to Claude.
3. **Never** copy the **Secret key** (`sk_live_…`) anywhere.
4. Claude adds it to the site; "Book now" switches on for every home whose Stripe processor is active in Guesty (1.3). Homes without one keep "Request to book".

---

## Part 2 — Free accounts (Jenine) · ~20 min

Use an email Netty controls (or premier1realty@yahoo.com) so the business owns these accounts, not you personally.

**2.1 GitHub**: stores the website's code. Cloudflare rebuilds the site from here.
1. Sign up at **github.com** (free plan).
2. Click **+ → New repository**.
   - Name: `premier1rentals`.
   - Choose **Private**.
   - **Don't** tick "Add a README".
3. Click **Create**, then copy the repository link (it ends in `.git`).
4. Send Claude the link. Claude **pushes the code** after you confirm. GitHub will ask you to sign in once.

**2.2 Cloudflare**: hosting, security check and analytics.
- Sign up at **dash.cloudflare.com** (free plan). Turn on two-factor login under **My Profile → Authentication**.

**2.3 Web3Forms**: sends booking and co-host emails.
1. Go to **web3forms.com**.
2. Enter **premier1realty@yahoo.com** and click **Create Access Key**.
3. The key arrives by email. Send it to Claude, who puts it in the site.
4. Look for the email in **Spam** too, and mark it "Not spam" so future booking emails land in the inbox.

---

## Part 3 — Put the site on Cloudflare (Jenine, with Claude) · ~30 min

**3.1 Connect the code**
1. In Cloudflare, go to **Workers & Pages → Create**. Choose the **Pages** tab. If you only see Workers, look for the "Looking to deploy Pages?" link.
2. Choose **Connect to Git**, sign in to GitHub and pick `premier1rentals`.
3. Fill in the build settings:
   - **Production branch:** `main`
   - **Framework preset:** Astro
   - **Root directory:** `site`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. You don't need to add environment variables here: the project's `site/wrangler.toml` file already sets `SKIP_LAUNCH_CHECK = "1"` so the site builds for testing before all the keys are in (Cloudflare reads plain variables from that file, not the dashboard). Part 6 removes it.
5. Click **Save and Deploy**. After a few minutes you get a test address like `premier1rentals.pages.dev`. Send it to Claude.

**3.2 Storage for the Guesty login (KV)**
1. Go to **Storage & Databases → KV → Create** and name it `premier1rentals-guesty`.
2. Copy its **ID** (a long code) and send it to Claude. **Claude adds it to the project's settings file** and pushes the change.

---

## Part 4 — Secrets and keys (Jenine) · ~20 min

**4.1 Bot check (Turnstile)**
1. In Cloudflare, go to **Turnstile → Add widget**.
2. Name it `premier1rentals.com`.
3. Under **Hostnames**, add both `premier1rentals.com` and your `….pages.dev` test address.
4. Widget mode: **Managed**. Click **Create**.
5. Send the **Site key** to Claude. Keep the **Secret key** for the next step.

**4.2 Add the secrets**
In your Pages project, go to **Settings → Variables and secrets → Add**, choose **Production**, and add each item below. Set the type to **Secret** for the first three.

| Name | Value |
|---|---|
| `GUESTY_CLIENT_ID` | from step 1.1 |
| `GUESTY_CLIENT_SECRET` | from step 1.1 |
| `TURNSTILE_SECRET` | the Turnstile **Secret key** |
| `LISTINGS_SOURCE_URL` | `https://premier1rentals.pages.dev/api/listings` (use your real test address; switch to `https://premier1rentals.com/api/listings` after Part 5) |

⚠️ Never add `GUESTY_MOCK`. That's for testing on Claude's computer only.

**4.3 Visitor stats (optional, free)**
- Go to **Analytics & Logs → Web Analytics → Add a site** and enter `premier1rentals.com`. Send the token to Claude.

**4.4 Daily refresh** (keeps photos and descriptions in step with Guesty)
1. In the Pages project, go to **Settings → Builds → Deploy hooks → Add**. Name it `daily`, branch `main`.
2. **Don't copy the URL into chat.** Instead, tell Claude you're ready. Claude opens a terminal command on your computer that asks you to paste the URL there, out of the chat, and then switches on the daily timer.
3. Cloudflare will ask you to log in once in your browser.

---

## Part 5 — Domain: GoDaddy → Cloudflare (Jenine, ideally with Claude) · ~30 min + waiting

⚠️ **Netty's Outlook email depends on this step.** Go slowly, and pick a quiet time like a weekday evening, not right before a guest arrives.

1. **Write down every GoDaddy DNS record first.** In GoDaddy go to **My Products → premier1rentals.com → DNS**. Take screenshots of the whole list, especially:
   - **MX** records
   - **TXT** records (SPF, starting `v=spf1`)
   - **CNAME** records like `autodiscover`
2. In Cloudflare, click **Add a domain** and enter `premier1rentals.com`. Choose the **Free** plan.
3. Cloudflare scans and imports the records. **Compare them one by one against your screenshots**, and add any missing record by hand. Claude can do this comparison with you in the browser.
4. Cloudflare shows **two nameservers**, like `xxx.ns.cloudflare.com`.
5. In GoDaddy, go to **DNS → Nameservers → Change → "I'll use my own nameservers"** and paste the two Cloudflare ones. Save.
6. Wait. It usually takes under an hour but can take up to 24. Cloudflare emails you when the domain is active.
7. **Test email right away:** send an email to and from the @premier1rentals.com address. If either fails, compare the MX records again.
8. In your Pages project, go to **Custom domains → Set up a domain**. Add `premier1rentals.com`, then repeat for `www.premier1rentals.com`.
9. Update `LISTINGS_SOURCE_URL` (step 4.2) to `https://premier1rentals.com/api/listings`.

---

## Part 6 — Switch it on (Claude, then Jenine checks)

1. Once Claude has all the public keys and IDs, Claude updates the site, runs the tests and **asks you before pushing**.
2. Claude **deletes the `SKIP_LAUNCH_CHECK` line from `site/wrangler.toml`** (with your OK, then you upload it). From now on, a build with any placeholder left will fail on purpose and list what's missing.
3. In **Deployments**, click **Retry deployment** on the latest build. Then trigger it **once more**: the first build can't read Guesty's photos yet, the second one can.

---

## Part 7 — Go-live test (Jenine) · ~30 min

Do this before telling anyone about the site.

- [ ] **Each home** shows real Guesty photos and descriptions, with no "[PLACEHOLDER]" text.
- [ ] **Calendar:** booked dates are greyed out and match Guesty's calendar.
- [ ] **Price:** pick dates months ahead. The total matches Guesty's quote for the same dates.
- [ ] **Real booking request** (use your own name and email). Then check:
  - [ ] it appears in Guesty as an **inquiry**
  - [ ] premier1realty@yahoo.com gets the website's email (check Spam)
  - [ ] you get the "request received" message
- [ ] **Decline** that test inquiry in Guesty.
- [ ] **Co-host form:** send it, and confirm the email arrives.
- [ ] **On a phone:** check the menu, booking panel, calendar and both forms.
- [ ] **Placeholder text:** replace every "[PLACEHOLDER]" and "[REVIEW WITH NETTY]" in About, Co-hosting and Policies. Send Netty's text to Claude.

---

## Later (no rush)

- When **info@premier1rentals.com** exists, create a second Web3Forms key for it and send it to Claude so the co-host form goes there.
- Add the Instagram, TikTok, Mailchimp link and phone number when ready. Claude adds them to the footer.
- **Phase 2:** guest text messages through Quo (separate plan).

## If something goes wrong

| What you see | Likely cause | Fix |
|---|---|---|
| Build fails with "Launch check failed" | A key or ID is still a placeholder | Send Claude the missing item, or re-add `SKIP_LAUNCH_CHECK = "1"` under `[vars]` in `site/wrangler.toml` for a demo |
| Homes show placeholder photos | First build ran before Guesty was connected | Trigger the deploy hook or retry the deployment |
| Every booking says "We've received your request" but nothing appears in Guesty | Guesty keys wrong or engine not activated | Check step 1.1 and 1.2; requests are still arriving by email |
| Booking emails don't arrive | Web3Forms key, or emails going to Spam | Check Spam; recheck step 2.3 |
| Outlook email stopped after the domain move | An MX/TXT/CNAME record wasn't copied | Compare Cloudflare DNS with your GoDaddy screenshots |
