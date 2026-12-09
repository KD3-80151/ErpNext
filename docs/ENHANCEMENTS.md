# Later enhancements

Ideas to build later. These are not part of the current steps in `BUILD-STEPS.md`.

## 1. Automatic birthday and anniversary wishes

Noted on 08-12-2026. Status: not started.

**Today:** manual. Customers page → "Birthdays and anniversaries this month" → **Wish** → press Send in WhatsApp.

**Wanted:** wishes go out automatically on the day.

**Options**

| Option | What happens | Cost |
|---|---|---|
| A. Daily reminder to the owner | The app notifies the owner each morning; the owner taps **Wish** | Can be free |
| B. Fully automatic WhatsApp | The app sends the message itself through the WhatsApp Business Platform | Paid per message |

**Notes**
- Option B conflicts with the "No paid APIs" rule in the project rules, so decide that first.
- Option B also needs a Meta business account, a business phone number, an approved message template and the customer's consent. Check current Meta pricing and rules before building.
- Both options need the app to be online (Step 9, Vercel) so a daily scheduled job can run without the laptop. On the free Vercel plan the run time is approximate, not exact.
- Put the sending service behind an interface in `/lib/services`.

**To decide before building:** option A or B, preferred time (India time), message wording.

## 2. Known issue: rates page sometimes stays on "Saving…"

Noted on 09-12-2026. Status: open.

The rates are saved correctly (checked in the database every time), but in about 1 in 5 saves the
button keeps showing "Saving…". Refreshing the page shows the saved rates. Look at the rate form's
`key` changing after the save (the form is re-created while its save is still finishing).

## 3. Photo studio: crop to the piece automatically

Done in Step 11 (09-12-2026): after background removal the piece is trimmed, centred and sized with even padding.

## 4. Deferred by the owner (09-12-2026)

- **Girvi (Steps 13 and 14)**: skipped for now. The owner will explain the shop's Girvi interest rules later.
  The Girvi page and the Girvi register report stay as placeholders until then.
- **Shop details**: phone number, address, proper shop name and logo will be filled in at the end.
  The WhatsApp "Enquire" button on catalogues appears once the shop phone is set.
- **Owner's own changes and enhancements**: to be listed at the end, after Step 17.
