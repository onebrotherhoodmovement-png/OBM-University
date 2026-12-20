# OBM INFINITY KnowledgeFusion V1.2 — GitHub and Netlify integration

Status: **review build. Nothing has been pushed, merged or deployed.** V1.2 lives on the local branch `infinity-v1.2-dev`, created from `main` at commit `6bb84c4`. The production branch and V1.1 are untouched.

## What is in the change
| Path | What |
|---|---|
| `site/infinity/v1.2/` | The whole V1.2 app (page, CSS, modules, tests) |
| `site/data/infinity-index.json` | Optional search index (about 0.5 MB), rebuilt by the tool below |
| `tools/build_infinity_index.py` | Builds that index from the catalog |
| `docs/infinity-v1.2/` | These documents |

No existing file is modified. V1.2 loads V1.1's `site/infinity/engine.js` as is, so ranking, free-access rules and audio evidence stay identical. V1.1 stays at `/infinity/`. V1.2 is served for review at `/infinity/v1.2/` and is `noindex` until you promote it.

## Option A: review it on a Netlify preview (recommended first step)
1. Unzip `obm-infinity-v1.2-site.zip` into a new folder. It is the complete `site/` folder.
2. In Netlify, drag that folder onto **Sites → Add new site → Deploy manually** (or use Netlify Drop). This makes a separate throwaway site. It does not touch obmworld.org.
3. Open `https://<that-site>.netlify.app/infinity/v1.2/`.

## Option B: push the branch and use a deploy preview
1. Apply the patch to a fresh clone: `git clone https://github.com/onebrotherhoodmovement-png/OBM-University && cd OBM-University && git checkout -b infinity-v1.2-dev && git am < infinity-v1.2.patch`
   (or copy the files in the source ZIP into a clone).
2. `git push -u origin infinity-v1.2-dev`.
3. Netlify builds branch deploys only if branch deploys are enabled for the project. Production publishes from `main`, so this branch does not go live by itself. Check **Site configuration → Build & deploy → Branches and deploy contexts** first.
4. Open a pull request into `main` for review. **Do not merge until you approve.**

## Promoting V1.2 to production (only after approval)
Nothing below is done yet.
1. Merge the pull request into `main`. Netlify deploys `/infinity/v1.2/` to obmworld.org. V1.1 at `/infinity/` keeps working.
2. To make V1.2 the main KnowledgeFusion page, in a separate follow-up change either (a) link to `/infinity/v1.2/` from the site, or (b) move the V1.2 page to `/infinity/` after changing its relative paths (`../../` → `../`, `../engine.js` → `engine.js`) and removing the `noindex` tag. Keep V1.1 files in `site/infinity/v1.1/` so rollback stays one step.
3. Remove `<meta name="robots" content="noindex,nofollow">` from the V1.2 page when you want search engines to find it.

## Keeping the catalog index fresh (optional)
`harvest.yml` is **not modified**. Automatic catalog updates work exactly as before. Without any change the search is still correct: when the catalog changes, the index no longer matches the manifest, and V1.2 ignores it and scans every catalog file (shown under "How this search ran"). To keep the index current, add this step to `.github/workflows/harvest.yml` after "Merge, de-duplicate, validate, shard":

```yaml
      - name: Rebuild INFINITY search index
        run: python tools/build_infinity_index.py
```
The existing commit step already runs `git add site/data`, so the rebuilt index is committed with the new listings. The builder refuses to run if a catalog file's row count disagrees with the manifest. Note the index helps mainly searches for rare terms; see KNOWN-LIMITATIONS.

## Running the tests
```
node --test site/infinity/*.test.js            # V1.1 (13 tests)
node --test site/infinity/v1.2/tests/*.test.js # V1.2 (46 tests, about 3 minutes)
python3 -I site/infinity/v1.2/tests/ui_check.py # browser checks; needs Playwright and Chrome
```
