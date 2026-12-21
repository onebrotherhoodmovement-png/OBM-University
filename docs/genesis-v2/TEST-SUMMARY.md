# V2.0 integration verification (local)
- University/INFINITY V1.1 + V1.2.2 and bridge: 138/138 Node tests passed, no skips.
- GENESIS: 17/17 Node tests passed, including original engine tests, new MindFusion and simulated-DOM checks. The combined 20-test run also includes the three bridge tests already counted in the 138. Total 155 distinct passing tests.
- Catalog validator: 188,631 records retained across 38 shards; 3,612 templates; eight pre-existing duplicate IDs. All catalog files byte-identical to the supplied baseline.
- Deterministic index check passed.
- Entire University snapshot: 104 baseline files, 99 byte-identical, five changed, no removed, eight added. Changes restricted to GENESIS additions and KnowledgeFusion integration UI/registry/tests. Existing GENESIS engine and optional server function byte-identical in the standalone release.
- Static HTML: unique IDs and local referenced scripts/styles checked in the two GENESIS and KnowledgeFusion pages.
- Existing audit tooling and harvest workflow used in the isolated full-layout test run; the delta does not ship or overwrite them. Workflow cases run locally in scratch Git repositories. No hosted GitHub Actions run.
- ZIP integrity and per-file byte matching against staging checked locally.
- No real browser, physical device, real speech, live AI credentials, Netlify preview, production deployment or actual GitHub Actions run was tested. Complete the device checklist and test in the current repository before release.
