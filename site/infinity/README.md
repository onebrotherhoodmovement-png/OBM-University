# OBM INFINITY / KnowledgeFusion pilot
- Open `site/infinity/` from OBM University. No build step, no API keys, no new dependencies.
- Searches the same `site/data/manifest.json`, templates and catalog shards used by the university. A worker streams three shards at a time and retains bounded top candidates per school.
- Existing GitHub Actions harvest and Netlify publish directory are unchanged. For each search, the catalog manifest and files are requested fresh. If a shard fails the search reports failure rather than presenting incomplete results.
- Results are a deterministic lexical relevance-based suggestion, not AI reasoning, verified prerequisites, accreditation or a scientific conclusion. Audio-specific filtering only selects explicit audio-related metadata; video lectures are not relabeled as audio. Use all formats or lesson/lecture mode for broader results.
- Save and export roadmaps locally. This does not modify My Learning or sync across devices.
- Future phases: integrated progress tracking, AI-assisted curriculum sequencing, GENESIS research lab, authenticated MindFusion collaboration with consent and attribution. These are not shipped in this pilot.
- Test: `node --test site/infinity/engine.test.js` from repository root.
- Development branch intended for review; do not merge to production until the preview is manually tested.
