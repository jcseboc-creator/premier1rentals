# Guest messages for direct bookings — draft for Netty's approval

These cover bookings made on the website (Guesty channel: **Direct / Booking Engine**). Airbnb/Vrbo bookings keep their existing automations.

- **Email** versions go into Guesty → Automations → Message automation, scoped to the direct/website channel, sent by email.
- **Text** versions are for the Quo text-message setup (Phase 2). The first text a guest receives must include "Reply STOP to opt out." Texts go only to guests who ticked "Text me updates" on the booking form.
- Variables in `{{double braces}}` are Guesty's. Items in `[BRACKETS]` need Netty's details or a check in Guesty.

**What exists today in Guesty:** The River's Ace (7 messages) and The Palm Diamond (8 messages, including two pool-heating messages) start at booking confirmation. The welcome, check-in, during-stay and review messages there can be **reused** for direct bookings: duplicate each set and set the channel to direct. **The Summit Social Lodge has no messages yet.** It needs the full set below, with its own door and Wi-Fi details.

**New for direct bookings:** 1 (request received), 2 (approved + payment), 3 (payment reminder) and 7 (declined). None of these exist yet for any home.

---

## 1. Request received (immediately when a website request comes in)

> **This is not a confirmation.** It must never say "confirmed" or "booked."

**Email — Subject:** We've received your request for {{listing_nickname}}

Hi {{guest_first}},

Thank you for your interest in {{listing_nickname}}! We've received your request for {{checkin}} – {{checkout}} for {{guests_count}} guests.

We review every request personally and will get back to you within one business day. You haven't been charged anything.

If you have any questions in the meantime, just reply to this email.

Warmly,
Netty, Premier 1 Rentals

**Text:** Hi {{guest_first}}, it's Netty at Premier 1 Rentals. We received your request for {{listing_nickname}}, {{checkin}}–{{checkout}}. We'll confirm within 1 business day. You haven't been charged. Reply STOP to opt out.

---

## 2. Request approved: welcome + payment request (when Netty or the VA approves)

**Email — Subject:** You're approved for {{listing_nickname}}. One last step.

Hi {{guest_first}},

Great news: your stay at {{listing_nickname}} is approved!

📅 **Check-in:** {{checkin}}
📅 **Check-out:** {{checkout}}
👥 **Guests:** {{guests_count}}

**To confirm your reservation, please complete payment using the secure link below:**
[PAYMENT LINK VARIABLE: confirm the exact Guesty variable for the guest invoice / payment link]

Your dates are held for [48] hours. Once payment is received, your booking is confirmed and we'll send arrival details a few days before check-in.

We're so happy to be hosting you.

Warmly,
Netty, Premier 1 Rentals

**Text:** Great news, {{guest_first}}! Your stay at {{listing_nickname}} ({{checkin}}–{{checkout}}) is approved. Please complete payment here to confirm: [PAYMENT LINK]. Your dates are held for [48] hours. – Netty, Premier 1 Rentals

---

## 3. Payment reminder (24 hours after approval, only if unpaid)

**Email — Subject:** Reminder: confirm your stay at {{listing_nickname}}

Hi {{guest_first}},

Just a friendly reminder: your dates at {{listing_nickname}} ({{checkin}} – {{checkout}}) are still held for you, but we haven't received payment yet.

Complete your booking here: [PAYMENT LINK]

If your plans have changed, just reply and let us know. No problem at all.

Warmly,
Netty, Premier 1 Rentals

**Text:** Hi {{guest_first}}, a reminder that your dates at {{listing_nickname}} are held but not yet paid. Confirm here: [PAYMENT LINK]. Plans changed? Just reply. – Netty

---

## 4. Before arrival (3 days before check-in)

Reuse each home's existing "Before Check in" message. For The Summit Social Lodge, use:

**Email — Subject:** Getting ready for The Summit Social Lodge

Hi {{guest_first}},

Your Big Bear getaway is almost here! A few things to know before you arrive:

- **Address:** [FROM NETTY]
- **Check-in:** after [4:00 PM] · **Check-out:** by [11:00 AM]
- **Parking:** [FROM NETTY]
- **Mountain driving:** in winter, check road conditions and carry chains. Big Bear roads can change quickly.
- **House rules:** [FROM NETTY / Guesty house rules]

Your door code and Wi-Fi details will arrive on the morning of check-in.

See you soon!
Netty, Premier 1 Rentals

**Text:** Hi {{guest_first}}, your stay at {{listing_nickname}} is in 3 days! Arrival details are in your email. Door code and Wi-Fi arrive the morning of check-in. – Netty

---

## 5. Check-in day (morning of check-in)

Reuse each home's existing "Door Lock Instructions" and "Check-in Message." Summit version:

**Email — Subject:** Welcome to The Summit Social Lodge. Your arrival details

Hi {{guest_first}},

Welcome! Here's everything you need today:

- **Door code:** [FROM NETTY / Guesty door code variable]
- **Wi-Fi:** [NETWORK] / [PASSWORD]
- **Check-in:** from [4:00 PM]
- **Need anything?** Text or call us at [QUO NUMBER].

Enjoy the mountains!
Netty, Premier 1 Rentals

**Text:** Welcome to {{listing_nickname}}, {{guest_first}}! Door code: [CODE]. Wi-Fi: [NETWORK] / [PASSWORD]. Check-in from [4 PM]. Text us here anytime if you need anything. – Netty

---

## 6. After check-out (the day after)

**Email — Subject:** Thank you for staying at {{listing_nickname}}

Hi {{guest_first}},

Thank you for choosing {{listing_nickname}}. We hope it was everything you wanted.

We'd love to host you again. As a returning guest, you'll always get our best rate when you book direct at **premier1rentals.com**, with no booking-platform fees.

If you have a moment, we'd be grateful for a short review: [REVIEW LINK, e.g. Google Business Profile]

Until next time,
Netty, Premier 1 Rentals

**Text:** Thanks for staying at {{listing_nickname}}, {{guest_first}}! Come back anytime. Book direct at premier1rentals.com for our best rate. – Netty

---

## 7. Request declined (when a request can't be accepted)

**Email — Subject:** About your request for {{listing_nickname}}

Hi {{guest_first}},

Thank you for your request for {{listing_nickname}} ({{checkin}} – {{checkout}}). Unfortunately, we're not able to accommodate this stay. You have not been charged.

You might like one of our other homes, The Summit Social Lodge (Big Bear Lake), The Palm Diamond (Palm Springs) or The River's Ace (Laughlin), or different dates: **premier1rentals.com/stays**

We hope to host you soon.

Warmly,
Netty, Premier 1 Rentals

**Text:** Hi {{guest_first}}, unfortunately we can't accommodate your request for {{listing_nickname}} on those dates, and you haven't been charged. Other homes and dates: premier1rentals.com/stays – Netty

---

## Checklist before turning these on

- [ ] Netty approves the wording.
- [ ] Confirm the Guesty variable for the payment link and the dates-held period (the website requests don't set a hold time, so Guesty's default applies).
- [ ] Fill in the Summit address, parking, door code and Wi-Fi details.
- [ ] Each automation is scoped to the **direct** channel only, so Airbnb guests don't get duplicates.
- [ ] Send a test request from the website and confirm messages 1 and 2 arrive.
