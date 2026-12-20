#!/usr/bin/env python3
"""Validate site/data before it can be committed (used by .github/workflows/harvest.yml).

Checks the manifest, templates file and every shard; row counts; required fields; https URLs; template references; shard files
that the manifest does not list; and, against a baseline (git ref or directory), that no existing record was lost.
Exit 0 = safe to commit; exit 1 = do not commit. Every baseline (id, url) pair must survive with its multiplicity, so one of two distinct records sharing an id cannot be
replaced. Duplicate ids that already exist in the baseline are tolerated (the current catalog has 8) but may not grow.

  python tools/validate_catalog.py --baseline-ref HEAD
  python tools/validate_catalog.py --data DIR --baseline-dir OLD_DIR
"""
import argparse, collections, glob, json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def load_set(read, manifest_name='manifest.json'):
    m = json.loads(read(manifest_name))
    t = json.loads(read(m['templates']))
    ids, rows, nourl, idents = [], 0, 0, collections.Counter()
    for s in m['shards'] + m.get('lessonShards', []):
        for r in json.loads(read(s['f'])):
            ids.append(r['id']); rows += 1; nourl += 0 if r.get('url') else 1; idents[(r['id'], r.get('url') or None)] += 1
    return m, t, ids, nourl, idents

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--data', default=os.path.join(ROOT, 'site', 'data'))
    ap.add_argument('--baseline-ref'); ap.add_argument('--baseline-dir')
    a = ap.parse_args()
    errs = []
    def err(msg):
        if len(errs) < 25: errs.append(msg)
    rd = lambda n: open(os.path.join(a.data, n), encoding='utf-8').read()
    try:
        m = json.loads(rd('manifest.json'))
        T = json.loads(rd(m['templates']))
    except Exception as e:
        print('INVALID: manifest/templates unreadable:', e); sys.exit(1)
    if not isinstance(T, list) or not T: err('templates file is empty or not a list')
    listed = [s['f'] for s in m.get('shards', []) + m.get('lessonShards', [])]
    if len(listed) != len(set(listed)): err('manifest lists a shard twice')
    ids, nourl, total, idents = [], 0, {'shards': 0, 'lessonShards': 0}, collections.Counter()
    for key in ('shards', 'lessonShards'):
        for s in m.get(key, []):
            try:
                rows = json.loads(rd(s['f']))
            except Exception as e:
                err(f"{s['f']}: unreadable ({e})"); continue
            if not isinstance(rows, list): err(f"{s['f']}: not a list"); continue
            if len(rows) != s['n']: err(f"{s['f']}: {len(rows)} rows but manifest says {s['n']}")
            total[key] += len(rows)
            for i, r in enumerate(rows):
                if not isinstance(r, dict): err(f"{s['f']}[{i}]: not an object"); continue
                for k in ('id', 'title'):
                    if not r.get(k): err(f"{s['f']}[{i}]: missing {k}")
                if not r.get('url'): nourl += 1      # OBM's own pilot course has no external url; the count may not grow
                elif not str(r['url']).startswith('https://'): err(f"{s['f']}[{i}]: url is not https")
                if not isinstance(r.get('T'), int) or not (0 <= r['T'] < len(T)): err(f"{s['f']}[{i}]: bad template reference {r.get('T')!r}")
                ids.append(r.get('id')); idents[(r.get('id'), r.get('url') or None)] += 1
    if total['shards'] != m.get('total'): err(f"main shard rows {total['shards']} != manifest total {m.get('total')}")
    if total['lessonShards'] != m.get('lessonTotal'): err(f"lesson shard rows {total['lessonShards']} != manifest lessonTotal {m.get('lessonTotal')}")
    on_disk = {os.path.basename(p) for p in glob.glob(os.path.join(a.data, '*.json')) if re.fullmatch(r'[cl]\d{3}\.json', os.path.basename(p))}
    stray = on_disk - set(listed)
    if stray: err('shard files not listed in the manifest: ' + ', '.join(sorted(stray)))
    dup = len(ids) - len(set(ids))
    # baseline: nothing may disappear
    base_dup = None
    if a.baseline_ref or a.baseline_dir:
        try:
            if a.baseline_dir:
                read = lambda n: open(os.path.join(a.baseline_dir, n), encoding='utf-8').read()
            else:
                read = lambda n: subprocess.run(['git', 'show', f'{a.baseline_ref}:site/data/{n}'], cwd=ROOT, check=True, capture_output=True, text=True, encoding='utf-8').stdout
            bm, _, bids, bnourl, bidents = load_set(read)
            base_dup = len(bids) - len(set(bids))
            if len(ids) < len(bids): err(f'catalog shrank: {len(bids)} -> {len(ids)} records')
            lost = set(bids) - set(ids)
            if lost: err(f'{len(lost)} existing record ids are missing, e.g. {sorted(lost)[:3]}')
            # Every baseline (id, exact url) occurrence must still exist, with multiplicity. This catches losing one of two distinct
            # records that share an id, and any silent change of an existing record's url. Intended removals or url corrections need a
            # separate reviewed migration, not the automatic harvest.
            gone = bidents - idents
            if gone: err(f'{sum(gone.values())} existing records are missing or have a changed url, e.g. ' + '; '.join(f'{i} @ {u}' for (i, u) in sorted(gone, key=str)[:3]))
            if nourl > bnourl: err(f'records without a url grew from {bnourl} to {nourl}')
            if dup > base_dup: err(f'duplicate ids grew from {base_dup} to {dup}')
        except Exception as e:
            err(f'could not load the baseline catalog ({e}); refusing to approve'); 
    if errs:
        print('INVALID catalog - do not commit:'); [print(' -', e) for e in errs]; sys.exit(1)
    print(f'VALID: {len(ids)} records in {len(listed)} shards, {len(T)} templates' + (f', baseline kept ({len(bids)} -> {len(ids)})' if base_dup is not None else '') + (f'; {dup} pre-existing duplicate ids' if dup else ''))

if __name__ == '__main__':
    main()
