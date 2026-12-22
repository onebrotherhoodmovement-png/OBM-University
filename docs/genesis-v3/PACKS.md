# GENESIS Extreme run packs

Status: **LIVE on obmworld.org since December 21, 2026** (`GENESIS_PACKS_ENABLED=1` in Netlify Production). Merged to `main` as `24ddd70`.

Go-live record (December 21, 2026): migration applied in the owner's separate pack Supabase project; Square production webhook subscription created (`payment.created`, `payment.updated`, `refund.created`, `refund.updated`); one real $5 purchase made, code email received, Extreme run twice on production, then a full refund issued in Square. After the refund the code was refused with "This pack was refunded and can no longer be used." OpenAI key has a $10 monthly hard limit. Terms, refund and privacy wording is published at `/genesis/terms/` (approved by the owner; not reviewed by a lawyer).

Not yet exercised: Safari, Firefox and screen readers; the daily cap under real load; Netlify function time limits under heavy use.

## What it does

- Free Local Intelligence is unchanged for everyone.
- Extreme Intelligence needs an access code: the owner code (unmetered, unchanged) or a pack code.
- A pack is **10 runs for $5**. A run is one question through the three AI passes (a cited web search, if chosen, is part of the same run). Model: the one set in `GENESIS_EXTREME_MODEL` (tested with the configured low-cost model).
- Buyer flow: enter email on GENESIS Settings, pay on Square's page, receive the code by email, paste it into Settings.

## How it works

1. **pack-checkout** (`netlify/functions/pack-checkout.js`): creates a Square payment link for exactly one pack. The buyer's email is stored in the order metadata together with a `genesis_pack` marker. Does nothing unless `GENESIS_PACKS_ENABLED=1`. A GET reports only whether the Buy panel should show.
2. **pack-webhook** (`netlify/functions/pack-webhook.js`): Square tells us a payment completed. We check the signature, then fetch the order from Square ourselves and accept it only if it carries our marker, one line item, the pack name and the pack price. Donations and any other sale are ignored. The code is derived from the payment id and the server signing key, so a retried webhook re-sends the same code and the plain code is never stored (only a keyed hash). Failed email returns 502 so Square retries. A full refund removes the remaining runs; a partial refund does not.
3. **extreme.js**: a pack code is counted in the database before any AI call. Each later step of a run can be claimed once, so replaying a saved continuation costs nothing extra and is refused. If the first AI pass fails the run is returned (at most twice per code). A failed later pass can be retried with the same continuation for 15 minutes.
4. **Daily cap**: `GENESIS_DAILY_RUN_CAP` (default 300 runs per day across all pack codes) stops a runaway day. Capped requests do not use a run.
5. **Database**: `supabase/migrations/20261221000000_genesis_packs.sql`. Three tables and seven functions, reachable only with the service-role key. Not applied anywhere yet.

## Setup the owner does (never paste these values in chat)

| Where | Name | What it is |
|---|---|---|
| Netlify | `SUPABASE_URL` | Project URL, `https://xxxx.supabase.co` |
| Netlify | `SUPABASE_SERVICE_ROLE_KEY` | Supabase secret/service-role key |
| Netlify | `SQUARE_ACCESS_TOKEN` | Square access token (create payment links, read orders) |
| Netlify | `SQUARE_LOCATION_ID` | Square location for the sale |
| Netlify | `SQUARE_WEBHOOK_SIGNATURE_KEY` | From the Square webhook subscription |
| Netlify | `SQUARE_WEBHOOK_URL` | Exactly `https://obmworld.org/.netlify/functions/pack-webhook` |
| Netlify | `RESEND_API_KEY` | Resend API key |
| Netlify | `GENESIS_PACK_FROM` | Sender on a Resend-verified domain, e.g. `OBM GENESIS <genesis@yourdomain>` |
| Netlify | `GENESIS_PACKS_ENABLED` | `1` turns sales on. Leave unset until go-live |
| Netlify (optional) | `GENESIS_DAILY_RUN_CAP` | Whole-site runs per day for packs (default 300) |
| Netlify (optional) | `GENESIS_PACK_REPLY_TO` | Reply-to address for the code email |
| Netlify (optional) | `SQUARE_ENVIRONMENT` | `sandbox` while testing |
| Square | Webhook subscription | URL above; events `payment.created`, `payment.updated`, `refund.created`, `refund.updated` |
| Supabase | Run the migration once | In the project chosen for this |

Use Square production values (`SQUARE_ENVIRONMENT=production`) only in the Production context; branch deploys use sandbox values. Never put variable values in code or docs: Netlify's secrets scan fails the build if a value appears in the repo (`SECRETS_SCAN_OMIT_KEYS` in Netlify is the fix for short non-secret values).

Existing variables stay required: `OPENAI_API_KEY`, `GENESIS_ACCESS_TOKEN`, `GENESIS_EXTREME_SIGNING_KEY`, `GENESIS_EXTREME_MODEL`.

## Limitations (honest list)

- **Rotating `GENESIS_EXTREME_SIGNING_KEY` invalidates every pack code** (codes and their stored hashes are keyed with it). Do not rotate it while packs are outstanding.
- Codes are bearer secrets; anyone who has one can spend its runs. No per-device binding.
- There is no per-IP rate limit. The global daily cap protects spending but one heavy user could use up the day's capacity for everyone. Set a hard spending limit at OpenAI too.
- Anyone can ask the site for a Square checkout link; unpaid orders cost nothing but are not rate limited.
- The email is typed by the buyer. A typo means the code goes to the wrong address; the owner can look up the payment and re-send manually (no admin tool exists yet).
- Used runs are not recovered by a refund. Runs are not time-limited.
- The Square token needs permission to create payment links and read orders; Square's error message says if one is missing.
- Terms, refund policy and privacy wording are published at `/genesis/terms/` and approved by the owner, but not lawyer-reviewed. The database stores the buyer email, the payment id and run counts.
- If the first AI pass fails, the run is returned at most twice per code; a third failure counts as used.
- The function does not log why OpenAI rejected a request, so a bad model name or key shows only as "AI provider rejected this stage". Check `GENESIS_EXTREME_MODEL` (retype it; masked values are hard to read) and the key's permissions and limit first.
- After a refused (refunded) code the page can still show the previous "Runs left" line.
- This file is not legal or tax advice.

## Tests

`netlify/tests/packs.test.js` (12 tests): codes, signatures, checkout, webhook (forgery, duplicate, donation, wrong price, failed email, refunds), full metered run, replay, wrong code, no runs, daily cap, refund limit, retry, secret leakage, owner path unchanged.

Database tests run the real migration on a throwaway local Postgres:

```
PACKS_TEST_PSQL="psql -h /tmp/pgtest -p 54329 -U pgtest -d packs_test" node --test netlify/tests/packs.test.js
```

Without `PACKS_TEST_PSQL` the database-backed tests are skipped, not passed.

## Go-live checklist (completed December 21, 2026; kept as the record and for any future environment)

1. Apply the migration in the chosen Supabase project; set the Netlify variables above.
2. Square sandbox end-to-end: buy, receive email, run, refund.
3. Remove the two temporary "Preview check" diagnostics in `extreme.js`.
4. Set a hard monthly limit at OpenAI. Decide the daily cap.
5. Owner reviews the draft terms/refund wording shown in Settings and the code email.
6. Small real purchase by the owner, then a refund test.
7. Merge to `main`, confirm the production build in Netlify, then set `GENESIS_PACKS_ENABLED=1`.
