# Test results — V1.2.1

Run on local branch `infinity-v1.2-dev`, Node 22, headless Chrome via Playwright, against the real 188,631-record catalog. **No physical devices.**

## Automated results
| Suite | Result |
|---|---|
| V1.1 `node --test site/infinity/*.test.js` | **13 / 13 pass** (unchanged from baseline) |
| V1.2.1 `node --test site/infinity/v1.2/tests/*.test.js` | **67 / 67 pass** |
| V1.2.1 browser checks `tests/ui_check.py` (desktop 1280×900, phone 390×844, resilience) | **97 / 97 pass** |
| `python tools/build_infinity_index.py --check` | OK (revision `d53b1cd54d226fe9…`) |
| V1.1 files vs recorded SHA-256 | **identical** |
| Home page, donation and thank-you pages, V1.1 page/engine/worker, all catalog shards, templates, manifest vs `main` | **identical** |
| Only existing file changed | `.github/workflows/harvest.yml` (+5 lines: index rebuild step) |

Total automated: 80 Node tests + 97 browser checks.

## New regression coverage (by audit priority)
**1. Index and cache (`integrity.test.js`, 14 tests)**
- Audit scenario: one title replaced in a shard, same record count, same file names. Default mode finds it; the mismatching file is named; revision, index and cache are not trusted.
- Fast mode: a changed file that gets read restarts the search without the index and still finds the edit.
- Missing revision file; revision for a different manifest; tampered revision; index built for another revision; old count-based index format; same-size edit to `templates.json` — each is rejected and the search stays correct.
- Cache key changes with the revision; `loadSignature` returns no signature (so nothing is cached) for an edited manifest or a missing revision.
- `build_infinity_index.py --check` passes on current data, **fails after a same-count edit**, and passes again after a rebuild; after a rebuild Fast mode finds the edited title.
- Dropped downloads are retried; a persistent failure returns an error with no partial result.
- Also in `search.test.js`/`worker.test.js` on the full catalog: prefilters and Bloom index never drop an accepted record; the worker's top results equal a brute-force V1.1 scan.
- Simulated harvest step (shell commands on a copy of the data): after an in-place edit the step brings the revision back in sync; with a corrupt shard it removes the stale files.

**2. Certificates (`credentials.test.js`, 4 tests):** all 3,612 catalog templates get a label that never says "free" unless `credentialCost` is `free`, never says "confirmed" unless OBM verified the course page, and describes paid, mixed, varies, unknown, none and missing values correctly; policy links must be https; export carries cost data. Browser checks confirm every roadmap item shows learning cost, certificate status and verification.

**3. Audio (`modules.test.js`, simulated speech engine):** order and progress; pause stops at the sentence and play resumes from it; stale utterances cannot advance the queue; skip and speed; voice choice and fallback when a voice disappears; no voices installed; blocked/unavailable speech shows a message; a missing end event is skipped by the watchdog; unsupported browser; transcript parsing and local analysis. Browser checks confirm narration is labeled separately from audio lessons and that starting speech never fails silently. **Real audio output was not heard.**

**4. Mobile (browser, emulated 390×844 touch viewport):** cancel re-enables the form in under 1 second and leaves no results, also on a throttled 6 Mbit/s link; progress counts files and MB; a dropped download is retried and the search completes; a persistent failure shows an error and no partial plan; one map branch at a time; no horizontal overflow.

**5. Saved plans (browser):** non-default level, format and size are saved; after a reload and after changing every control, Open restores goal, level, format, size and mode, shows the saved plan without searching, states its settings, and offers "Update with current catalog"; corrupt or hostile saved entries are dropped and cannot inject markup; export contains settings, catalog revision and cost data and is valid JSON; V1.1 storage key untouched.

## Measurements (Node, this workspace, full catalog)
| Goal | V1.1 method | V1.2.1 worker (verifies all 38 files + templates) |
|---|---|---|
| Clean water without electricity | about 2.1 s | about 7–8.5 s, 72 MB read and SHA-256 checked |
| Solar-powered home | about 2.8 s | about 8.5 s |
Peak memory: about 190 MB for both one-at-a-time and four-at-a-time reads; no reduction was demonstrated.

## Not tested
Physical Android and iOS devices; Safari, Firefox, Edge; real speech output; screen readers; a full uncached search on a slow real connection; a real GitHub Actions run of the harvest step; a Netlify deployment. See `DEVICE-TEST-CHECKLIST.md` and `KNOWN-LIMITATIONS.md`.
