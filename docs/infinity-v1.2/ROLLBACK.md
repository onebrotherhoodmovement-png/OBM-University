# Recovery and rollback

## Before anything is merged
Nothing in production changed, so there is nothing to roll back. Delete the branch (`git branch -D infinity-v1.2-dev`, and `git push origin --delete infinity-v1.2-dev` if you pushed it) and V1.2 is gone. If you used Netlify Drop for review, delete that throwaway site.

## If V1.2 is merged and you want it gone
- **Fastest (about a minute, no git):** In Netlify open **Deploys**, choose the last deploy from before the merge, and click **Publish deploy**. The site returns to that exact state.
- **Clean in git:** `git revert -m 1 <merge-commit-sha>` and push. This removes `site/infinity/v1.2/`, the index and the tool. The harvest workflow keeps running as before because it never depended on V1.2.
- V1.1 never needs restoring because V1.2 does not edit it. To prove that, compare `docs/infinity-v1.2/V1.1-CHECKSUMS.txt` with `sha256sum` of the V1.1 files.

## If only the search index misbehaves
Delete `site/data/infinity-index.json` (and the optional harvest step if you added it). V1.2 then scans every catalog file. Results are the same; large searches are somewhat slower.

## If browser data causes trouble for a visitor
V1.2 stores plans under the key `obmu-infinity-roadmaps-v2` and results under the IndexedDB database `obmu-infinity-v12`. V1.1 uses different storage. Clearing site data removes them without affecting V1.1.

## Catalog safety
V1.2 only reads `site/data/`. It cannot change the catalog. The index builder writes only `site/data/infinity-index.json`.
