# OBM University — GENESIS V3.0 Extreme Intelligence
## Additive review handoff (V1.2.2 University + V2.0 GENESIS baseline)

**Do not deploy, merge, push or make paid API calls without Calvin's approval.**
This package is a source delta, NOT a replacement University site. It contains
no course data, no harvest workflow, no index builder, and no credentials.
All original 188,631 catalog records from the supplied snapshot were retained
byte for byte during staging; the production catalog may have increased since.

## Apply to the current repository
1. Start a fresh development branch based on current main; verify V1.2.2 audit
   fixes and automatic harvesting are present. If GENESIS V2.0 integration is
   already merged, use the included delta as an upgrade; otherwise it includes
   the original V2 bridge additions as well.
2. Review and merge paths under site/ relative to repository root. Files already
   present may have newer changes; reconcile rather than blindly overwrite.
   Keep site/data/, V1.1, the catalog gate, automatic harvesting, and the Fast
   search worker unchanged. The shared bridge copies must remain identical.
3. Copy netlify/functions/extreme.js and netlify/lib/extreme-core.js into the
   correct functions directory structure. This new server function uses a
   relative require of ../lib/extreme-core.js. The latter must be byte-identical
   to site/genesis/assets/extreme.js: shared client/server schema.
4. Inspect the existing Netlify build configuration. Keep the University's
   current build/publish settings (normally site). Ensure functions are
   deployed from netlify/functions. If using different paths, adapt imports
   and configuration so /.netlify/functions/extreme resolves on the SAME
   origin. Do not replace an existing netlify.toml or delete other functions;
   see NETLIFY-CONFIG-SNIPPET.txt. Static uploads alone do not install functions.
5. Configure owner-only test environment; see GENESIS-SETUP.md. Local mode
   needs no environment variables. Extreme mode requires API project/model,
   separate owner access code and server-only signing secret. Optional
   cited search needs the research model variable too. No costs until you
   intentionally use the configured provider; hosting charges may differ.
6. Run existing University tests and validators from actual repo layout:
   `node --test site/infinity/*.test.js site/infinity/v1.2/tests/*.test.js`
   `python tools/build_infinity_index.py --check`
   `python tools/validate_catalog.py --baseline-ref HEAD`
   Run full browser suite with its documented CHROME_PATH or Playwright setup.
   GENESIS standalone tests in separate source ZIP exercise identical client
   and server modules with mocked Responses output. Use EVALUATION.md for the
   real-model/device acceptance plan.
7. With approval, push only the development branch, privately configure
   Netlify preview, require owner access and perform the device and cost tests.
   Only after acceptance discuss merging.
8. Rollback integration code independently of catalog updates. Revert only
   GENESIS/bridge/server commits and restore prior functions configuration;
   do not restore old course catalog data. Existing archive keys stay intact.

## What's integrated
From KnowledgeFusion, generate a plan and Send to GENESIS. Its goal, discipline
and selected educational metadata transfer via one-time sessionStorage on the
same origin. If blocked use JSON export/import. Nothing autogenerates; user
chooses Local Intelligence or Extreme Intelligence. In the integrated build
Classic AI is disabled; its standalone implementation is retained separately.

The eight advanced roles execute in three AI passes: exploration (at least six
competing candidates), adversarial critique (every ID receives a verdict),
reconstruction (rejected IDs blocked from selection, stop/pivot permitted).
Optional cited web search adds a fourth request. One may revise a prior
archive record, which prefills context without sharing or launching any request.
Any AI report remains speculative until user-documented evidence review.
No scientific validation or actual superintelligence has been demonstrated.

## Production guardrails
This endpoint is intended only for access-code protected owner testing.
Before any public paid use, add individual authentication, persistent per-run
replay protection, quotas, rate limiting, enforced usage/spend limits, logging
without private data and operational monitoring, alongside expert quality
assessment. The signed continuation is memory-only and replayable by authorized
holders for 15 minutes; it is not encrypted. Do not expose the access code or
the separate server signing key. The advanced path does not silently fall back
to local output after any failure.

## Review targets
- V1/V2 storage remains; revise/export/import works, imported stage claims reset.
- Local search & learning transfer without provider credentials.
- Opt-in brief and cited search contain only disclosed fields; source links
  from provider annotations, not generated URLs. Failed citation search stops.
- Research stages strict, cancellations/failed calls add no partial discovery.
- Actual model compatibility and quality, in-flight charges, real browser/mobile
  testing, actual GitHub Actions and Netlify preview remain untested.
