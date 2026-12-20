# Correction changelog — V1.2.1 → V1.2.2

Local branch `infinity-v1.2.2-dev` (on top of V1.2.1). Nothing pushed, merged or deployed. Responds to the independent audit handoff dated 2026-12-20.

## Audit P0 #1 — silent false negative in Fast mode (fixed)
**Reproduced first:** the audit's `repro-fast-index.cjs` showed `--check` exiting 0 on an index with all-zero filters, and Fast mode then fetching 0 of 38 files and returning no results with no warning. Both confirmed against V1.2.1, both fixed.
- **`--check` regenerates the whole expected index** from the catalog (it is deterministic) and compares it **byte-for-byte** with the file on disk, then compares the revision file (including the index digest). A damaged index of any kind now fails.
- **The revision file publishes `index: {sha256, bytes}`** for the exact index bytes. The catalog revision hash itself is unchanged (still a hash of the catalog only), so there is no circular hash.
- **The browser verifies the index bytes against that digest before parsing them.** Missing or mismatched digest, wrong length or invalid JSON: index rejected, notice shown, every catalog file read.
- **Strict structural validation** even when the digest matches (defence in depth): format 3; matching revision; k = 5; the shard list equal to the manifest's (no missing or extra); record counts equal; filter size a power of two ≥ 8192; strict base64; exact byte length m/8; no empty filter for a non-empty shard.
- **Schema migration:** both files are now format 3. V1.2.1's format-2 files are rejected by V1.2.2 (tested), so a half-updated deployment falls back to full search instead of trusting an old index.
- **Fast mode stays off by default** and its on-screen wording is unchanged. Fast mode is only offered with a verified revision.
- **Not solved (stated, not hidden):** a catalog file edited on the server *without* republishing the revision cannot be detected if Fast mode skips it, and a result cache can be stale for up to 6 hours. A checksum protects against accidents, not against someone who can change both the data and the revision file. Publication of data + revision + index is atomic only because the harvest workflow commits them together. If you cannot rely on that, leave Fast mode unused: it is already off unless a person ticks it.

## Audit P0 #2 — harvest workflow could publish bad data (fixed)
- **Explicit `shell: bash`** (`-eo pipefail`) for every step, `set -euo pipefail` in the catalog and commit steps, and `"$GITHUB_STEP_SUMMARY"` quoted. A failing `build_catalog.py` behind `| tee` now fails the job; the index and commit steps never run.
- **New `tools/validate_catalog.py`** runs after the build and before anything else: manifest and templates readable; every shard valid JSON with the manifest's row count; totals match; required fields; https URLs; template references in range; no shard file the manifest does not list; and against `HEAD`: no catalog shrink, **no existing record id missing**, no growth in duplicate ids or records without a URL.
- The index/revision step runs **only after** the catalog is built and validated. If it fails, the two stale files are deleted and the validated catalog is still committed (unchanged behavior from V1.2.1).
- **`concurrency: harvest-catalog`, `cancel-in-progress: false`**: scheduled and manual runs queue instead of racing. A push rejected because `main` moved fails the job and publishes nothing; the next run retries.
- Weekly schedule and manual dispatch are unchanged. `build_catalog.py` and the harvesters are unchanged.
- Two facts found while building this: the current catalog has **8 pre-existing duplicate ids** and **1 record with no URL** (OBM's own pilot course). The validator tolerates exactly the existing numbers and fails if they grow. Also, `build_catalog.py` deletes every `c*.json` file, which includes `catalog-revision.json`; this is harmless (it is rebuilt right after) and in fact removes a stale revision on any failed run.

## Final audit — distinct records sharing an id (fixed, same V1.2.2 label)
The final audit showed `validate_catalog.py` compared only the *set* of ids, so replacing one of two distinct records that share an id (the catalog has 8 such pairs, with different freeCodeCamp URLs) kept the count and passed. Now every baseline **(id, exact url) pair must survive with its multiplicity**; any missing or URL-changed record fails the validator, which fails the job before any commit. The existing URL-less pilot record is still allowed, but the number of URL-less records and of duplicate ids may not grow. Intended removals or URL corrections need a separate reviewed migration, not the automatic harvest. No catalog byte changed. The fix touches only `tools/validate_catalog.py` and tests, so **no new version suffix** was needed: the site code is identical to the previous V1.2.2 package. Verified with the auditor's `repro-duplicate-id-loss.py` (PASS), 10 validator tests and one workflow scenario (no commit).

## Audit P1
- `ui_check.py` no longer hard-codes Chrome: set `CHROME_PATH`, or `USE_PLAYWRIGHT_CHROMIUM=1` to use Playwright's own Chromium (that path could not be run here because Chromium is not installed in this workspace). `NO_SANDBOX=0` disables the root-container flag.
- Tests that need the repository's `tools/` folder now **skip with a clear reason** instead of failing when run from the static-site ZIP alone.
- Labels now read V1.2.2 (page banner, export generator string). The page remains `noindex` and unlinked from the home page; this is intentional until promotion.
- Unchanged and still stated in the product: audio support covers catalog audio metadata, computer-voice narration and pasted transcripts (no auto-transcription of provider audio); MindFusion and GENESIS are planned stubs; knowledge connections are a hand-built taxonomy, labeled as hypotheses, not validated findings.

## Unchanged
75 baseline website files, all catalog shards and templates (188,631 records), V1.1, branding, weekly harvest schedule.
