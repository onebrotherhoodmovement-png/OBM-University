# Test results — V1.2.2

Run 2026-12-20 on local branch `infinity-v1.2.2-dev`, from the **full repository layout**, Node 22, Chrome 1xx via Playwright (`/usr/bin/google-chrome`), real 188,631-record catalog. **No physical devices, no real speech, no Netlify, no real GitHub Actions run.**

| Suite | Result |
|---|---|
| V1.1 `node --test site/infinity/*.test.js` | **13 / 13** |
| V1.2.2 `node --test site/infinity/v1.2/tests/*.test.js` | **122 / 122** (0 skipped) |
| V1.2.2 browser checks `tests/ui_check.py` (desktop, 390×844 phone, resilience, V1.1 page) | **97 / 97** |
| `python tools/build_infinity_index.py --check` | CHECK OK, revision `d53b1cd5…`, index digest `1adcf847…` |
| `python tools/validate_catalog.py --baseline-ref HEAD` | VALID: 188,631 records kept, 38 shards, 3,612 templates |
| Auditor's `repro-fast-index.cjs` against this repo | **PASS** (check exit 1; corrupted Fast mode fetched 38/38 files, returned the same 5 matches as default mode, with a notice) |
| Auditor's `repro-duplicate-id-loss.py` | **PASS** (validator rejects the lost shared-id record) |
| V1.1 files vs recorded SHA-256 | identical |
| Catalog shards, templates, manifest, home page, thank-you page, V1.1 files vs `main` | identical |

## What the 122 tests cover (new in V1.2.2: 52)
- **`index-integrity.test.js` (22 new):** 14 kinds of damage, each tested twice. (a) The digest is not republished: `--check` must exit 1 and the worker must reject the index, read all 38 shards and return the same URLs as default mode. (b) A matching digest is republished, so only structural validation can catch it: `--check` must still fail, and the worker must reject it or at least return identical results, never an empty success. The kinds: zeroed bitsets (the audit's case), truncated base64, invalid base64 characters, wrong bitset length, m not a power of two, m too small, wrong k per shard, wrong top-level k, omitted shard, extra shard, wrong record count, wrong format, wrong revision, one zeroed filter. Also: malformed JSON (digest published and not), wrong digest, missing digest, legacy V1.2.1 format-2 files, missing index file, a good-index control that still skips shards with identical results, and `--check` failing on a one-byte change or an edited digest.
- **`workflow.test.js` (8 new):** runs the real steps of `harvest.yml`, parsed from the file with GitHub's shell semantics, in a scratch git repo with a local bare origin (network and real repo never touched). Success: +1 record committed, revision and index pass `--check`, validator passes. Core build crashes after deleting shards (exit 1 behind `| tee`): job fails at that step, no later step runs, origin unchanged. Control showing the old no-pipefail behavior would have masked it. Builder exits 0 but writes a truncated shard: validator blocks. Builder exits 0 but drops records: validator blocks. Index step exits 1: new record is committed without stale revision or index. Index fails its own `--check`: same. Workflow has the concurrency lock, explicit bash, no cancel-in-progress, schedule and manual dispatch preserved.
- **`validator.test.js` (10 new) and one more workflow scenario:** intact baseline passes; a valid appended record passes; replacing one of two shared-id records with a unique one fails; dropping one duplicate and adding a unique record fails; dropping one occurrence fails; changing a URL fails; swapping ids fails; removing a URL fails; duplicating a record fails; a builder that silently replaces a shared-id record leaves origin unchanged.
- Everything from V1.2.1 still passes (same-count edit scenario, credentials across all 3,612 templates, audio with a simulated engine, saved plans, cancel and retry, worker equals brute-force V1.1 results).

## Auditor findings addressed
| Audit finding | Result |
|---|---|
| 78/80 first run on the site ZIP alone (two tests need `tools/`) | Those tests now skip with a message when `tools/` is absent; with the full layout nothing is skipped |
| Browser script hard-coded `/usr/bin/google-chrome` | `CHROME_PATH` / `USE_PLAYWRIGHT_CHROMIUM=1` supported. The Playwright-Chromium path was **not run** (not installed here) |

## Measurements (unchanged from V1.2.1; not re-measured on devices)
Default search reads and SHA-256-checks about 72 MB: about 7–8.5 s in this workspace against 2–3 s for V1.1's method. No memory reduction was demonstrated (peak about 190 MB either way). Index verification adds one 0.5 MB download only in Fast mode.

## Not tested
Physical Android and iOS; Safari, Firefox, Edge; real speech; screen readers; a full uncached search on a slow real connection; a real GitHub Actions run (only local simulation of its steps); a Netlify preview. See `DEVICE-TEST-CHECKLIST.md`.
