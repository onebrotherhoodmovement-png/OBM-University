# Recovery and rollback

## Before anything is merged
Nothing in production changed, so there is nothing to roll back. Delete the branch (`git branch -D infinity-v1.2-dev`, and `git push origin --delete infinity-v1.2-dev` if you pushed it) and V1.2 is gone. If you used Netlify Drop for review, delete that throwaway site.

## If V1.2 is merged and you want it gone
- **Fastest (about a minute, no git):** In Netlify open **Deploys**, choose the last deploy from before the merge, and click **Publish deploy**. The site returns to that exact state.
- **Clean in git:** `git revert -m 1 <merge-commit-sha>` and push. This removes `site/infinity/v1.2/`, the revision and index files, `tools/build_infinity_index.py`, `tools/validate_catalog.py` and the workflow changes, returning the workflow to its original text. Harvesting never depended on V1.2. If a harvest commit lands after the merge, the revert still applies cleanly because V1.2 only adds files and one workflow step.
- V1.1 never needs restoring because V1.2 does not edit it. To prove that, compare `docs/infinity-v1.2/V1.1-CHECKSUMS.txt` with `sha256sum` of the V1.1 files.

## If only the revision or index misbehaves
Delete `site/data/catalog-revision.json` and `site/data/infinity-index.json`. V1.2.2 then reads every catalog file and caches nothing. Results stay correct. The harvest step re-creates both on its next run; to stop that, remove the "Rebuild INFINITY catalog revision and search index" step from `harvest.yml`. Restoring the original workflow exactly is `git checkout <pre-merge-commit> -- .github/workflows/harvest.yml` (the hardening, validator step and concurrency lock go with it; keep them if you only want to drop INFINITY).

## If browser data causes trouble for a visitor
V1.2.2 stores plans under `obmu-infinity-roadmaps-v2`, voice preferences under `obmu-infinity-audio-v2`, and results in the IndexedDB database `obmu-infinity-v12`. V1.1 uses different storage. Clearing site data removes them without affecting V1.1.

## Catalog safety
V1.2 only reads `site/data/`. It cannot change the catalog. The index builder writes only `site/data/catalog-revision.json` and `site/data/infinity-index.json`.
