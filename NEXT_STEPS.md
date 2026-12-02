# Next steps: open questions for user feedback

Product and design choices made while building that real users should confirm. Bring these to user interviews or test sessions, record what you learn, then update the app or the plan.

For each question, the **How to test** line suggests something to ask or a task to watch someone do. Watching someone try a task usually tells you more than asking whether they like something.

**Status:** Open · Testing · Answered (write the outcome under the question).

---

## To do

### Reorganize the People page

- **Status:** To do (2026-10-19)
- **Why:** it has grown piece by piece and is now messy and logically inconsistent.
- **What's inconsistent now:**
  - It's called People, but its sections are organized by group. The same person appears once per group, and their balances are never combined across groups.
  - Group management also lives here: the Groups list, the collapsed Quick splits row, and the + for a new group. So it's half people, half groups.
  - The order is mixed: invites, then the totals block, then one section per group, then Recently settled, then Groups. Things needing action, the overview and history are interleaved.
  - Home now shows the same "Owed to you / You owe" totals, plus "Needs you" (claims and invites), which overlaps with the People page.
- **To decide before changing it:** is the page about **people** (one row per person across groups) or **groups**? Should groups move to their own place? What stays on Home versus People?

### Turn on receipt scanning and measure it

- **Status:** To do (2026-10-19)
- **What's left:** add a Gemini or Anthropic API key to `supabase/functions/.env` (README, "Receipt scanning"), then run about 20 real receipts through `npm run receipts:accuracy`. If the first model often needs the retry, or long receipts come back wrong, adjust the photo size (`LONG_EDGE` in `apps/mobile/src/lib/scan.ts`) or the prompt.
- **Before anyone else scans:** switch off Gemini's free tier. On it, Google may use what's sent to improve its products, and receipts show what people buy and where. Use Gemini's paid tier or Claude (the plan's choice, `RECEIPT_PROVIDER=claude`), and say in the privacy policy (Step 11) who reads receipts.

### Turn on push notifications and deploy the payment page

- **Status:** To do (2026-10-19)
- **Why:** both need your accounts, so Step 8 built them but didn't switch them on.
- **What's left:**
  - Run `npx eas-cli@latest init` in `apps/mobile` to give the app an EAS project id. Until then it skips push registration.
  - Deploy `apps/pay` to Vercel and the Edge Functions to hosted Supabase (README, "Payment page and Edge Functions"), then set `EXPO_PUBLIC_PAY_PAGE_URL`.
  - Set `VITE_GET_APP_URL` once there's an App Store or TestFlight link. Until then the page hides "Get the Spendly app".
  - Push for invites isn't built yet. Only claims and payment-page notes send pushes.

### Turn on reminders and texts

- **Status:** To do (2026-10-19)
- **Why:** reminders and `sendText()` are built and tested, but run only when switched on, and texts are only logged until a provider is set up.
- **What's left** (README, "Reminders and texts"):
  1. Set `CRON_SECRET` and the two Vault secrets (`project_url`, `cron_secret`), locally and on hosted Supabase.
  2. Pick Twilio or Telnyx, register the texting brand and campaign (10DLC) early, since approval takes weeks and may want the domain's website, then set `SMS_PROVIDER` and point the number's webhook at `sms-inbound`.
  3. Check with a real phone: a debt over 3 days old gets a reminder, a second one doesn't come for 3 days, and replying STOP stops texts.
- **Not built yet:** texting opt-in for people with the app. The plan ties it to verifying a phone number, which itself needs texting, so it waits for the provider. Until then, people with the app get pushes.

### Launch checklist: App Store

- **Status:** To do (2026-12-01)
- **Why:** the code the App Store asks for is built (Sign in with Apple, Me → Delete account, the privacy and support pages, the EAS build setup), but the rest needs your accounts.
- **What's left** (README, "App Store build"):
  1. Join the Apple Developer Program, then `eas login`, `eas init` and `eas env:push` from `apps/mobile`.
  2. Decide on the bundle identifier, `app.getspendly.mobile`, before the first build. It's permanent.
  3. Hosted Supabase: push the migrations, deploy the functions (`delete-account` is new) and switch on the Apple provider with the bundle identifier as its Client ID.
  4. Make `support@getspendly.app` a real inbox (Cloudflare Email Routing can forward it), or change `SUPPORT_EMAIL` in `apps/mobile/src/lib/contact.ts`. Then `npm run web:deploy` so `/privacy` and `/support` are live.
  5. Read the privacy policy (`apps/mobile/src/app/privacy.tsx`) as its owner. It describes what the code does today. It names both Anthropic and Google as receipt readers, so settle which one is live (see "Turn on receipt scanning"), and it names no company or legal address, which you may want to add.
  6. Build, submit, and fill in the listing in App Store Connect.
- **Then check on a real iPhone:** Sign in with Apple makes an account and the welcome screen starts with your name; signing in again opens the same account; Me → Delete account signs you out and the account is gone.
- **Not built:** "Export my data" (Step 11), and Sign in with Apple on Android and the web.

### Launch checklist: email

- **Status:** To do (2026-10-19)
- **Why:** forwarded receipts and emailed codes are built and tested locally (Mailpit, `npm run email:test`), but receiving and sending real email needs a domain and accounts. Postmark turned the account down, so receiving is Cloudflare Email Routing (free) and sending is Resend.
- **What's left** (README, "Forwarded email receipts"):
  1. Buy a domain and move its DNS to Cloudflare.
  2. Hosted Supabase: deploy the Edge Functions, and set `INBOUND_SECRET`, `RECEIPTS_EMAIL_ADDRESS`, `RESEND_API_KEY` and `EMAIL_FROM` as secrets.
  3. Resend: verify the domain (its SPF and DKIM records), then use its SMTP details in Supabase Auth too, so sign-in codes don't go through Supabase's test mailer (a few an hour, unbranded).
  4. Cloudflare: turn on Email Routing for a receipts subdomain, deploy `apps/email-worker` with `INBOUND_URL` and `INBOUND_SECRET`, and route the receipts address to it. Set `EXPO_PUBLIC_RECEIPTS_EMAIL`.
- **Then check with real email:**
  - Forward an Amazon order by hand from Gmail and from your school address: a draft under Needs you. Forward it again: skipped as a duplicate.
  - Set up a Gmail filter that forwards: the confirmation code shows in the app, and a filtered order is matched to you. This depends on the Worker seeing Cloudflare's ARC seal (`ARC-Authentication-Results` from `mx.cloudflare.net`, sealed by `email.cloudflare.net`); Cloudflare doesn't document whether Workers get it. If it's missing, hand forwards still work (their DKIM is verified directly), but filter forwards would go unmatched. In the `inbound_emails` row they'd show as `unknown_sender`.
  - Send from an address that isn't on any account: one reply, from `EMAIL_FROM`.

## Navigation and settings

### 1. Is Me → Profile & payments / Categories where people expect settings?

- **Status:** Open
- **Now:** the Me tab is a settings hub. Name and payment usernames are under **Profile & payments**; adding, renaming and deleting categories is under **Categories**. Monthly budgets will live in the Budget tab (Step 7).
- **Why it matters:** if people look for categories in Budget or Add expense and can't find them, they'll make do with "Other" and their budget gets less useful.
- **How to test:** "You want a category for textbooks. Show me how you'd add one." Watch where they go first, and whether they expect Budget and Categories to be in the same place.

### 2. Should a new category be creatable from Add expense, too?

- **Status:** Open
- **Now:** categories can only be added in Me → Categories. Add expense only shows the existing ones.
- **Why it matters:** the need for a new category usually comes up while entering an expense. Leaving the form to create one may be annoying, or rare enough not to matter.
- **How to test:** after question 1, ask whether they'd have wanted to add it without leaving the expense.

## Splitting an expense

### 3. Do people understand how to choose who each item is for?

- **Status:** Testing
- **Was:** each item had a small tag that cycled You → All → each person → Custom on every tap, with the hint "Tap an item's tag…" in the People section above.
- **Finding (2026-10-19, first test):** splitting wasn't found. A $30 dinner in a two-person group was saved entirely as "You", with no sign that the tag could be tapped.
- **Now:** each item shows "Who's it for?" next to a button like **You ▾**. Its dropdown has Split evenly, You, and each person. Split evenly starts with everyone selected ("Split equally between everyone") and shows a chip per person to leave someone out. The current choice is checked.
- **How to test:** give someone the Costco receipt from the plan and ask them to split it without explaining anything. Note whether they find the dropdown, and whether they figure out how to leave someone out of Split evenly.
- **Also (2026-10-19):** items now have a quantity ("3 ×" before the name). With more than one, the item shows one tag per unit, each starting as You, and tapping a tag picks who that one was for; a tag's list also has "Split all 3 evenly" for the whole line. Give someone a receipt with "3 x Soft drink" (Jeff had 2, Maya 1) and see whether they tag the drinks one by one without help.

### 4. Are the defaults right: new items on "You", and the newest shared group?

- **Status:** Open
- **Now:** each new item starts as **You**, and Add expense opens on your most recently created shared group (or Personal if you have none).
- **Why it matters:** good defaults save taps on every expense. If most receipts are mostly shared, **All** might be the better default.
- **How to test:** ask what share of their purchases are mostly shared versus mostly theirs. Watch how often they change the default.

### 5. Is "Itemized" versus "Just a total" clear?

- **Status:** Open
- **Now:** two chips switch between entering line items and entering one total, split evenly or by amounts.
- **Why it matters:** for quick things like pizza, most people probably want the total. They should find that mode immediately.
- **How to test:** "You and Jeff split a $30 pizza. Add it." See whether they find Just a total, or type it as one item.

### 6. Is requiring a category for your share too much friction?

- **Status:** Open
- **Now:** you can't save until you pick a category, whenever you have a share.
- **Why it matters:** required fields make entry slower, but without a category spending can't go into a budget.
- **How to test:** watch whether people hesitate or pick at random. Ask whether a default (for example the last one they used) would be better.

### 7. Is stepping the date with ‹ › good enough?

- **Status:** Answered (2026-10-19)
- **Was:** the date started at today and moved one day per tap, with no calendar.
- **Outcome:** a calendar was asked for. Tapping the date now opens a month calendar under it (future days disabled); picking a day closes it. Scanned receipts still fill the date in.

### 8. Does the privacy note reassure people, and do they believe it?

- **Status:** Answered (2026-10-20)
- **Was:** each person saw only their own items and amount, never the total; the summary said so.
- **Outcome:** dropped in favour of transparency (Rule 5 changed). Everyone in a group sees every expense in full, with how each share was worked out; payment links show the full bill too. See question 25.

## Expenses, balances and history

### 9. Will people want "Edit" instead of "Void"?

- **Status:** Answered (2026-10-19)
- **Outcome:** yes. A $30 dinner saved with everything on "You" took voiding and re-entering the whole receipt to fix. The expense screen now has **Edit**: it reopens the form filled in, and saving creates a corrected version that replaces the original. History stays append-only (Rule 2), and the original is kept and linked.
- **Limit:** expenses with a forgiven debt on them can't be edited yet (forgiveness belongs to the original). They have to be voided and re-entered. If people hit this, carry forgiveness over to the new version.
- **Still to test:** whether people find Edit, and whether "Replaced by an edit" on the original makes sense.

### 10. Do people expect to see the whole group's balances, or only their own?

- **Status:** Open
- **Now:** you only see balances that involve you. Who owes whom between Jeff and Maya is hidden, because it would reveal their shares.
- **Why it matters:** some roommates may want a full "who owes whom" view to settle up all at once, which conflicts with privacy.
- **How to test:** ask how their household settles up today, and whether one person tracks everything.

### 11. Is "overpaying flips the debt" what people expect?

- **Status:** Open
- **Now:** if Jeff owes $15 and pays $20, the app shows that you owe Jeff $5.
- **Why it matters:** it's correct accounting, but people might expect the extra to count as credit toward future expenses, or a warning when it happens.
- **How to test:** describe the situation and ask what they'd expect the app to show.

### 12. Should forgiven debt count in the month of the purchase or the month you forgave it?

- **Status:** Open
- **Now:** if you forgive Jeff's $15 for an October Costco trip in November, the $15 is added to your October spending, in that trip's category.
- **Why it matters:** changing a past month's numbers can confuse people reviewing their budget.
- **How to test:** walk them through the example and ask which month they'd expect to see it in.

### 13. Should someone else's expense be categorized for you automatically?

- **Status:** Open
- **Now:** when Maya pays and you have a share, it shows as uncategorized in your spending unless you pick a category for it.
- **Why it matters:** uncategorized spending makes budgets less useful. A default (for example the same category name as Maya's, if you have one) could help.
- **How to test:** once Step 7 is in, ask account holders whether they'd categorize these by hand.

## Categories

### 14. What should happen to a category that's in use when someone wants to delete it?

- **Status:** Open
- **Now:** deleting is blocked with "rename it instead."
- **Why it matters:** people may want to merge two categories (for example "Food" into "Groceries"), which we don't support yet.
- **How to test:** ask whether they've ever wanted to combine or remove categories in other budgeting apps.

### 15. Do people want a different category for each line item?

- **Status:** Open
- **Now:** your whole share of an expense goes in one category. In the plan's example, Leo's $83 includes a $12.99 graphic tee but is all filed under Groceries.
- **Why it matters:** mixed receipts (Costco, Target, Amazon) skew budgets, but a category control on every item row makes the busiest screen busier. Most people may not bother when typing by hand. It also needs a schema change (a category for your portion of each item) and an exact split of your share, including tax and tip, across categories.
- **Possible approach, if wanted:** keep one category as the default and allow an optional per-item override ("my part of this goes in Clothing"). Best after Step 9, when scanning can suggest a category per line. "Advanced budgeting" is out of scope for the MVP, so this would be post-MVP.
- **How to test:** ask how often their receipts mix categories, and whether they'd fix the split or not care. After they save a mixed receipt, ask whether their Groceries total looks right to them.

## Sign-in and people

### 16. Is an emailed one-time code an acceptable way to sign in?

- **Status:** Open
- **Now:** an email code or Google (added 2026-11-12); there are no passwords. Google opens the same account as an email code for the same address. Sign in with Apple has to be added before the App Store (it requires it alongside Google). Phone sign-in (codes by text through Twilio Verify) was built and then removed on 2026-11-12: every sign-in would cost about $0.05, and two accounts could end up for one person (one by email, one by phone). Instagram has no login for consumer apps.
- **Why it matters:** students may prefer phone codes or Apple/Google sign-in. Switching to the email app every time adds friction.
- **How to test:** time a first sign-in and ask how they'd prefer to sign in.

### 17. Do people add phone numbers for roommates?

- **Status:** Open
- **Now:** phone is optional when adding a person. If you tap **Request payment** for someone without one, the app asks for their number first ("How should we reach Jeff?"), saves it, and opens Messages. **Share another way** is the fallback for WhatsApp, Instagram and similar.
- **Why it matters:** payment requests and reminders depend on it. For people who have Spendly, a request inside the app (with a push notification, Step 8) may be better than a text.
- **How to test:** see whether they fill it in while creating a group, and ask why or why not.

### 18. Do quick splits work for a random night out?

- **Status:** Open
- **Now:** Add expense has a **Quick split** chip. You pick who was there (suggestions from people you've split with before, or add new people) and split like a group. It's kept out of the Groups list, and named after who was there and the date ("Jeff and Maya · Oct 19").
- **Why it matters:** for casual outings, making a full group is too much work, so people may not log the expense at all.
- **How to test:** "You had dinner with two classmates tonight and paid. Split it." Watch whether they find Quick split, and whether they confuse it with the "Just a total" mode. Check whether the suggestions help and whether the name makes sense later in the People tab. Also ask whether they'd want to turn a quick split into a regular group.

### 19. Can people find each other by username, and do they notice invites?

- **Status:** Open
- **Now:** everyone gets a username at sign-up (from their email name), shown on the Me tab and changeable in Profile & payments. You invite someone by typing their exact username. They see a dot on the People tab and the invite at the top of People (two at most, then "See all"). Invites don't send a push yet.
- **Why it matters:** if people don't know their own username, or never notice the invite, their roommate's app stays name-only and "I paid" / "Got it" can't be used.
- **How to test:** ask someone to add a friend who uses Spendly, and watch whether they know where to find their username. Then check how long the friend takes to notice and accept the invite without being told. Ask whether the automatic usernames (like "liyou2001") feel fine or they'd change them.

## Payment page

### 20. Does the payment page make sense to someone who's never heard of Spendly?

- **Status:** Open
- **Now:** the request text links to a private page: "Leo says you owe $15.00", an equal button for each app Leo takes (Venmo, PayPal, Cash App), "I paid Leo", the items behind it, and "Something looks wrong". Shared items show their full price with "Split 3 ways", and a note says your share includes tax and tip.
- **Why it matters:** the person paying never chose Spendly. If the page looks like spam or the numbers don't add up for them, they won't pay or will ask the payer instead.
- **How to test:** text a link to someone who's never used the app and watch them open it. Do they trust it? Do they understand why the item prices ($22.99, $11.49, $10.52) don't add up to $15.00? Do they tap "I paid Leo" after paying in Venmo, or assume Venmo told Leo already?

### 21. Is auto-confirming claims useful, and is the default right?

- **Status:** Open
- **Now:** off by default. In Profile & payments you can have "I paid" claims to you confirm themselves after 3 or 7 days if you haven't answered.
- **Why it matters:** people who forget to tap Got it leave balances wrong, but auto-confirming means trusting every claim.
- **How to test:** ask payers how often they check Venmo before confirming, and whether they'd rather confirm each claim or have it happen on its own.

### 22. Do people add Zelle, and is the warning about sharing their email or phone right?

- **Status:** Answered (2026-11-11)
- **Was:** Profile & payments had a Zelle field (email or US phone), shown as is to people in your groups and on payment links, with a copy button and a warning under the field.
- **Outcome:** Zelle is removed. It has no payment links, so paying meant opening your own bank's app (there are too many to link to) and pasting the contact, and the contact was exposed on every forwarded link. Saved Zelle contacts were deleted. Older payments marked Zelle still show it; new ones can't be. People who want Zelle can still pay that way and record it as Other.

## Receipt scanning

### 23. Is scanning faster than typing, and do people check the draft?

- **Status:** Open
- **Now:** Add expense has Take photo / Choose photo at the top. The draft fills in the store, date, items, tax, tip and discount, with every item set to You. If the lines don't add up to the receipt's total, the form says by how much until they do.
- **Why it matters:** if fixing the draft takes longer than typing, people stop scanning. If they trust it blindly, a misread price ends up in someone's balance.
- **How to test:** give someone a long grocery receipt and time scanning against typing. Watch whether they read the lines before saving, and whether the "add up to" message makes sense.

### 24. Should scanned item names be cleaned up or kept as printed?

- **Status:** Open
- **Now:** Claude rewrites names the way a person would say them ("KS PAPER TWL" becomes "Paper towels").
- **Why it matters:** cleaned names are easier to assign, but people may want to match lines against the paper receipt.
- **How to test:** show both versions of the same receipt and ask which they'd rather split from.

## Transparency

### 25. Do people understand "How your $15.00 was worked out"?

- **Status:** Open
- **Now:** every expense shows the whole receipt to everyone in the group, everyone's shares, and a line-by-line breakdown of your share: each of your items with how it was split ("$22.99 split 3 ways"), your items as a percent of all items, your part of each tax, tip and discount line, and your total. Tapping someone in the Split list shows theirs. Payment links and a person's "What it's for" show the same.
- **Why it matters:** seeing the math is what makes a split feel fair, but a long breakdown can also make a $15 debt look complicated.
- **How to test:** show someone their breakdown on a receipt with tax and a discount and ask them to explain where their number came from. Ask whether seeing everyone else's items felt useful or nosy.

## Forwarded receipts

### 26. Do people forward receipts, and do they find the address?

- **Status:** Open
- **Now:** Me → Forward receipts shows the one shared address with a copy button and the addresses your receipts can come from (your sign-in email, plus any you add with a code). Forwarded receipts appear under Needs you on Home, ready to split.
- **Why it matters:** online orders are a big share of student spending, and forwarding is the only way they get in without retyping.
- **How to test:** ask someone to split an Amazon order with a roommate. Watch whether they think to forward the email, whether they find the address, and whether forwarding from a second address (school email) confuses them.
