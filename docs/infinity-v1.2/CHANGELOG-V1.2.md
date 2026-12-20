# Development changelog — KnowledgeFusion V1.2 "The Intelligence Expansion"

Base: `main` at `6bb84c4` (matched `origin/main` after `git fetch`). Branch: `infinity-v1.2-dev` (local only). V1.1 files unchanged (SHA-256 in `V1.1-CHECKSUMS.txt`).

## Added
- **DeepFusion Engine** (`kf-deepfusion.js`, `kf-taxonomy.js`): 36 fields, 95 typed relationships (foundation, application, shared principle, complement, contrast). Detects constraints ("without electricity", low cost, remote, safety-critical), activates connected fields with diminishing returns, adds Safety and Risk for hazardous topics, finds missing foundations, and builds a query V1.1's ranking engine can run. Falls back to exact words when no field is recognized.
- **Intelligent Roadmap Engine** (`kf-roadmap.js`): five stages (Foundations, Intermediate, Advanced, Practical application, Interdisciplinary). Each item shows its source, stated time only, a prerequisite note and a "Recommended because…" explanation, plus why it sits in its stage.
- **Knowledge Mapping Engine** (`kf-map.js`): interactive SVG map, keyboard-operable, branches open to show key concepts, strongest 12 cross-field links drawn, full text outline alongside.
- **Audio Intelligence Engine** (`kf-audio.js`): reliable browser read-aloud (sentence chunks, voice wait, Chrome keep-alive, progress, skip, speed); learner-supplied transcripts (paste, .txt, .srt, .vtt) analysed on the device for key terms and fields; audio shown only where the catalog says audio; optional provider `transcriptUrl` field supported.
- **Discovery Engine** (`kf-discovery.js`, `kf-packs.js`): questions, ideas, low-risk experiments, evidence gaps, feasibility and safety for a problem. Every idea carries a tier: educational suggestion, speculative hypothesis, or established reference to verify. A banner states nothing is validated by OBM. Four curated packs plus a general framework.
- **Search layer** (`kf-search.js`, `kf-worker.js`, `kf-cache.js`, `tools/build_infinity_index.py`): exact text and row prefilters, optional per-file Bloom index (ignored when stale), adaptive concurrency, IndexedDB result cache keyed to the catalog, results up to 24 items.
- **Extension points** (`kf-registry.js`): MindFusion and GENESIS registered as `planned` only, versioned export `kf-plan-v1`.
- **Page** (`index.html`, `kf.css`, `kf-app.js`): midnight blue and silver, Learn / Explore modes, tabs, save/export, planned-modules panel, `noindex`.

## Unchanged on purpose
V1.1 page, engine, worker, tests, catalog data, `harvest.yml`, home page, donation pages.

## Decisions worth knowing
- V1.2 is additive at `/infinity/v1.2/` so V1.1 keeps serving visitors and rollback is trivial.
- V1.2 reuses V1.1's `engine.js` unmodified, so eligibility, free-access and audio rules cannot drift.
- Plans save under a new storage key so V1.1 saved roadmaps are never read or overwritten.

## Fixed during development
- Raw-text prefilter could miss words next to JSON escapes such as `\n`; escapes are now normalised before matching (tested against the full catalog).
- Over-linked fields (statistics, agriculture) were over-weighted; activation now uses diminishing returns and direction (a learner of a field needs its foundations more than the fields built on it).
- "No electricity" now boosts physics, mechanical engineering, materials and trades so all six disciplines in the brief's water example are searched.
