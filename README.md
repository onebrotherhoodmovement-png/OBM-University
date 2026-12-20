# OBM University: road to 100,000
- `site/` is the Netlify site (publish directory `site`). Data lives in `site/data/` (sharded, 5,000 listings per file).
- `tools/harvesters/*.py` each write `harvested/<source>.ndjson` (one JSON listing per line, courses and paths only, free only).
- `tools/build_catalog.py` merges, de-duplicates by URL and provider+title, rejects invalid records, never shrinks the catalog.
- Actions > "Harvest free courses" > Run workflow. The run summary shows how many listings each source added.
Add a source = add one harvester file. Counting: the 100,000 goal counts free courses, learning paths and training modules (`resourceType` course, path, module). Courses and paths are also reported alone.
