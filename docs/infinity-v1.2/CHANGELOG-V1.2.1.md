# Correction changelog — V1.2 → V1.2.1

Branch `infinity-v1.2-dev` (local; nothing pushed, merged or deployed). Base `main` at `6bb84c4`. V1.1 files unchanged (checksums in `V1.1-CHECKSUMS.txt`).

## Status against the audit
| # | Requirement | Status |
|---|---|---|
| 1 | Content-based SHA-256 fingerprints | **Done and tested** |
| 1 | Shards and templates in revision tracking | **Done** (manifest, templates and all 38 shards) |
| 1 | Cache invalidated when content changes | **Done.** Cache is keyed to the SHA-256 revision; only fully verified results are stored; a detected mismatch clears the cache |
| 1 | Reject stale/invalid index, fall back safely | **Done** for the default mode. **Fast mode** (opt-in) has a documented residual risk, see below |
| 1 | Harvesting keeps the index in sync | **Done** (one new `harvest.yml` step on this branch; never blocks harvesting; failure deletes stale files) |
| 1 | Same-count regression tests | **Done** (14 tests) |
| 2 | Credential-cost transparency | **Done and tested** against all 3,612 catalog templates |
| 3 | Audio reliability | **Code hardened and tested with simulated speech. NOT tested on physical Android, iOS or desktop speakers** (see DEVICE-TEST-CHECKLIST.md) |
| 4 | Mobile optimization | **Partly.** Emulated phone viewport, throttled network, interrupted downloads and cancellation tested. **No physical devices.** Memory reduction not demonstrated (see limitations) |
| 5 | Saved roadmap integrity | **Done and tested** |
| 6 | Deployment safeguards | **Done**; all regression suites re-run |

## 1. Search index and cache invalidation
- **Cause:** V1.2's fingerprint was file names plus record counts, so an in-place edit that keeps the count left a stale index that said a word was absent.
- `catalog-revision.json` (new) holds the SHA-256 of `manifest.json`, `templates.json` and every shard, plus a combined revision. `infinity-index.json` is bound to that revision (format 2). The old count-based format is rejected.
- **Every catalog file the browser reads is hashed and compared.** A mismatch means the catalog differs from what was published: index and cache are not trusted and the search uses the real file content. The audit's scenario (one title replaced, same count) now returns the edited record in the default mode.
- **Default mode reads and verifies every file.** The index is used only in **Fast mode**, an opt-in checkbox. In Fast mode, if any file that is read fails verification, the search restarts without the index.
- The revision file is checked three ways: it lists exactly the manifest's files and counts, its manifest hash matches the live manifest, and its combined hash recomputes correctly (tamper check).
- Results are cached only when every file was verified against the published revision. A missing or invalid revision disables the index and the cache entirely.
- `tools/build_infinity_index.py` now writes both files atomically, deletes stale outputs before rebuilding, and has `--check` (exit 1 when out of date).
- `.github/workflows/harvest.yml`: **one step added** after "Merge, de-duplicate, validate, shard": rebuild and `--check`; on any failure it deletes the two files so the site safely falls back. Existing steps are unchanged. This is the only change to a production-path file and it exists only on the dev branch.
- Downloads are retried twice before a search fails; a failed search never leaves a partial result.

## 2. Certificate cost transparency (`kf-credentials.js`)
Every roadmap item now shows: Free to learn (or "Learning cost not confirmed"); a credential label; the provider's own credential wording; how OBM verified it (course page reviewed / provider policy reviewed, not each page / pilot); the review date; the provider policy link (https only); and what you must do to earn it. A certificate is called **free** only when the catalog says `credentialCost: free`. It is called **confirmed** only when OBM verified the course page. Paid, free-plus-paid, varies, unknown and missing values are never softened. The export file carries the same information.

## 3. Audio
- Pause now stops at the current sentence and Play resumes from it (native pause/resume is unreliable on Android and iOS; the old Chrome keep-alive trick is removed).
- A watchdog moves past a sentence whose end event never arrives; blocked or unavailable speech shows a clear message; a missing voice falls back to the default; "no voices" gets an explanatory note; voice and speed are remembered.
- "Test my device's voice" button.
- The Audio tab separates **audio lessons the catalog identifies as audio** from **plan narration (a computer voice reading text, not a lesson)**. Video is still never labeled audio. Transcript analysis is unchanged and still local-only.

## 4. Mobile
- Phones and small devices read one catalog file at a time; progress shows files and MB checked; Cancel terminates the worker immediately.
- Knowledge map: on phones labels are larger, only one branch opens at a time, and the text outline comes first. Touch targets are at least 44 px.
- Tested in an emulated phone: cancel under 1 second (also on a throttled link), dropped downloads retried, persistent failure shows an error and no partial result.

## 5. Saved plans
Saved plans store goal, mode, experience level, format, roadmap size and the catalog revision. Opening one restores all of those controls and shows the plan exactly as saved without searching. If the catalog has changed, it says so and offers "Update with current catalog", which re-runs with the same settings. The same goal with different settings is kept as a separate plan. Saved data is validated on load (bad entries and unsafe links are dropped). Plans from the earlier V1.2 build open with a note that settings were not recorded. V1.1 storage is untouched. JSON export now includes settings and the catalog revision.

## 6. Unchanged
V1.1 files, catalog data, home page, donation and thank-you pages, branding, and the explicit hypothesis / reference / validated separation (the page still states that nothing is validated by OBM).
