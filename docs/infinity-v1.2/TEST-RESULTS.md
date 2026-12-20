# Test results

Run on the local branch `infinity-v1.2-dev`, Node 22, Chrome (headless) via Playwright, against the real 188,631-record catalog.

## Automated
| Suite | Result |
|---|---|
| V1.1 `node --test site/infinity/*.test.js` | **13 / 13 pass** (same as baseline) |
| V1.2 `node --test site/infinity/v1.2/tests/*.test.js` | **46 / 46 pass** |
| V1.2 browser checks `tests/ui_check.py` (desktop 1280×900 and mobile 390×844) | **56 / 56 pass** |
| V1.1 files vs recorded SHA-256 | **identical** |
| Production files (`harvest.yml`, home page, thank-you page, V1.1 files) vs `main` | **identical** |

### What the V1.2 node tests prove
- Taxonomy: unique ids, valid relationships, valid prerequisites, every school exists in the manifest.
- DeepFusion: the brief's water example includes chemistry, physics, environment, mechanical engineering, materials and trades in both the plan and the searched fields; every field has a reason; deterministic; unknown goals fall back to exact words.
- **Search correctness on the full catalog (5 goals):** the text and row prefilters never reject a record V1.1's ranker accepts; the index never skips a file that holds an accepted record; the Python-built index is read correctly by JavaScript; a stale index is ignored.
- **Worker equals brute force:** for two goals the worker's top 18 results are identical to scanning every record with V1.1's `rank`/`collect`/`select`, with the index on and off.
- Failure handling: a missing catalog file fails the whole search with no partial result; row-count mismatches are reported; a missing index is not an error.
- Roadmap stages, hours (never invented), prerequisites, explanations, video never labelled audio.
- Map: deterministic, in bounds, no overlapping fields, escaped text, keyboard attributes.
- Audio: chunking loses no words, VTT/SRT parsing, key terms, controller order/pause/stop/error handling with a simulated speech engine.
- Discovery: all six water disciplines, tiers present, zero "validated", experiments never invite drinking, no invented links, honest fallback for unknown problems.
- Registry: MindFusion and GENESIS planned and non-functional.

### What the browser checks cover (desktop and mobile)
Page is noindex; planned modules labelled; search completes over all 188,631 records; Discovery shows safety, tiers, evidence needed and the no-validation notice; roadmap items show source, prerequisite and reason; links are https with `noopener`; map branch opens from the keyboard and keeps focus; transcript analysis works; tab arrow keys; save, export (`kf-plan-v1`), reload persistence; V1.1 storage untouched; repeat search served from cache; no horizontal overflow; no console or page errors; the V1.1 page still generates a roadmap and stays indexable.

## Performance (Node, this workspace, full catalog)
| Goal | V1.1 method | V1.2 plain scan | V1.2 worker |
|---|---|---|---|
| Clean water without electricity | about 2.1 s | about 21.9 s | about 6.9 s |
| Solar-powered home | about 2.8 s | about 22.9 s | about 8.0 s |
| Nonviolence and community conflict | about 2.9 s | about 20.1 s | about 4.9 s |

V1.2 is roughly 3× faster than a plain scan of the same query but slower than V1.1, because it searches many more fields (see KNOWN-LIMITATIONS 1–2). Rare-term searches are fast (for example "beekeeping": 1 of 38 files, under 0.1 s). Repeat searches come from the cache.

## Manual review (screenshots)
Desktop and mobile layouts of Discovery, Roadmap, Map and Audio were inspected. The knowledge map was decluttered after the first review (strongest 12 links only). Not covered: real phones, Safari, Firefox, screen-reader use, and listening to real speech output. See KNOWN-LIMITATIONS 7 and 12.
