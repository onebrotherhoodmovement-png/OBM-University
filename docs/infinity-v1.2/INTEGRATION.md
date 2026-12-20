# OBM INFINITY KnowledgeFusion V1.2.2 — GitHub and Netlify integration

Status: **V1.2.2 review build. Nothing has been pushed, merged or deployed.** V1.2.2 lives on the local branch `infinity-v1.2.2-dev` (built on `infinity-v1.2-dev`), created from `main` at commit `6bb84c4`. The production branch and V1.1 are untouched.

## What is in the change
| Path | What |
|---|---|
| `site/infinity/v1.2/` | The whole V1.2 app (page, CSS, modules, tests) |
| `site/data/catalog-revision.json` | SHA-256 of the manifest, templates and every catalog file (about 5 KB) |
| `site/data/infinity-index.json` | Optional Fast-mode search index (about 0.5 MB), bound to that revision |
| `tools/build_infinity_index.py` | Builds that index from the catalog |
| `docs/infinity-v1.2/` | These documents |

One existing file is modified: `.github/workflows/harvest.yml` gains one step (below). Everything else is new. V1.2 loads V1.1's `site/infinity/engine.js` as is, so ranking, free-access rules and audio evidence stay identical. V1.1 stays at `/infinity/`. V1.2 is served for review at `/infinity/v1.2/` and is `noindex` until you promote it.

## Option A: review it on a Netlify preview (recommended first step)
1. Unzip `obm-infinity-v1.2-site.zip` into a new folder. It is the complete `site/` folder.
2. In Netlify, drag that folder onto **Sites → Add new site → Deploy manually** (or use Netlify Drop). This makes a separate throwaway site. It does not touch obmworld.org.
3. Open `https://<that-site>.netlify.app/infinity/v1.2/`.

## Option B: push the branch and use a deploy preview
1. Apply the patch to a fresh clone of `main`: `git clone https://github.com/onebrotherhoodmovement-png/OBM-University && cd OBM-University && git checkout -b infinity-v1.2.2-dev && git am < infinity-v1.2.2.patch` (the patch contains three commits: V1.2, V1.2.1 and V1.2.2)
   (or copy the files in the source ZIP into a clone).
2. `git push -u origin infinity-v1.2-dev`.
3. Netlify builds branch deploys only if branch deploys are enabled for the project. Production publishes from `main`, so this branch does not go live by itself. Check **Site configuration → Build & deploy → Branches and deploy contexts** first.
4. Open a pull request into `main` for review. **Do not merge until you approve.**

## Promoting V1.2 to production (only after approval)
Nothing below is done yet.
1. Merge the pull request into `main`. Netlify deploys `/infinity/v1.2/` to obmworld.org. V1.1 at `/infinity/` keeps working.
2. To make V1.2 the main KnowledgeFusion page, in a separate follow-up change either (a) link to `/infinity/v1.2/` from the site, or (b) move the V1.2 page to `/infinity/` after changing its relative paths (`../../` → `../`, `../engine.js` → `engine.js`) and removing the `noindex` tag. Keep V1.1 files in `site/infinity/v1.1/` so rollback stays one step.
3. Remove `<meta name="robots" content="noindex,nofollow">` from the V1.2 page when you want search engines to find it.

## Automatic harvesting, validation and the catalog revision
`harvest.yml` is changed in four ways (schedule and manual dispatch are unchanged):
1. `concurrency: harvest-catalog` (never cancel a running harvest; runs queue) and `defaults.run.shell: bash` (`-eo pipefail`).
2. The existing "Merge, de-duplicate, validate, shard" step now uses `set -euo pipefail` and a quoted `"$GITHUB_STEP_SUMMARY"`, so a failing builder fails the job.
3. **New step "Verify the rebuilt catalog before anything is committed"** runs `python tools/validate_catalog.py --baseline-ref HEAD`; any problem fails the job and nothing is committed.
4. **New step "Rebuild INFINITY catalog revision and search index"** runs only after step 3. If it fails, `catalog-revision.json` and `infinity-index.json` are deleted and the validated catalog is still committed; the site then reads the real catalog and caches nothing.
The commit step adds `site/data` (revision and index are committed in the same commit as the new listings, so they are published together) and fails rather than rebase if `main` moved.

New files: `tools/validate_catalog.py`, `tools/build_infinity_index.py`. Manual checks any time: `python tools/build_infinity_index.py --check` (regenerates the whole index and compares byte-for-byte; exit 1 means out of date or damaged) and `python tools/validate_catalog.py --baseline-ref HEAD`.
Do **not** trigger the workflow on production to test it; the local simulation is `tests/workflow.test.js`. After you approve a merge, the first scheduled or manual run is the first real run; watch it once (Actions tab) and confirm the commit contains the catalog files plus both INFINITY files.

## Running the tests
```
node --test site/infinity/*.test.js            # V1.1 (13 tests)
node --test site/infinity/v1.2/tests/*.test.js # V1.2.2 (111 tests, about 4 minutes; needs the full repository, not the site ZIP alone)
python3 -I site/infinity/v1.2/tests/ui_check.py # 97 browser checks; set CHROME_PATH=/path/to/chrome (or USE_PLAYWRIGHT_CHROMIUM=1 after `playwright install chromium`)
python tools/build_infinity_index.py --check    # revision and index match the catalog
```
