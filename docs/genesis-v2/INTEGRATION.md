# OBM GENESIS V2.0 | Powered by MindFusion
## University integration handoff for separate branch review

**Do not deploy or merge without Calvin's explicit approval.** This is an additive
integration based on the uploaded OBM INFINITY V1.2.2 site snapshot and OBM GENESIS
V1.0. No hosted site, Git branch, catalog or workflow has been modified.

## Architecture
OBM University catalog → OBM INFINITY KnowledgeFusion plan → MindFusion (inside
GENESIS) → five GENESIS engines → locally saved proposal and evidence review.

- A versioned, size-bounded `kf-plan-v1` JSON schema connects both apps. Both
  copies of the bridge must be identical. A same-origin, one-time sessionStorage
  transfer preserves the plan context; manual JSON export/import is the fallback.
- MindFusion is deterministic local reasoning using hand-authored interdisciplinary
  lenses, goal, selected learning references, constraints, observations, assumptions
  and success criteria. It does not read full course content, transcribe audio,
  train a model, run experiments or independently prove discoveries.
- Existing five GENESIS engines and evidence stage checks are preserved. Existing
  origin archives retain their storage key. Backups imported on another origin
  restore records with speculative status; attestations require renewed review.
- Local mode is free and requires no paid API. The combined build disables the
  optional server AI mode. The standalone GENESIS package preserves the existing
  optional protected server function (separate configuration and costs).

## Integrate safely with continuously updated University
1. Create a fresh development branch from the audited, latest repository main.
   Confirm the V1.2.2 audit fixes are present. Do not work directly on main.
2. Inspect the included 13-file site delta. Merge the five changed existing
   files against the actual repository; do not blindly overwrite newer changes.
   Copy the eight newly added files. Paths are relative to repo root.
3. Keep all current site/data files, the existing course catalog, V1.1, index
   builders, catalog validator, and automated harvesting workflow unchanged.
   Do not replace the live catalog with the preview ZIP's snapshot. If the repo
   is newer, run tests against the newer catalog and resolve conflicts.
4. Run original University Node tests and new bridge regression:
   `node --test site/infinity/*.test.js site/infinity/v1.2/tests/*.test.js`.
   Run original catalog tools:
   `python tools/build_infinity_index.py --check` and
   `python tools/validate_catalog.py --baseline-ref HEAD`.
   Run the full real-browser UI suite using the repository's documented
   Chrome/Playwright setup. The standalone GENESIS tests are in its separate ZIP.
5. Only with approval, push the development branch and use a Netlify branch
   preview. Verify the device checklist below before discussing merge.
6. Rollback: revert only this integration delta (or redeploy the prior approved
   release); preserve any catalog updates made after the original snapshot.

## Device acceptance checklist
- Existing University homepage, courses and V1.1 remain operational; V1.2.2
  default and Fast search, audio metadata, catalog counts, save/export work.
- Generate a plan; press Send to GENESIS; confirm the goal, disciplines,
  references and constraints are prefilled; no auto-submission.
- Initiate local research and inspect MindFusion's assumptions, pairings,
  alternatives and evidence gaps, followed by all five original GENESIS stages.
- Confirm results stay speculative and archive saves. Reopen archive after
  reload. Export JSON and import into another browser; stage claims reset.
- Test standalone manual plan import; invalid/oversize input should be rejected.
- Test storage blocked/full, browser Back, refreshing transfer page, narrow
  Android and iOS layout, keyboard navigation, reduced motion and screen reader.
- Test fresh automated harvest and index gate in an actual workflow preview.
- Never treat a learning listing or generated idea as independent validation.

The full-site ZIP is a static preview snapshot only. Keep the active GitHub /
Netlify pipeline as the production source of truth.
